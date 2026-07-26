import type { HitlSeverity } from './config';

export type StepStatus = 'pending' | 'processing' | 'complete' | 'failed';
export type CaseStatus = 'in-progress' | 'completed' | 'rejected' | 'failed' | 'quarantined';
export type HitlDecision = 'accepted' | 'rejected' | 'disposition';

export interface IntakeViolation {
  code: string;
  message: string;
}

export interface AgentExecutionStep {
  id: string;
  runId: string;
  agentId: string;
  nodeId: string;
  startedAt: string;
  completedAt?: string;
  status: StepStatus;
  confidence?: number;
  latencyMs?: number;
  outputSummary?: string;
  outputFields: { label: string; value: string }[];
}

export interface FeedbackEntry {
  id: string;
  reviewId: string;
  agentId: string;
  category: string;
  comment: string;
  createdAt: string;
}

export interface HitlReview {
  id: string;
  runId: string;
  caseId: string;
  gateId: string;
  nodeId: string;
  agentId: string;
  severity: HitlSeverity;
  decision?: HitlDecision;
  reviewer?: string;
  feedback: FeedbackEntry[];
  requestedAt: string;
  resolvedAt?: string;
  editCount: number;
}

export interface DocumentCase {
  id: string;
  gsUri: string;
  pipelineId: string;
  documentArea: string;
  status: CaseStatus;
  currentNodeId?: string;
  steps: AgentExecutionStep[];
  reviews: HitlReview[];
  ontologySourceIds: string[];
  violations: IntakeViolation[];
  quarantinedAtNodeId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PipelineRun {
  id: string;
  pipelineId: string;
  caseId: string;
  pathTaken: string[];
  referencePath: string[];
  status: CaseStatus;
  startedAt: string;
  endedAt?: string;
  isLive: boolean;
}
