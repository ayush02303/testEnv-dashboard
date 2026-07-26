export type SimulationEventType =
  | 'RUN_STARTED'
  | 'NODE_ENTERED'
  | 'NODE_COMPLETED'
  | 'HITL_GATE_REACHED'
  | 'RUN_COMPLETED'
  | 'RUN_FAILED';

export interface SimulationEvent {
  type: SimulationEventType;
  runId: string;
  caseId: string;
  nodeId: string;
  timestamp: string;
}

export type SimulationListener = (event: SimulationEvent) => void;
