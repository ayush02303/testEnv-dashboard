import { createSeededRng, rngInt, rngFloat, rngPick, rngWeightedPick, rngBool } from '../../lib/rng';
import type {
  AgentConfig,
  AgentOutputTemplate,
  AgentOutputTemplatesConfig,
  ExternalSystemsConfig,
  OntologySourcesConfig,
  OperationConfig,
  PipelineDefinition,
  PipelineNode,
} from '@/types/config';
import type {
  AgentExecutionStep,
  DocumentCase,
  FeedbackEntry,
  HitlDecision,
  HitlReview,
  IntakeViolation,
  PipelineRun,
  CaseStatus,
  StepStatus,
} from '@/types/domain';
import type {
  AgentDailyMetric,
  AgentEvaluationMetric,
  AgentRuntimeMetric,
  ExternalSystemHealthMetric,
  ExternalSystemStatus,
  MetricScopeDatum,
  PipelineFailureEvent,
} from '@/types/metrics';
import type { HitlSeverity, MetricScopeId } from '@/types/config';

const DAY_MS = 24 * 60 * 60 * 1000;

function isoDaysAgo(now: number, days: number, hourOffset: number): string {
  return new Date(now - days * DAY_MS + hourOffset * 60 * 60 * 1000).toISOString();
}

function nodeById(pipeline: PipelineDefinition, id: string): PipelineNode {
  const node = pipeline.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`Unknown node ${id} in pipeline ${pipeline.id}`);
  return node;
}

function edgeConditionBetween(pipeline: PipelineDefinition, fromId: string, toId: string): HitlDecision | undefined {
  const edge = pipeline.edges.find((e) => e.from === fromId && e.to === toId);
  return edge?.condition as HitlDecision | undefined;
}

/** The "happy path" from entry to the accepted terminal, preferring accepted/unconditional edges at every branch. */
function findReferencePath(pipeline: PipelineDefinition): string[] {
  const path: string[] = [pipeline.entryNodeId];
  let currentId = pipeline.entryNodeId;
  const visited = new Set<string>([currentId]);
  while (true) {
    const outgoing = pipeline.edges.filter((edge) => edge.from === currentId);
    const forward = outgoing.find((edge) => edge.condition === 'accepted') ?? outgoing.find((edge) => !edge.condition) ?? outgoing[0];
    if (!forward || visited.has(forward.to)) break;
    path.push(forward.to);
    visited.add(forward.to);
    currentId = forward.to;
  }
  return path;
}

function segment(referencePath: string[], fromId: string, toId: string): string[] {
  const startIdx = referencePath.indexOf(fromId);
  const endIdx = referencePath.indexOf(toId);
  return referencePath.slice(startIdx, endIdx + 1);
}

interface PipelineTopologyRoles {
  referencePath: string[];
  gate1Id?: string;
  gate2Id?: string;
  quarantineNodeId?: string;
  dispositionAgentId?: string;
}

function findPipelineRoles(pipeline: PipelineDefinition): PipelineTopologyRoles {
  const referencePath = findReferencePath(pipeline);
  const hitlIdsInOrder = referencePath.filter((id) => nodeById(pipeline, id).type === 'hitl');
  const quarantineNode = pipeline.nodes.find((n) => n.type === 'terminal' && n.outcome === 'quarantined');
  const dispositionEdge = pipeline.edges.find((e) => e.condition === 'disposition');
  return {
    referencePath,
    gate1Id: hitlIdsInOrder[0],
    gate2Id: hitlIdsInOrder[1],
    quarantineNodeId: quarantineNode?.id,
    dispositionAgentId: dispositionEdge?.to,
  };
}

const VIOLATION_POOL: IntakeViolation[] = [
  { code: 'OCR_CONFIDENCE_LOW', message: 'OCR confidence below the 95% fit-for-purpose threshold.' },
  { code: 'SENSITIVE_DATA_DETECTED', message: 'Potential sensitive data detected in source document.' },
  { code: 'UNSUPPORTED_LANGUAGE', message: 'Document language not supported by the ingestion parser.' },
  { code: 'MALFORMED_STRUCTURE', message: 'Document structure did not match any supported source format.' },
];

