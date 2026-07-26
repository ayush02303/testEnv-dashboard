import { useMemo } from 'react';
import { useDashboardStore } from '@/store/useDashboardStore';
import { agentConfig } from '@/config';
import type { DocumentCase, HitlReview } from '@/types/domain';

export interface CaseCounts {
  total: number;
  completed: number;
  rejected: number;
  failed: number;
  inProgress: number;
  quarantined: number;
}

export function useCaseCounts(): CaseCounts {
  const cases = useDashboardStore((s) => s.cases);
  return useMemo(() => {
    const counts: CaseCounts = { total: cases.length, completed: 0, rejected: 0, failed: 0, inProgress: 0, quarantined: 0 };
    for (const c of cases) {
      if (c.status === 'completed') counts.completed += 1;
      else if (c.status === 'rejected') counts.rejected += 1;
      else if (c.status === 'failed') counts.failed += 1;
      else if (c.status === 'quarantined') counts.quarantined += 1;
      else counts.inProgress += 1;
    }
    return counts;
  }, [cases]);
}

export interface HitlAggregate {
  accepted: number;
  rejected: number;
  disposition: number;
  pending: number;
  feedbackCount: number;
  bySeverity: Record<string, number>;
  byGate: Record<string, { accepted: number; rejected: number; disposition: number; feedback: number }>;
  byAgent: Record<string, { accepted: number; rejected: number; disposition: number; feedback: number }>;
}

function allReviews(cases: DocumentCase[]): HitlReview[] {
  return cases.flatMap((c) => c.reviews);
}

export function useHitlAggregate(): HitlAggregate {
  const cases = useDashboardStore((s) => s.cases);
  return useMemo(() => {
    const reviews = allReviews(cases);
    const aggregate: HitlAggregate = {
      accepted: 0,
      rejected: 0,
      disposition: 0,
      pending: 0,
      feedbackCount: 0,
      bySeverity: { critical: 0, medium: 0, low: 0 },
      byGate: {},
      byAgent: {},
    };

    for (const review of reviews) {
      if (review.decision === 'accepted') aggregate.accepted += 1;
      else if (review.decision === 'rejected') aggregate.rejected += 1;
      else if (review.decision === 'disposition') aggregate.disposition += 1;
      else aggregate.pending += 1;

      aggregate.feedbackCount += review.feedback.length;
      aggregate.bySeverity[review.severity] = (aggregate.bySeverity[review.severity] ?? 0) + 1;

      const gateBucket = aggregate.byGate[review.gateId] ?? { accepted: 0, rejected: 0, disposition: 0, feedback: 0 };
      if (review.decision === 'accepted') gateBucket.accepted += 1;
      if (review.decision === 'rejected') gateBucket.rejected += 1;
      if (review.decision === 'disposition') gateBucket.disposition += 1;
      gateBucket.feedback += review.feedback.length;
      aggregate.byGate[review.gateId] = gateBucket;

      const agentBucket = aggregate.byAgent[review.agentId] ?? { accepted: 0, rejected: 0, disposition: 0, feedback: 0 };
      if (review.decision === 'accepted') agentBucket.accepted += 1;
      if (review.decision === 'rejected') agentBucket.rejected += 1;
      if (review.decision === 'disposition') agentBucket.disposition += 1;
      agentBucket.feedback += review.feedback.length;
      aggregate.byAgent[review.agentId] = agentBucket;
    }

    return aggregate;
  }, [cases]);
}

export interface AgentQualitySummary {
  agentId: string;
  agentName: string;
  totalSteps: number;
  failedSteps: number;
  averageConfidence: number;
  editCount: number;
}

export function useAgentQualitySummaries(): AgentQualitySummary[] {
  const cases = useDashboardStore((s) => s.cases);
  return useMemo(() => {
    const byAgent = new Map<string, { total: number; failed: number; confidenceSum: number; confidenceCount: number }>();

    for (const c of cases) {
      for (const step of c.steps) {
        const bucket = byAgent.get(step.agentId) ?? { total: 0, failed: 0, confidenceSum: 0, confidenceCount: 0 };
        bucket.total += 1;
        if (step.status === 'failed') bucket.failed += 1;
        if (step.confidence !== undefined) {
          bucket.confidenceSum += step.confidence;
          bucket.confidenceCount += 1;
        }
        byAgent.set(step.agentId, bucket);
      }
    }

    const editsByAgent = new Map<string, number>();
    for (const c of cases) {
      for (const review of c.reviews) {
        editsByAgent.set(review.agentId, (editsByAgent.get(review.agentId) ?? 0) + review.editCount);
      }
    }

    return agentConfig.agents.map((agent) => {
      const bucket = byAgent.get(agent.id) ?? { total: 0, failed: 0, confidenceSum: 0, confidenceCount: 0 };
      return {
        agentId: agent.id,
        agentName: agent.name,
        totalSteps: bucket.total,
        failedSteps: bucket.failed,
        averageConfidence: bucket.confidenceCount > 0 ? bucket.confidenceSum / bucket.confidenceCount : 0,
        editCount: editsByAgent.get(agent.id) ?? 0,
      };
    });
  }, [cases]);
}
