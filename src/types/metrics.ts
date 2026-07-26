import type { MetricScopeId } from './config';

export interface MetricScopeDatum {
  scope: MetricScopeId;
  source: string;
  timestamp: string;
  values: Record<string, number>;
}

export interface AgentDailyMetric {
  agentId: string;
  date: string;
  accuracy: number;
  averageConfidence: number;
  throughput: number;
  failureCount: number;
  editCount: number;
}

export interface PipelineFailureEvent {
  id: string;
  pipelineId: string;
  agentId?: string;
  nodeId: string;
  reason: string;
  occurredAt: string;
}

/**
 * Modeled on the Gemini Enterprise Agent Platform's agent-evaluation concepts:
 * reference-free scores (Task Success, Safety, Helpfulness) computed from traces alone,
 * plus a reference-based score (Exact Match) computed against a golden answer set.
 */
export interface AgentEvaluationMetric {
  agentId: string;
  date: string;
  taskSuccessRate: number;
  safetyScore: number;
  helpfulnessScore: number;
  exactMatchRate: number;
  evaluatedCaseCount: number;
}

/**
 * Modeled on the Gemini Enterprise Agent Platform's runtime monitoring concepts:
 * built-in Reasoning Engine metrics (request count by response class, latency,
 * container CPU/memory allocation) plus custom log-based/user-defined metrics
 * (token_count, tool_calling_count).
 */
export interface AgentRuntimeMetric {
  agentId: string;
  date: string;
  requestCount2xx: number;
  requestCount4xx: number;
  requestCount5xx: number;
  requestLatencyP50Ms: number;
  requestLatencyP95Ms: number;
  containerCpuAllocationSeconds: number;
  containerMemoryAllocationMb: number;
  tokenCount: number;
  toolCallingCount: number;
}

export type ExternalSystemStatus = 'healthy' | 'degraded' | 'down';

export interface ExternalSystemHealthMetric {
  systemId: string;
  date: string;
  status: ExternalSystemStatus;
  uptimePercent: number;
  latencyP95Ms: number;
  requestCount: number;
}
