import casesJson from './fixtures/cases.json';
import runsJson from './fixtures/runs.json';
import agentDailyMetricsJson from './fixtures/agent-daily-metrics.json';
import metricScopeDataJson from './fixtures/metric-scope-data.json';
import failureEventsJson from './fixtures/failure-events.json';
import agentEvaluationMetricsJson from './fixtures/agent-evaluation-metrics.json';
import agentRuntimeMetricsJson from './fixtures/agent-runtime-metrics.json';
import externalSystemHealthJson from './fixtures/external-system-health.json';
import type { DocumentCase, PipelineRun } from '@/types/domain';
import type {
  AgentDailyMetric,
  AgentEvaluationMetric,
  AgentRuntimeMetric,
  ExternalSystemHealthMetric,
  MetricScopeDatum,
  PipelineFailureEvent,
} from '@/types/metrics';

export const fixtureCases = casesJson as DocumentCase[];
export const fixtureRuns = runsJson as PipelineRun[];
export const fixtureAgentDailyMetrics = agentDailyMetricsJson as AgentDailyMetric[];
export const fixtureMetricScopeData = metricScopeDataJson as unknown as MetricScopeDatum[];
export const fixtureFailureEvents = failureEventsJson as PipelineFailureEvent[];
export const fixtureAgentEvaluationMetrics = agentEvaluationMetricsJson as AgentEvaluationMetric[];
export const fixtureAgentRuntimeMetrics = agentRuntimeMetricsJson as AgentRuntimeMetric[];
export const fixtureExternalSystemHealth = externalSystemHealthJson as ExternalSystemHealthMetric[];

