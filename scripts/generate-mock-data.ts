import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateFixtures } from '../src/mock/generators/generateFixtures';
import agentConfig from '../src/config/agent_config.json' with { type: 'json' };
import operationConfig from '../src/config/operation_config.json' with { type: 'json' };
import ontologySourcesConfig from '../src/config/ontology_sources.config.json' with { type: 'json' };
import externalSystemsConfig from '../src/config/external_systems.config.json' with { type: 'json' };
import agentOutputTemplatesConfig from '../src/config/agent_output_templates.config.json' with { type: 'json' };
import type {
  AgentConfig,
  AgentOutputTemplatesConfig,
  ExternalSystemsConfig,
  OntologySourcesConfig,
  OperationConfig,
} from '../src/types/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(__dirname, '../src/mock/fixtures');
mkdirSync(fixturesDir, { recursive: true });

const FIXED_NOW = new Date('2026-07-15T00:00:00.000Z').getTime();

const fixtures = generateFixtures(
  agentConfig as AgentConfig,
  operationConfig as OperationConfig,
  ontologySourcesConfig as OntologySourcesConfig,
  externalSystemsConfig as ExternalSystemsConfig,
  agentOutputTemplatesConfig as AgentOutputTemplatesConfig,
  FIXED_NOW,
  42,
  150,
  90,
);

const files: Record<string, unknown> = {
  'cases.json': fixtures.cases,
  'runs.json': fixtures.runs,
  'agent-daily-metrics.json': fixtures.agentDailyMetrics,
  'metric-scope-data.json': fixtures.metricScopeData,
  'failure-events.json': fixtures.failureEvents,
  'agent-evaluation-metrics.json': fixtures.agentEvaluationMetrics,
  'agent-runtime-metrics.json': fixtures.agentRuntimeMetrics,
  'external-system-health.json': fixtures.externalSystemHealth,
};

for (const [filename, data] of Object.entries(files)) {
  writeFileSync(path.join(fixturesDir, filename), JSON.stringify(data, null, 2) + '\n', 'utf-8');
  console.log(`wrote ${filename}`);
}

console.log(
  `Generated ${fixtures.cases.length} cases, ${fixtures.runs.length} runs, ${fixtures.agentDailyMetrics.length} agent-daily-metric rows, ${fixtures.metricScopeData.length} metric-scope rows, ${fixtures.failureEvents.length} failure events.`,
);

