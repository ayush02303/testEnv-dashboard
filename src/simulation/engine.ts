import { operationConfig, agentOutputTemplatesConfig } from '@/config';
import { useDashboardStore } from '@/store/useDashboardStore';
import { createSeededRng, rngFloat, rngInt } from '@/lib/rng';
import { outcomeToStatus } from '@/lib/pipelineOutcome';
import { synthesizeOutputFields } from '@/mock/generators/generateFixtures';
import type { EdgeCondition, PipelineDefinition, PipelineNode } from '@/types/config';
import type { AgentExecutionStep, CaseStatus, DocumentCase, HitlDecision, HitlReview, PipelineRun } from '@/types/domain';
import type { SimulationEvent, SimulationListener } from './events';

const TICK_MS = 1200;

interface LiveRunState {
  runId: string;
  caseId: string;
  pipeline: PipelineDefinition;
  currentNodeId: string;
  awaitingHitl: boolean;
  dwellUntil: number;
}

function nodeById(pipeline: PipelineDefinition, id: string): PipelineNode | undefined {
  return pipeline.nodes.find((n) => n.id === id);
}

class PipelineSimulationEngine {
  private liveRuns = new Map<string, LiveRunState>();
  private listeners = new Set<SimulationListener>();
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private rng = createSeededRng(Date.now() % 2147483647);

  subscribe(listener: SimulationListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: SimulationEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  private ensureTicking() {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => this.tick(), TICK_MS);
  }

  trigger(gsUri: string, pipelineId?: string): string {
    const pipeline =
      operationConfig.pipelines.find((p) => p.id === pipelineId) ?? operationConfig.pipelines[0];
    if (!pipeline) throw new Error('No pipelines configured');

    const now = new Date().toISOString();
    const caseId = `live-case-${Date.now()}-${Math.floor(this.rng() * 1000)}`;
    const runId = `live-run-${caseId}`;

    const documentCase: DocumentCase = {
      id: caseId,
      gsUri,
      pipelineId: pipeline.id,
      documentArea: pipeline.documentArea,
      status: 'in-progress',
      currentNodeId: pipeline.entryNodeId,
      steps: [],
      reviews: [],
      violations: [],
      ontologySourceIds: [],
      createdAt: now,
    };

    const run: PipelineRun = {
      id: runId,
      pipelineId: pipeline.id,
      caseId,
      pathTaken: [pipeline.entryNodeId],
      referencePath: [pipeline.entryNodeId],
      status: 'in-progress',
      startedAt: now,
      isLive: true,
    };

    useDashboardStore.getState().upsertCase(documentCase);
    useDashboardStore.getState().upsertRun(run);

    this.liveRuns.set(runId, {
      runId,
      caseId,
      pipeline,
      currentNodeId: pipeline.entryNodeId,
      awaitingHitl: false,
      dwellUntil: Date.now() + rngInt(this.rng, 1500, 3500),
    });

    this.emit({ type: 'RUN_STARTED', runId, caseId, nodeId: pipeline.entryNodeId, timestamp: now });
    this.enterNode(runId, pipeline.entryNodeId);
    this.ensureTicking();

    return runId;
  }

  private enterNode(runId: string, nodeId: string) {
    const live = this.liveRuns.get(runId);
    if (!live) return;
    const node = nodeById(live.pipeline, nodeId);
    if (!node) return;
    const now = new Date().toISOString();

    live.currentNodeId = nodeId;
    this.emit({ type: 'NODE_ENTERED', runId, caseId: live.caseId, nodeId, timestamp: now });

    if (node.type === 'agent') {
      live.dwellUntil = Date.now() + rngInt(this.rng, 1500, 4500);
    } else if (node.type === 'hitl') {
      live.awaitingHitl = true;
      const documentCase = useDashboardStore.getState().cases.find((c) => c.id === live.caseId);
      if (documentCase) {
        const review: HitlReview = {
          id: `${live.caseId}-review-${node.id}`,
          runId,
          caseId: live.caseId,
          gateId: node.gateId,
          nodeId: node.id,
          agentId: documentCase.steps[documentCase.steps.length - 1]?.agentId ?? '',
          severity: node.severityDefault,
          feedback: [],
          requestedAt: now,
          editCount: 0,
        };
        useDashboardStore.getState().upsertCase({
          ...documentCase,
          currentNodeId: nodeId,
          reviews: [...documentCase.reviews, review],
        });
      }
      this.emit({ type: 'HITL_GATE_REACHED', runId, caseId: live.caseId, nodeId, timestamp: now });
    } else if (node.type === 'terminal') {
      this.completeRun(runId, outcomeToStatus(node.outcome));
    }
  }

