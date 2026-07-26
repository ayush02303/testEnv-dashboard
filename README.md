# Multi-Agent HITL Observability Dashboard

A React dashboard for monitoring a multi-agent document-processing pipeline with
Human-in-the-Loop (HITL) review gates. Everything — agents, pipeline topology, HITL
gates, environments, KPI definitions, document classifications, ontology sources, and
SME personas — is driven by JSON config files with dummy/generic data. There is no live
backend: pipeline "real-time" movement is simulated entirely client-side.

## Stack

| Concern | Choice |
|---|---|
| Build tool | Vite |
| Language | TypeScript (strict) |
| UI framework | React 18 |
| Styling | Tailwind CSS + local shadcn/ui-style primitives (`src/components/ui`) |
| State / simulation | Zustand |
| Routing | React Router |
| Tables | TanStack Table v8 (per-column filters) |
| Charts | Recharts |
| Tree / DAG visualization | `@xyflow/react` (React Flow) |
| Package registry | JFrog Artifactory (see `.npmrc`) |

## Getting started

```bash
export JF_ARTIFACTORY_AUTH=<token>   # required once, read by .npmrc
npm install
npm run generate:mock-data           # optional: regenerate src/mock/fixtures/*.json
npm run dev                          # http://localhost:5173
```

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck`, `npm run lint`,
`npm run format`.

## Folder structure

```
src/
  app/            App shell, router, global CSS
  routes/         One component per page/route
  config/         *.config.json — all dummy/reference data lives here, never in .tsx
  types/          Shared TypeScript types (config, domain, metrics)
  mock/
    generators/   Seeded, deterministic fixture generator
    fixtures/     Generated JSON consumed at runtime (committed, regenerate via script)
  store/          Zustand store (single source of truth for cases/runs/persona/env)
  simulation/     Client-side pipeline state machine + event types
  components/
    ui/           Base primitives (Button, Card, Tabs, Select, etc.)
    charts/       Recharts wrappers (time series, category bars, radar)
    tables/       TanStack Table wrapper with per-column filtering
    tree/         React Flow pipeline topology graph
    layout/       Shell, nav, environment badge, persona switcher
    domain/       Feature-specific components (e.g. pipeline trigger form)
  hooks/          Derived-metric selectors over the store (counts, aggregates)
  lib/            Generic utilities (seeded RNG, className helper)
scripts/
  generate-mock-data.ts   Regenerates everything under src/mock/fixtures/
