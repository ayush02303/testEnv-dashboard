import agentConfigJson from '@/config/agent_config.json';
import agentRolesConfigJson from '@/config/agent_roles.config.json';
import operationConfigJson from '@/config/operation_config.json';
import environmentConfigJson from '@/config/environment.config.json';
import kpiGlossaryConfigJson from '@/config/kpi_glossary.config.json';
import kpiLayersConfigJson from '@/config/kpi_layers.config.json';
import medicalDocumentAreasConfigJson from '@/config/medical_document_areas.config.json';
import ontologySourcesConfigJson from '@/config/ontology_sources.config.json';
import smeLegendConfigJson from '@/config/sme_legend.config.json';
import externalSystemsConfigJson from '@/config/external_systems.config.json';
import sourceDocumentTypesConfigJson from '@/config/source_document_types.config.json';
import epiStageDetailsConfigJson from '@/config/epi_stage_details.config.json';
import agentOutputTemplatesConfigJson from '@/config/agent_output_templates.config.json';
import documentationGuideConfigJson from '@/config/documentation_guide.config.json';
import securityDfdElementsConfigJson from '@/config/security_dfd_elements.config.json';
import securityDfdFlowsConfigJson from '@/config/security_dfd_flows.config.json';
import securityThreatsConfigJson from '@/config/security_threats.config.json';
import type {
  AgentConfig,
  AgentOutputTemplatesConfig,
  AgentRolesConfig,
  DfdElementsConfig,
  DfdFlowsConfig,
  DocumentationGuideConfig,
  EnvironmentConfig,
  EpiStageDetailsConfig,
  ExternalSystemsConfig,
  KpiGlossaryConfig,
  KpiLayersConfig,
  MedicalDocumentAreasConfig,
  OntologySourcesConfig,
  OperationConfig,
  SmeLegendConfig,
  SourceDocumentTypesConfig,
  ThreatsConfig,
} from '@/types/config';

export const agentConfig = agentConfigJson as AgentConfig;
export const agentRolesConfig = agentRolesConfigJson as AgentRolesConfig;
export const operationConfig = operationConfigJson as OperationConfig;
export const environmentConfig = environmentConfigJson as EnvironmentConfig;
export const kpiGlossaryConfig = kpiGlossaryConfigJson as KpiGlossaryConfig;
export const kpiLayersConfig = kpiLayersConfigJson as KpiLayersConfig;
export const medicalDocumentAreasConfig = medicalDocumentAreasConfigJson as MedicalDocumentAreasConfig;
export const ontologySourcesConfig = ontologySourcesConfigJson as OntologySourcesConfig;
export const smeLegendConfig = smeLegendConfigJson as SmeLegendConfig;
export const externalSystemsConfig = externalSystemsConfigJson as ExternalSystemsConfig;
export const sourceDocumentTypesConfig = sourceDocumentTypesConfigJson as SourceDocumentTypesConfig;
export const epiStageDetailsConfig = epiStageDetailsConfigJson as EpiStageDetailsConfig;
export const agentOutputTemplatesConfig = agentOutputTemplatesConfigJson as AgentOutputTemplatesConfig;
export const documentationGuideConfig = documentationGuideConfigJson as DocumentationGuideConfig;
export const securityDfdElementsConfig = securityDfdElementsConfigJson as DfdElementsConfig;
export const securityDfdFlowsConfig = securityDfdFlowsConfigJson as DfdFlowsConfig;
export const securityThreatsConfig = securityThreatsConfigJson as ThreatsConfig;

export function getAgentById(agentId: string) {
  return agentConfig.agents.find((agent) => agent.id === agentId);
}

export function getPipelineById(pipelineId: string) {
  return operationConfig.pipelines.find((pipeline) => pipeline.id === pipelineId);
}

export function getDocumentAreaById(areaId: string) {
  return medicalDocumentAreasConfig.areas.find((area) => area.id === areaId);
}

export function getStageDetailByAgentId(agentId: string) {
  return epiStageDetailsConfig.stages.find((stage) => stage.agentId === agentId);
}

export function getOutputTemplateByAgentId(agentId: string) {
  return agentOutputTemplatesConfig.templates.find((template) => template.agentId === agentId);
}

export function getDfdElementById(elementId: string) {
  return securityDfdElementsConfig.elements.find((element) => element.id === elementId);
}

export function getThreatsForElement(elementId: string) {
  return securityThreatsConfig.threats.filter((threat) => threat.affectedElementIds.includes(elementId));
}