  private completeStepForNode(runId: string, nodeId: string) {
    const live = this.liveRuns.get(runId);
    if (!live) return;
    const node = nodeById(live.pipeline, nodeId);
    if (!node || node.type !== 'agent') return;

    const documentCase = useDashboardStore.getState().cases.find((c) => c.id === live.caseId);
    if (!documentCase) return;

    const now = new Date().toISOString();
    const latencyMs = rngInt(this.rng, 200, 4000);
    const confidence = Number(rngFloat(this.rng, 0.6, 0.98).toFixed(3));
    const step: AgentExecutionStep = {
      id: `${live.caseId}-step-${node.id}`,
      runId,
      agentId: node.refId,
      nodeId: node.id,
      startedAt: now,
      completedAt: now,
      status: 'complete',
      confidence,
      latencyMs,
      outputSummary: `Produced ${node.label.toLowerCase()} output for downstream review.`,
      outputFields: synthesizeOutputFields(this.rng, node.refId, agentOutputTemplatesConfig),
    };

    useDashboardStore.getState().upsertCase({
      ...documentCase,
      steps: [...documentCase.steps, step],
    });

    this.emit({ type: 'NODE_COMPLETED', runId, caseId: live.caseId, nodeId, timestamp: now });
    this.advance(runId, 'accepted');
  }

  private advance(runId: string, condition: EdgeCondition) {
    const live = this.liveRuns.get(runId);
    if (!live) return;
    const outgoing = live.pipeline.edges.filter((e) => e.from === live.currentNodeId);
    const nextEdge =
      outgoing.find((e) => e.condition === condition) ?? outgoing.find((e) => !e.condition) ?? outgoing[0];
    if (!nextEdge) {
      this.completeRun(runId, outcomeToStatus(condition === 'accepted' ? 'accepted' : 'rejected'));
      return;
    }

    const documentCase = useDashboardStore.getState().cases.find((c) => c.id === live.caseId);
    if (documentCase) {
      const run = useDashboardStore.getState().runs.find((r) => r.id === runId);
      if (run) {
        useDashboardStore.getState().upsertRun({ ...run, pathTaken: [...run.pathTaken, nextEdge.to] });
      }
    }

    this.enterNode(runId, nextEdge.to);
  }

  resolveHitlGate(reviewId: string, decision: HitlDecision, reviewer: string) {
    useDashboardStore.getState().resolveHitlReview({ reviewId, decision, reviewer });

    for (const [runId, live] of this.liveRuns.entries()) {
      const expectedReviewId = `${live.caseId}-review-${live.currentNodeId}`;
      if (expectedReviewId === reviewId && live.awaitingHitl) {
        live.awaitingHitl = false;
        this.advance(runId, decision);
        return;
      }
    }
  }

  private completeRun(runId: string, status: CaseStatus) {
    const live = this.liveRuns.get(runId);
    if (!live) return;
    const now = new Date().toISOString();
    const documentCase = useDashboardStore.getState().cases.find((c) => c.id === live.caseId);
    if (documentCase) {
      useDashboardStore.getState().upsertCase({ ...documentCase, status, completedAt: now, currentNodeId: undefined });
    }
    const run = useDashboardStore.getState().runs.find((r) => r.id === runId);
    if (run) {
      useDashboardStore.getState().upsertRun({ ...run, status, endedAt: now, isLive: false });
    }
    this.emit({
      type: status === 'completed' ? 'RUN_COMPLETED' : 'RUN_FAILED',
      runId,
      caseId: live.caseId,
      nodeId: live.currentNodeId,
      timestamp: now,
    });
    this.liveRuns.delete(runId);
  }

  private tick() {
    const now = Date.now();
    for (const [runId, live] of this.liveRuns.entries()) {
      if (live.awaitingHitl) continue;
      const node = nodeById(live.pipeline, live.currentNodeId);
      if (node?.type === 'agent' && now >= live.dwellUntil) {
        this.completeStepForNode(runId, live.currentNodeId);
      }
    }
    if (this.liveRuns.size === 0 && this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }
}

export const pipelineSimulationEngine = new PipelineSimulationEngine();