```

## Configuration files (`src/config/`)

All pipeline/agent/business data is JSON, not hardcoded, so the dashboard can be
repointed at a different fleet of agents or pipeline shape without touching code.

- **`agent_config.json`** — one entry per agent: id, name, description, `model`
  (dummy Vertex AI model id), `maturityTags` (multi-select: `emerging` / `competent`
  / `expert` / `exceptional` / `virtuoso`), version, owner, status.
- **`operation_config.json`** — one entry per pipeline: a node/edge graph mixing
  `agent`, `hitl`, and `terminal` node types, with edges optionally tagged
  `accepted`/`rejected`. This is both the reference path used to decide whether a case
  "completed end-to-end" and the graph rendered by the topology viewer.
- **`environment.config.json`** — current environment (`dev`/`qa`/`prod`) and its label/color.
- **`kpi_glossary.config.json`** — governed KPI registry (Model Scope): one definition,
  formula, unit, and owner per KPI so the same metric name means the same thing
  everywhere it's shown.
- **`medical_document_areas.config.json`** — document classification taxonomy
  (structured / terminology / narrative / regulatory).
- **`ontology_sources.config.json`** — generic ontology/terminology-normalization tool
  descriptors and which document areas they apply to.
- **`sme_legend.config.json`** — SME persona definitions (visible metric scopes,
  default landing route) used by the top-bar persona switcher.

## Data model (`src/types/`)

- **`config.ts`** — shapes of the config files above, plus shared enums
  (`MaturityTag`, `HitlSeverity`, `MetricScopeId`, `EnvironmentId`).
- **`domain.ts`** — runtime entities: `DocumentCase` (a document moving through a
  pipeline, holding its `steps` and `reviews`), `AgentExecutionStep`, `HitlReview`,
  `FeedbackEntry`, `PipelineRun` (path taken vs. reference path).
- **`metrics.ts`** — `MetricScopeDatum` (GCP-flavored scope time series),
  `AgentDailyMetric`, `PipelineFailureEvent`, `AgentEvaluationMetric` (Task Success,
  Safety, Helpfulness, Exact Match), `AgentRuntimeMetric` (request count by response
  class, latency percentiles, CPU/memory allocation, token count, tool-calling count).

## Mock data

`scripts/generate-mock-data.ts` uses a small seeded PRNG (`src/lib/rng.ts`, no external
dependency) so the fixtures are reproducible. It produces:

- 150 historical `DocumentCase`s spread across all configured pipelines and the last 90
  days (~70% completed, ~20% rejected at a HITL gate, ~10% failed/in-progress), each with
  2–5 execution steps and any HITL reviews/feedback along its path.
- Daily `AgentDailyMetric` rows per agent (accuracy, confidence, throughput, failures, edits).
- Daily `MetricScopeDatum` rows per GCP-flavored source (Pub/Sub, BigQuery, Vertex AI,
  audit trail, KPI drift, SME access) across all six metric scopes.
- A handful of `PipelineFailureEvent`s tied to failed steps.
- Daily `AgentEvaluationMetric` rows per agent — Task Success rate, Safety score,
  Helpfulness score, and Exact Match rate, biased by each agent's configured maturity
  tag so higher-maturity agents trend toward higher scores.
- Daily `AgentRuntimeMetric` rows per agent — request counts split by 2xx/4xx/5xx,
  p50/p95 latency, container CPU/memory allocation, token consumption, and
  tool-calling count, with error volume similarly biased by maturity.

Output lands in `src/mock/fixtures/*.json`, loaded by `src/mock/index.ts` and used to
seed the Zustand store on startup. Re-run `npm run generate:mock-data` any time the
config files change shape or you want a different seed/volume.

## Simulation engine (`src/simulation/engine.ts`)

Triggering a run (via the Overview page's gs:// form) does not call any backend — it
walks the selected pipeline's node graph from `operation_config.json`:

1. `trigger(gsUri, pipelineId)` creates a `DocumentCase` + `PipelineRun` and enters the
   entry node.
2. Agent nodes auto-advance after a randomized dwell time (with a random confidence/
   latency step written to the case).
3. HITL nodes pause traversal and create a `HitlReview`; nothing advances until
   `resolveHitlGate(reviewId, decision, reviewer)` is called (from the Reviewer page).
4. Terminal nodes close out the run as `completed` or `rejected`.

A single `setInterval` tick (~1.2s) drives all active runs; the engine writes into the
Zustand store, so any subscribed component re-renders reactively — this is what makes
the pipeline tracker feel "live" without a server.

## GCP agent evaluation & runtime monitoring metrics

Two additional metric families are modeled on the concepts of a managed agent
platform's evaluation and monitoring surfaces (illustrative naming, no live GCP
connection — all values come from `agent-evaluation-metrics.json` and
`agent-runtime-metrics.json` in the mock fixtures):

- **Agent Evaluation** — `taskSuccessRate`, `safetyScore`, `helpfulnessScore` (all
  reference-free, i.e. scored from the agent's trace alone) and `exactMatchRate`
  (reference-based, i.e. scored against a golden-answer eval set). Surfaces fleet-wide
  as a trend chart on **AI Performance**, and per-agent on the **Agent Detail** page.
- **Agent Runtime Monitoring** — `requestCount` split by response class (2xx/4xx/5xx),
  `requestLatencyP50Ms`/`P95Ms`, `containerCpuAllocationSeconds`,
  `containerMemoryAllocationMb`, `tokenCount`, and `toolCallingCount`. Surfaces
  fleet-wide inside **Technical Health → Compute** (alongside the existing Vertex AI/
  BigQuery series) and per-agent on the **Agent Detail** page.

Both families are registered in `kpi_glossary.config.json` (Model Scope) so their
definitions are consistent everywhere they're displayed, and both are biased in the
mock generator by each agent's `maturityTags` — higher-maturity agents trend toward
higher evaluation scores and lower error rates.

## Pages / routes

| Route | Purpose |
|---|---|
| `/` | Overview — KPI summary, environment badge, pipeline trigger form, active runs |
| `/performance` | AI Performance — fleet-wide accuracy/confidence trend, filterable agent roster |
| `/performance/agents/:agentId` | Per-agent detail — config, trend chart, capability radar |
| `/hitl` | HITL queue — filterable review table, acceptance/rejection by gate |
| `/hitl/:reviewId` | HITL Reviewer — confidence/severity detail, accept/reject + feedback |
| `/technical-health` | Six metric scopes (emit/ingest/store/compute/model/serve) as sub-tabs |
| `/maturity` | Agent Maturity — agents grouped by maturity tag |
| `/maturity/agents/:agentId` | Same detail view as AI Performance's agent page |
| `/governance` | Governance & Evidence — KPI glossary, ontology/area coverage |
| `/tree` | Pipeline Topology — React Flow graph per pipeline, click a node to drill in |
| `/pipeline/:runId` | Run detail — live tracker graph, execution steps, linked HITL reviews |

## Notable UI conventions

- Every data table (`src/components/tables/DataTable.tsx`) supports per-column text or
  select filtering out of the box — pass `meta: { filterKind, filterOptions }` on a
  `ColumnDef` to opt a column in.
- Clicking a HITL node in any topology/tracker graph, or a row in the HITL queue table,
  routes to `/hitl/:reviewId` — the single "Reviewer" surface for accept/reject/feedback.
- The top-bar persona switcher (`sme_legend.config.json`) and environment badge
  (`environment.config.json`) are both config-driven, not hardcoded.
- No company names or business-specific literals appear in `.ts`/`.tsx` source — only in
  the JSON config files, and even those use generic/pharma-standard terminology.