export function synthesizeOutputFields(
  rng: () => number,
  agentId: string,
  outputTemplatesConfig: AgentOutputTemplatesConfig,
): { label: string; value: string }[] {
  const template: AgentOutputTemplate | undefined = outputTemplatesConfig.templates.find((t) => t.agentId === agentId);
  if (!template) return [];
  return template.fields.map((field) => {
    switch (field.kind) {
      case 'percent':
        return { label: field.label, value: `${rngFloat(rng, field.min ?? 0, field.max ?? 100).toFixed(1)}%` };
      case 'count':
        return { label: field.label, value: String(rngInt(rng, field.min ?? 0, field.max ?? 10)) };
      case 'enum':
        return { label: field.label, value: rngPick(rng, field.options ?? ['n/a']) };
      case 'text':
      default:
        return { label: field.label, value: rngPick(rng, field.text ?? ['n/a']) };
    }
  });
}

interface ScenarioResult {
  traversedNodeIds: string[];
  status: CaseStatus;
}

function buildScenario(rng: () => number, pipeline: PipelineDefinition, roles: PipelineTopologyRoles): ScenarioResult {
  const { referencePath, gate1Id, gate2Id, quarantineNodeId, dispositionAgentId } = roles;
  const entry = pipeline.entryNodeId;

  const targetClass: 'completed' | 'quarantined' | 'failed' | 'in-progress' = rngWeightedPick(rng, [
    { value: 'completed', weight: 58 },
    { value: 'quarantined', weight: 20 },
    { value: 'failed', weight: 7 },
    { value: 'in-progress', weight: 15 },
  ]);

  if (targetClass === 'completed') {
    const options: { value: string[]; weight: number }[] = [{ value: referencePath, weight: 70 }];
    if (gate1Id && dispositionAgentId) {
      options.push({
        value: [...segment(referencePath, entry, gate1Id), dispositionAgentId, ...referencePath],
        weight: 20,
      });
    }
    if (gate2Id && dispositionAgentId) {
      options.push({
        value: [...segment(referencePath, entry, gate2Id), dispositionAgentId, ...referencePath],
        weight: 10,
      });
    }
    return { traversedNodeIds: rngWeightedPick(rng, options), status: 'completed' };
  }

  if (targetClass === 'quarantined' && quarantineNodeId) {
    const options: { value: string[]; weight: number }[] = [{ value: [entry, quarantineNodeId], weight: 40 }];
    if (gate1Id) {
      options.push({ value: [...segment(referencePath, entry, gate1Id), quarantineNodeId], weight: 40 });
      if (dispositionAgentId) {
        options.push({
          value: [
            ...segment(referencePath, entry, gate1Id),
            dispositionAgentId,
            ...segment(referencePath, entry, gate1Id),
            quarantineNodeId,
          ],
          weight: 20,
        });
      }
    }
    return { traversedNodeIds: rngWeightedPick(rng, options), status: 'quarantined' };
  }

  // failed / in-progress: cut the reference path short.
  const maxCut = targetClass === 'failed' ? Math.max(1, referencePath.length - 2) : Math.max(1, referencePath.length - 1);
  const cutIdx = rngInt(rng, 1, maxCut);
  return { traversedNodeIds: referencePath.slice(0, cutIdx + 1), status: targetClass };
}

interface GeneratedFixtures {
  cases: DocumentCase[];
  runs: PipelineRun[];
  agentDailyMetrics: AgentDailyMetric[];
  metricScopeData: MetricScopeDatum[];
  failureEvents: PipelineFailureEvent[];
  agentEvaluationMetrics: AgentEvaluationMetric[];
  agentRuntimeMetrics: AgentRuntimeMetric[];
  externalSystemHealth: ExternalSystemHealthMetric[];
}

