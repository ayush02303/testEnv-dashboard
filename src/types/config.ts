export type MaturityTag = 'emerging' | 'competent' | 'expert' | 'exceptional' | 'virtuoso';

export type AgentStatus = 'active' | 'inactive' | 'deprecated' | 'canary';

export type RiskTier = 'low' | 'medium' | 'medium-high' | 'critical' | 'maximum';

export interface AgiLevel {
  code: string;
  label: string;
}

export interface AutonomyRisk {
  code: string;
  role: string;
  riskTier: RiskTier;
}

export interface AgentConfigEntry {
  id: string;
  name: string;
  description: string;
  model: string;
  maturityTags: MaturityTag[];
  agiLevel: AgiLevel;
  autonomyRisk: AutonomyRisk;
  version: string;
  owner: string;
  status: AgentStatus;
}

export interface AgentConfig {
  agents: AgentConfigEntry[];
}

export interface AgentRole {
  id: string;
  label: string;
  description: string;
  agentIds: string[];
  gateIds: string[];
}

export interface AgentRolesConfig {
  roles: AgentRole[];
}

export type PipelineNodeType = 'agent' | 'hitl' | 'terminal';
export type HitlSeverity = 'critical' | 'medium' | 'low';
export type EdgeCondition = 'accepted' | 'rejected' | 'disposition';

export interface NodePosition {
  x: number;
  y: number;
}

export interface PipelineAgentNode {
  id: string;
  type: 'agent';
  refId: string;
  label: string;
  position?: NodePosition;
}

export interface PipelineHitlNode {
  id: string;
  type: 'hitl';
  gateId: string;
  label: string;
  severityDefault: HitlSeverity;
  position?: NodePosition;
}

export interface PipelineTerminalNode {
  id: string;
  type: 'terminal';
  label: string;
  outcome: 'accepted' | 'rejected' | 'failed' | 'quarantined';
  position?: NodePosition;
}

export type PipelineNode = PipelineAgentNode | PipelineHitlNode | PipelineTerminalNode;

export interface PipelineEdge {
  from: string;
  to: string;
  condition?: EdgeCondition;
}

export interface PipelineSection {
  id: string;
  label: string;
  description: string;
  nodeIds: string[];
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  documentArea: string;
  entryNodeId: string;
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  sections: PipelineSection[];
}

export interface OperationConfig {
  pipelines: PipelineDefinition[];
}

export type EnvironmentId = 'dev' | 'qa' | 'prod';

export interface EnvironmentDescriptor {
  label: string;
  color: string;
}

export interface EnvironmentConfig {
  current: EnvironmentId;
  environments: Record<EnvironmentId, EnvironmentDescriptor>;
}

export type MetricScopeId = 'emit' | 'ingest' | 'store' | 'compute' | 'model' | 'serve';
export type KpiLayerId = 'model-and-data' | 'pipeline' | 'output' | 'operational' | 'governance';

export interface KpiDefinition {
  id: string;
  name: string;
  definition: string;
  scope: MetricScopeId;
  layer: KpiLayerId;
  unit: string;
  owner: string;
  formula: string;
}

export interface KpiGlossaryConfig {
  kpis: KpiDefinition[];
}

export interface KpiLayer {
  id: KpiLayerId;
  label: string;
  description: string;
}

export interface KpiLayersConfig {
  layers: KpiLayer[];
}

export interface ExternalSystem {
  id: string;
  name: string;
  vendor: string;
  purpose: string;
  appliesToAgentIds: string[];
}

export interface ExternalSystemsConfig {
  systems: ExternalSystem[];
}

export interface SourceDocumentType {
  id: string;
  label: string;
  extensions: string[];
  description: string;
}

export interface SourceDocumentTypesConfig {
  documentTypes: SourceDocumentType[];
}

export interface EpiStageDetail {
  agentId: string;
  summary: string;
  fields: { label: string; value: string }[];
}

export interface EpiStageDetailsConfig {
  stages: EpiStageDetail[];
}

export type AgentOutputFieldKind = 'percent' | 'count' | 'enum' | 'text';

export interface AgentOutputFieldTemplate {
  label: string;
  kind: AgentOutputFieldKind;
  options?: string[];
  min?: number;
  max?: number;
  text?: string[];
}

export interface AgentOutputTemplate {
  agentId: string;
  fields: AgentOutputFieldTemplate[];
}

export interface AgentOutputTemplatesConfig {
  templates: AgentOutputTemplate[];
}

export interface DocumentationSubsection {
  id: string;
  title: string;
  paragraphs: string[];
}

export interface DocumentationSection {
  id: string;
  title: string;
  paragraphs: string[];
  subsections?: DocumentationSubsection[];
}

export interface DocumentationGuideConfig {
  guide: DocumentationSection[];
}

export interface MedicalDocumentArea {
  id: string;
  label: string;
  description: string;
}

export interface MedicalDocumentAreasConfig {
  areas: MedicalDocumentArea[];
}

export interface OntologySource {
  id: string;
  name: string;
  vendor: string;
  appliesToAreas: string[];
  description: string;
}

export interface OntologySourcesConfig {
  sources: OntologySource[];
}

export interface SmeLegend {
  id: string;
  label: string;
  visibleScopes: MetricScopeId[];
  defaultRoute: string;
  description: string;
}

export interface SmeLegendConfig {
  legends: SmeLegend[];
}

export type DfdElementType = 'process' | 'external-entity' | 'data-store';

export interface DfdElement {
  id: string;
  type: DfdElementType;
  name: string;
  description: string;
  position?: NodePosition;
}

export interface DfdElementsConfig {
  elements: DfdElement[];
}

export interface DfdFlow {
  id: string;
  from: string;
  to: string;
  label: string;
  description: string;
  crossesTrustBoundary?: boolean;
}

export interface DfdFlowsConfig {
  flows: DfdFlow[];
}

export type ThreatRating = 'high' | 'medium' | 'low';

export interface ThreatRegisterEntry {
  id: string;
  title: string;
  rating: ThreatRating;
  affectedElementIds: string[];
  description: string;
}

export interface ThreatSummary {
  rating: ThreatRating;
  count: number;
  description: string;
}

export interface ThreatsConfig {
  summary: ThreatSummary[];
  totalCount: number;
  methodology: string;
  threats: ThreatRegisterEntry[];
}