export function generateFixtures(
  agentConfig: AgentConfig,
  operationConfig: OperationConfig,
  ontologySourcesConfig: OntologySourcesConfig,
  externalSystemsConfig: ExternalSystemsConfig,
  agentOutputTemplatesConfig: AgentOutputTemplatesConfig,
  now: number,
  seed = 42,
  caseCount = 150,
  historyDays = 90,
): GeneratedFixtures {
  const rng = createSeededRng(seed);
  const cases: DocumentCase[] = [];
  const runs: PipelineRun[] = [];
  const failureEvents: PipelineFailureEvent[] = [];
  const agentIds = agentConfig.agents.map((a) => a.id);

  for (let i = 0; i < caseCount; i++) {
    const pipeline = rngPick(rng, operationConfig.pipelines);
    const roles = findPipelineRoles(pipeline);
    const { traversedNodeIds, status } = buildScenario(rng, pipeline, roles);

    const ageDays = rngFloat(rng, 0, historyDays);
    const createdAt = isoDaysAgo(now, ageDays, -rngInt(rng, 0, 23));
    const caseId = `case-${String(i + 1).padStart(4, '0')}`;
    const gsUri = `gs://epi-conversion-intake/${pipeline.documentArea}/${caseId}.pdf`;

    const steps: AgentExecutionStep[] = [];
    const reviews: HitlReview[] = [];
    const violations: IntakeViolation[] = [];
    let stepTime = new Date(createdAt).getTime();
    const occurrenceCount = new Map<string, number>();

    traversedNodeIds.forEach((nodeId, idx) => {
      const node = nodeById(pipeline, nodeId);
      const isLastTraversed = idx === traversedNodeIds.length - 1;
      const occurrence = occurrenceCount.get(nodeId) ?? 0;
      occurrenceCount.set(nodeId, occurrence + 1);

      if (node.type === 'agent') {
        const stepFailed = status === 'failed' && isLastTraversed;
        const stepInProgress = status === 'in-progress' && isLastTraversed;
        const stepStatus: StepStatus = stepFailed ? 'failed' : stepInProgress ? 'processing' : 'complete';
        const latencyMs = rngInt(rng, 200, 4000);
        const confidence = stepFailed || stepInProgress ? undefined : Number(rngFloat(rng, 0.55, 0.99).toFixed(3));
        const step: AgentExecutionStep = {
          id: `${caseId}-step-${node.id}-${occurrence}`,
          runId: caseId,
          agentId: node.refId,
          nodeId: node.id,
          startedAt: new Date(stepTime).toISOString(),
          completedAt: stepInProgress ? undefined : new Date(stepTime + latencyMs).toISOString(),
          status: stepStatus,
          confidence,
          latencyMs,
          outputSummary: stepFailed
            ? 'Execution terminated with an unhandled processing error.'
            : stepInProgress
              ? 'Execution in progress.'
              : `Produced ${node.label.toLowerCase()} output for downstream review.`,
          outputFields: stepFailed || stepInProgress ? [] : synthesizeOutputFields(rng, node.refId, agentOutputTemplatesConfig),
        };
        steps.push(step);
        stepTime += latencyMs + rngInt(rng, 500, 5000);

        if (stepFailed) {
          failureEvents.push({
            id: `failure-${caseId}-${node.id}-${occurrence}`,
            pipelineId: pipeline.id,
            agentId: node.refId,
            nodeId: node.id,
            reason: rngPick(rng, [
              'Timeout while awaiting model response.',
              'Output failed schema validation.',
              'Upstream input payload malformed.',
              'Model returned low-confidence output below execution threshold.',
            ]),
            occurredAt: step.completedAt ?? step.startedAt,
          });
        }

        if (roles.quarantineNodeId && !isLastTraversed && traversedNodeIds[idx + 1] === roles.quarantineNodeId) {
          const violationCount = rngInt(rng, 1, 2);
          for (let v = 0; v < violationCount; v++) {
            violations.push(rngPick(rng, VIOLATION_POOL));
          }
        }
      }

      if (node.type === 'hitl') {
        const nextNodeId = !isLastTraversed ? traversedNodeIds[idx + 1] : undefined;
        const decision: HitlDecision | undefined = nextNodeId ? edgeConditionBetween(pipeline, node.id, nextNodeId) : undefined;
        const priorAgentStep = steps[steps.length - 1];
        const severity: HitlSeverity = rngWeightedPick(rng, [
          { value: 'low', weight: 50 },
          { value: 'medium', weight: 35 },
          { value: 'critical', weight: 15 },
        ]);
        const feedbackCount = decision ? rngInt(rng, 0, 2) : 0;
        const feedback: FeedbackEntry[] = Array.from({ length: feedbackCount }, (_, fIdx) => ({
          id: `${caseId}-feedback-${node.id}-${occurrence}-${fIdx}`,
          reviewId: `${caseId}-review-${node.id}-${occurrence}`,
          agentId: priorAgentStep?.agentId ?? rngPick(rng, agentIds),
          category: rngPick(rng, [
            'terminology-mapping',
            'field-extraction',
            'formatting',
            'completeness',
            'context-loss',
          ]),
          comment: rngPick(rng, [
            'Coded term did not match the correct ontology concept; corrected manually.',
            'Missing a required field that was present in the source document.',
            'Output formatting did not match the expected template.',
            'Bundle omitted a clinically relevant detail from the source content.',
            'Confidence score seemed high relative to the actual output quality.',
          ]),
          createdAt: new Date(stepTime).toISOString(),
        }));

        reviews.push({
          id: `${caseId}-review-${node.id}-${occurrence}`,
          runId: caseId,
          caseId,
          gateId: node.gateId,
          nodeId: node.id,
          agentId: priorAgentStep?.agentId ?? rngPick(rng, agentIds),
          severity,
          decision,
          reviewer: decision
            ? rngPick(rng, ['reviewer.alpha', 'reviewer.bravo', 'reviewer.charlie', 'reviewer.delta'])
            : undefined,
          feedback,
          requestedAt: new Date(stepTime).toISOString(),
          resolvedAt: decision ? new Date(stepTime + rngInt(rng, 60000, 3600000)).toISOString() : undefined,
          editCount: feedbackCount > 0 ? rngInt(rng, 1, 5) : rngBool(rng, 0.3) ? rngInt(rng, 1, 2) : 0,
        });
        stepTime += rngInt(rng, 60000, 3600000);
      }
    });

    const lastNodeId = traversedNodeIds[traversedNodeIds.length - 1];
    const completedAt = status === 'completed' || status === 'quarantined' || status === 'failed' ? new Date(stepTime).toISOString() : undefined;

    const documentCase: DocumentCase = {
      id: caseId,
      gsUri,
      pipelineId: pipeline.id,
      documentArea: pipeline.documentArea,
      status,
      currentNodeId: status === 'in-progress' ? lastNodeId : undefined,
      steps,
      reviews,
      violations,
      quarantinedAtNodeId: status === 'quarantined' ? lastNodeId : undefined,
      ontologySourceIds: ontologySourcesConfig.sources
        .filter((source) => source.appliesToAreas.includes(pipeline.documentArea))
        .map((source) => source.id),
      createdAt,
      completedAt,
    };
    cases.push(documentCase);

    runs.push({
      id: `run-${caseId}`,
      pipelineId: pipeline.id,
      caseId,
      pathTaken: traversedNodeIds,
      referencePath: roles.referencePath,
      status,
      startedAt: createdAt,
      endedAt: completedAt,
      isLive: status === 'in-progress',
    });
  }

  const agentDailyMetrics: AgentDailyMetric[] = [];
  for (const agentId of agentIds) {
    for (let d = historyDays; d >= 0; d--) {
      const date = isoDaysAgo(now, d, 0).slice(0, 10);
      const stepsForAgentOnDay = cases.flatMap((c) => c.steps).filter((s) => {
        return s.agentId === agentId && s.startedAt.slice(0, 10) === date;
      });
      const failureCount = stepsForAgentOnDay.filter((s) => s.status === 'failed').length;
      const confidences = stepsForAgentOnDay.map((s) => s.confidence).filter((c): c is number => c !== undefined);
      const averageConfidence =
        confidences.length > 0 ? confidences.reduce((sum, c) => sum + c, 0) / confidences.length : Number(rngFloat(rng, 0.75, 0.92).toFixed(3));
      const editsForAgentOnDay = cases
        .flatMap((c) => c.reviews)
        .filter((r) => r.agentId === agentId && r.requestedAt.slice(0, 10) === date)
        .reduce((sum, r) => sum + r.editCount, 0);

      agentDailyMetrics.push({
        agentId,
        date,
        accuracy: Number(Math.max(0, Math.min(1, averageConfidence - rngFloat(rng, 0, 0.08))).toFixed(3)),
        averageConfidence: Number(averageConfidence.toFixed(3)),
        throughput: stepsForAgentOnDay.length,
        failureCount,
        editCount: editsForAgentOnDay,
      });
    }
  }

  const scopeSources: Record<MetricScopeId, string[]> = {
    emit: ['agent-execution-log', 'qc-gate-log', 'hitl-review-log'],
    ingest: ['pubsub-topic-doc-intake', 'cloud-audit-trail'],
    store: ['bigquery-dataset-pipeline-runs'],
    compute: ['vertex-ai-endpoint-pool', 'bigquery-analytics-jobs'],
    model: ['kpi-semantic-layer'],
    serve: ['sme-legend-access-log'],
  };

  const metricScopeData: MetricScopeDatum[] = [];
  (Object.keys(scopeSources) as MetricScopeId[]).forEach((scope) => {
    scopeSources[scope]!.forEach((source) => {
      for (let d = historyDays; d >= 0; d--) {
        const timestamp = isoDaysAgo(now, d, 0);
        let values: Record<string, number> = {};
        switch (scope) {
          case 'ingest':
            values = {
              messagesPerMinute: rngInt(rng, 40, 320),
              avgAckLatencyMs: rngInt(rng, 20, 400),
              auditEventCount: rngInt(rng, 100, 900),
            };
            break;
          case 'store':
            values = {
              slotUtilizationPercent: rngInt(rng, 10, 85),
              bytesScannedGb: rngFloat(rng, 5, 250),
              queryCount: rngInt(rng, 20, 400),
            };
            break;
          case 'compute':
            values = {
              vertexAiQps: rngFloat(rng, 2, 45),
              vertexAiErrorRatePercent: rngFloat(rng, 0, 4),
              bigQueryJobDurationMs: rngInt(rng, 500, 12000),
            };
            break;
          case 'model':
            values = { governedKpiCount: 10, kpiDriftIncidents: rngInt(rng, 0, 2) };
            break;
          case 'serve':
            values = { activeLegendSessions: rngInt(rng, 1, 12), accessDeniedCount: rngInt(rng, 0, 3) };
            break;
          case 'emit':
          default:
            values = {
              agentExecutionCount: rngInt(rng, 10, 120),
              qcGatePassRatePercent: rngInt(rng, 70, 99),
              hitlReviewCount: rngInt(rng, 5, 60),
            };
            break;
        }
        metricScopeData.push({ scope, source, timestamp, values });
      }
    });
  });

  const maturityWeight: Record<string, number> = {
    emerging: 0.55,
    competent: 0.68,
    expert: 0.8,
    exceptional: 0.9,
    virtuoso: 0.96,
  };

  function agentQualityFloor(agentId: string): number {
    const agent = agentConfig.agents.find((a) => a.id === agentId);
    if (!agent || agent.maturityTags.length === 0) return 0.65;
    const weights = agent.maturityTags.map((tag) => maturityWeight[tag] ?? 0.65);
    return weights.reduce((sum, w) => sum + w, 0) / weights.length;
  }

  const agentEvaluationMetrics: AgentEvaluationMetric[] = [];
  const agentRuntimeMetrics: AgentRuntimeMetric[] = [];

  for (const agentId of agentIds) {
    const qualityFloor = agentQualityFloor(agentId);
    for (let d = historyDays; d >= 0; d -= 1) {
      const date = isoDaysAgo(now, d, 0).slice(0, 10);
      const evaluatedCaseCount = rngInt(rng, 5, 40);

      agentEvaluationMetrics.push({
        agentId,
        date,
        taskSuccessRate: Number(Math.min(1, Math.max(0, qualityFloor + rngFloat(rng, -0.08, 0.06))).toFixed(3)),
        safetyScore: Number(Math.min(1, Math.max(0, qualityFloor + 0.05 + rngFloat(rng, -0.04, 0.04))).toFixed(3)),
        helpfulnessScore: Number(Math.min(1, Math.max(0, qualityFloor - 0.03 + rngFloat(rng, -0.07, 0.07))).toFixed(3)),
        exactMatchRate: Number(Math.min(1, Math.max(0, qualityFloor - 0.1 + rngFloat(rng, -0.08, 0.08))).toFixed(3)),
        evaluatedCaseCount,
      });

      const baseRequests = rngInt(rng, 20, 160);
      const errorPressure = 1 - qualityFloor;
      const requestCount5xx = Math.round(baseRequests * errorPressure * rngFloat(rng, 0, 0.06));
      const requestCount4xx = Math.round(baseRequests * errorPressure * rngFloat(rng, 0, 0.1));
      const requestCount2xx = Math.max(0, baseRequests - requestCount4xx - requestCount5xx);

      agentRuntimeMetrics.push({
        agentId,
        date,
        requestCount2xx,
        requestCount4xx,
        requestCount5xx,
        requestLatencyP50Ms: rngInt(rng, 180, 900),
        requestLatencyP95Ms: rngInt(rng, 900, 4200),
        containerCpuAllocationSeconds: Number(rngFloat(rng, 20, 340).toFixed(1)),
        containerMemoryAllocationMb: Number(rngFloat(rng, 256, 2048).toFixed(0)),
        tokenCount: rngInt(rng, 5000, 180000),
        toolCallingCount: rngInt(rng, 0, 25),
      });
    }
  }

  const externalSystemHealth: ExternalSystemHealthMetric[] = [];
  for (const system of externalSystemsConfig.systems) {
    for (let d = historyDays; d >= 0; d--) {
      const date = isoDaysAgo(now, d, 0).slice(0, 10);
      const status: ExternalSystemStatus = rngWeightedPick(rng, [
        { value: 'healthy', weight: 88 },
        { value: 'degraded', weight: 10 },
        { value: 'down', weight: 2 },
      ]);
      const uptimePercent =
        status === 'healthy'
          ? Number(rngFloat(rng, 99, 100).toFixed(2))
          : status === 'degraded'
            ? Number(rngFloat(rng, 95, 99).toFixed(2))
            : Number(rngFloat(rng, 60, 95).toFixed(2));
      const latencyP95Ms =
        status === 'healthy' ? rngInt(rng, 80, 400) : status === 'degraded' ? rngInt(rng, 400, 1500) : rngInt(rng, 1500, 5000);

      externalSystemHealth.push({
        systemId: system.id,
        date,
        status,
        uptimePercent,
        latencyP95Ms,
        requestCount: rngInt(rng, 50, 2000),
      });
    }
  }

  return {
    cases,
    runs,
    agentDailyMetrics,
    metricScopeData,
    failureEvents,
    agentEvaluationMetrics,
    agentRuntimeMetrics,
    externalSystemHealth,
  };
}
