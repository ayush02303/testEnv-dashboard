#!/usr/bin/env python3
"""Generates docs/Implementation-Overview.docx from the project README content."""

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

OUT_PATH = os.path.join(os.path.dirname(__file__), "..", "docs", "Implementation-Overview.docx")

MONO_FONT = "Consolas"
BODY_FONT = "Calibri"

doc = Document()

# --- base style tuning -------------------------------------------------
normal = doc.styles["Normal"]
normal.font.name = BODY_FONT
normal.font.size = Pt(10.5)

for level, size in [(1, 22), (2, 16), (3, 13)]:
    style = doc.styles[f"Heading {level}"]
    style.font.name = BODY_FONT
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
    style.font.bold = True


def set_cell_shading(cell, color_hex):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color_hex)
    tc_pr.append(shd)


def add_title_page():
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("Multi-Agent HITL Observability Dashboard")
    run.font.size = Pt(28)
    run.font.bold = True
    run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)

    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run2 = subtitle.add_run("Implementation Overview")
    run2.font.size = Pt(16)
    run2.font.color.rgb = RGBColor(0x47, 0x55, 0x69)

    doc.add_paragraph()
    intro = doc.add_paragraph(
        "A React dashboard for monitoring a multi-agent document-processing pipeline "
        "with Human-in-the-Loop (HITL) review gates. Agents, pipeline topology, HITL "
        "gates, environments, KPI definitions, document classifications, ontology "
        "sources, and SME personas are all driven by JSON configuration files "
        "populated with dummy/generic data. There is no live backend — pipeline "
        "“real-time” movement is simulated entirely client-side."
    )
    intro.alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_page_break()


def add_bullets(items, style="List Bullet"):
    for item in items:
        p = doc.add_paragraph(style=style)
        add_inline_markdown(p, item)


def add_inline_markdown(paragraph, text):
    """Very small subset renderer: **bold**, `code`."""
    i = 0
    buf = ""
    while i < len(text):
        if text[i : i + 2] == "**":
            end = text.find("**", i + 2)
            if end != -1:
                if buf:
                    paragraph.add_run(buf)
                    buf = ""
                run = paragraph.add_run(text[i + 2 : end])
                run.bold = True
                i = end + 2
                continue
        if text[i] == "`":
            end = text.find("`", i + 1)
            if end != -1:
                if buf:
                    paragraph.add_run(buf)
                    buf = ""
                run = paragraph.add_run(text[i + 1 : end])
                run.font.name = MONO_FONT
                run.font.size = Pt(9.5)
                shading_elm = OxmlElement("w:highlight")
                shading_elm.set(qn("w:val"), "lightGray")
                run._r.get_or_add_rPr().append(shading_elm)
                i = end + 1
                continue
        buf += text[i]
        i += 1
    if buf:
        paragraph.add_run(buf)


def add_code_block(code_text):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(8)
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "F3F4F6")
    pPr.append(shd)
    run = p.add_run(code_text)
    run.font.name = MONO_FONT
    run.font.size = Pt(9)
    return p


def add_table(headers, rows, col_widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Light Grid Accent 1"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr_cells = table.rows[0].cells
    for i, h in enumerate(headers):
        hdr_cells[i].text = ""
        run = hdr_cells[i].paragraphs[0].add_run(h)
        run.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        set_cell_shading(hdr_cells[i], "1F2937")
    for row in rows:
        cells = table.add_row().cells
        for i, val in enumerate(row):
            cells[i].text = ""
            add_inline_markdown(cells[i].paragraphs[0], val)
    if col_widths:
        for row in table.rows:
            for i, w in enumerate(col_widths):
                row.cells[i].width = Inches(w)
    doc.add_paragraph()
    return table


# ------------------------------------------------------------------------
add_title_page()

# 1. Stack
doc.add_heading("1. Technology Stack", level=1)
add_table(
    ["Concern", "Choice"],
    [
        ["Build tool", "Vite"],
        ["Language", "TypeScript (strict mode)"],
        ["UI framework", "React 18"],
        ["Styling", "Tailwind CSS + local shadcn/ui-style primitives (`src/components/ui`)"],
        ["State / simulation", "Zustand"],
        ["Routing", "React Router"],
        ["Tables", "TanStack Table v8 (per-column filters)"],
        ["Charts", "Recharts"],
        ["Tree / DAG visualization", "@xyflow/react (React Flow)"],
        ["Package registry", "JFrog Artifactory (see `.npmrc`)"],
    ],
    col_widths=[2.2, 4.0],
)

# 2. Getting started
doc.add_heading("2. Getting Started", level=1)
add_code_block(
    "export JF_ARTIFACTORY_AUTH=<token>   # required once, read by .npmrc\n"
    "npm install\n"
    "npm run generate:mock-data           # optional: regenerate src/mock/fixtures/*.json\n"
    "npm run dev                          # http://localhost:5173"
)
p = doc.add_paragraph()
add_inline_markdown(
    p,
    "Other available scripts: `npm run build`, `npm run preview`, `npm run typecheck`, "
    "`npm run lint`, `npm run format`.",
)

# 3. Folder structure
doc.add_heading("3. Folder Structure", level=1)
add_code_block(
    "src/\n"
    "  app/            App shell, router, global CSS\n"
    "  routes/         One component per page/route\n"
    "  config/         *.config.json — all dummy/reference data lives here, never in .tsx\n"
    "  types/          Shared TypeScript types (config, domain, metrics)\n"
    "  mock/\n"
    "    generators/   Seeded, deterministic fixture generator\n"
    "    fixtures/     Generated JSON consumed at runtime (committed, regenerate via script)\n"
    "  store/          Zustand store (single source of truth for cases/runs/persona/env)\n"
    "  simulation/     Client-side pipeline state machine + event types\n"
    "  components/\n"
    "    ui/           Base primitives (Button, Card, Tabs, Select, etc.)\n"
    "    charts/       Recharts wrappers (time series, category bars, radar)\n"
    "    tables/       TanStack Table wrapper with per-column filtering\n"
    "    tree/         React Flow pipeline topology graph\n"
    "    layout/       Shell, nav, environment badge, persona switcher\n"
    "    domain/       Feature-specific components (e.g. pipeline trigger form)\n"
    "  hooks/          Derived-metric selectors over the store (counts, aggregates)\n"
    "  lib/            Generic utilities (seeded RNG, className helper)\n"
    "scripts/\n"
    "  generate-mock-data.ts   Regenerates everything under src/mock/fixtures/"
)

# 4. Configuration files
doc.add_heading("4. Configuration Files (src/config/)", level=1)
doc.add_paragraph(
    "All pipeline/agent/business data is JSON, not hardcoded, so the dashboard can be "
    "repointed at a different fleet of agents or pipeline shape without touching code."
)
add_bullets(
    [
        "**agent_config.json** — one entry per agent: id, name, description, `model` "
        "(dummy Vertex AI model id), `maturityTags` (multi-select: `emerging` / "
        "`competent` / `expert` / `exceptional` / `virtuoso`), version, owner, status.",
        "**operation_config.json** — one entry per pipeline: a node/edge graph mixing "
        "`agent`, `hitl`, and `terminal` node types, with edges optionally tagged "
        "`accepted`/`rejected`. This is both the reference path used to decide whether a "
        "case “completed end-to-end” and the graph rendered by the topology viewer.",
        "**environment.config.json** — current environment (`dev`/`qa`/`prod`) and its label/color.",
        "**kpi_glossary.config.json** — governed KPI registry (Model Scope): one "
        "definition, formula, unit, and owner per KPI so the same metric name means the "
        "same thing everywhere it's shown.",
        "**medical_document_areas.config.json** — document classification taxonomy "
        "(structured / terminology / narrative / regulatory).",
        "**ontology_sources.config.json** — generic ontology/terminology-normalization "
        "tool descriptors and which document areas they apply to.",
        "**sme_legend.config.json** — SME persona definitions (visible metric scopes, "
        "default landing route) used by the top-bar persona switcher.",
    ]
)

# 5. Data model
doc.add_heading("5. Data Model (src/types/)", level=1)
add_bullets(
    [
        "**config.ts** — shapes of the config files above, plus shared enums "
        "(`MaturityTag`, `HitlSeverity`, `MetricScopeId`, `EnvironmentId`).",
        "**domain.ts** — runtime entities: `DocumentCase` (a document moving through "
        "a pipeline, holding its `steps` and `reviews`), `AgentExecutionStep`, "
        "`HitlReview`, `FeedbackEntry`, `PipelineRun` (path taken vs. reference path).",
        "**metrics.ts** — `MetricScopeDatum` (GCP-flavored scope time series), "
        "`AgentDailyMetric`, `PipelineFailureEvent`, `AgentEvaluationMetric` (Task "
        "Success, Safety, Helpfulness, Exact Match), `AgentRuntimeMetric` (request count "
        "by response class, latency percentiles, CPU/memory allocation, token count, "
        "tool-calling count).",
    ]
)

# 6. Mock data
doc.add_heading("6. Mock Data Generation", level=1)
doc.add_paragraph(
    "scripts/generate-mock-data.ts uses a small seeded PRNG (src/lib/rng.ts, no external "
    "dependency) so the fixtures are reproducible. It produces:"
)
add_bullets(
    [
        "150 historical `DocumentCase`s spread across all configured pipelines and the "
        "last 90 days (~70% completed, ~20% rejected at a HITL gate, ~10% "
        "failed/in-progress), each with 2–5 execution steps and any HITL "
        "reviews/feedback along its path.",
        "Daily `AgentDailyMetric` rows per agent (accuracy, confidence, throughput, failures, edits).",
        "Daily `MetricScopeDatum` rows per GCP-flavored source (Pub/Sub, BigQuery, Vertex "
        "AI, audit trail, KPI drift, SME access) across all six metric scopes.",
        "A handful of `PipelineFailureEvent`s tied to failed steps.",
        "Daily `AgentEvaluationMetric` rows per agent — Task Success rate, Safety "
        "score, Helpfulness score, and Exact Match rate, biased by each agent's "
        "configured maturity tag so higher-maturity agents trend toward higher scores.",
        "Daily `AgentRuntimeMetric` rows per agent — request counts split by "
        "2xx/4xx/5xx, p50/p95 latency, container CPU/memory allocation, token "
        "consumption, and tool-calling count, with error volume similarly biased by maturity.",
    ]
)
doc.add_paragraph(
    "Output lands in src/mock/fixtures/*.json, loaded by src/mock/index.ts and used to "
    "seed the Zustand store on startup. Re-run npm run generate:mock-data any time the "
    "config files change shape or you want a different seed/volume."
)

# 7. Simulation engine
doc.add_heading("7. Simulation Engine (src/simulation/engine.ts)", level=1)
doc.add_paragraph(
    "Triggering a run (via the Overview page's gs:// form) does not call any backend — "
    "it walks the selected pipeline's node graph from operation_config.json:"
)
add_bullets(
    [
        "`trigger(gsUri, pipelineId)` creates a `DocumentCase` + `PipelineRun` and enters the entry node.",
        "Agent nodes auto-advance after a randomized dwell time (with a random confidence/latency step written to the case).",
        "HITL nodes pause traversal and create a `HitlReview`; nothing advances until "
        "`resolveHitlGate(reviewId, decision, reviewer)` is called (from the Reviewer page).",
        "Terminal nodes close out the run as `completed` or `rejected`.",
    ],
    style="List Number",
)
doc.add_paragraph(
    "A single setInterval tick (~1.2s) drives all active runs; the engine writes into "
    "the Zustand store, so any subscribed component re-renders reactively — this is "
    "what makes the pipeline tracker feel “live” without a server."
)

# 8. GCP evaluation & monitoring
doc.add_heading("8. GCP Agent Evaluation & Runtime Monitoring Metrics", level=1)
doc.add_paragraph(
    "Two additional metric families are modeled on the concepts of a managed agent "
    "platform's evaluation and monitoring surfaces (illustrative naming, no live GCP "
    "connection — all values come from agent-evaluation-metrics.json and "
    "agent-runtime-metrics.json in the mock fixtures):"
)
add_bullets(
    [
        "**Agent Evaluation** — `taskSuccessRate`, `safetyScore`, `helpfulnessScore` "
        "(all reference-free, i.e. scored from the agent's trace alone) and "
        "`exactMatchRate` (reference-based, i.e. scored against a golden-answer eval "
        "set). Surfaces fleet-wide as a trend chart on AI Performance, and per-agent on "
        "the Agent Detail page.",
        "**Agent Runtime Monitoring** — `requestCount` split by response class "
        "(2xx/4xx/5xx), `requestLatencyP50Ms`/`P95Ms`, `containerCpuAllocationSeconds`, "
        "`containerMemoryAllocationMb`, `tokenCount`, and `toolCallingCount`. Surfaces "
        "fleet-wide inside Technical Health → Compute (alongside the existing Vertex "
        "AI/BigQuery series) and per-agent on the Agent Detail page.",
    ]
)
doc.add_paragraph(
    "Both families are registered in kpi_glossary.config.json (Model Scope) so their "
    "definitions are consistent everywhere they're displayed, and both are biased in the "
    "mock generator by each agent's maturityTags — higher-maturity agents trend "
    "toward higher evaluation scores and lower error rates."
)

# 9. Pages / routes
doc.add_heading("9. Pages / Routes", level=1)
add_table(
    ["Route", "Purpose"],
    [
        ["/", "Overview — KPI summary, environment badge, pipeline trigger form, active runs"],
        ["/performance", "AI Performance — fleet-wide accuracy/confidence trend, filterable agent roster"],
        ["/performance/agents/:agentId", "Per-agent detail — config, trend chart, capability radar"],
        ["/hitl", "HITL queue — filterable review table, acceptance/rejection by gate"],
        ["/hitl/:reviewId", "HITL Reviewer — confidence/severity detail, accept/reject + feedback"],
        ["/technical-health", "Six metric scopes (emit/ingest/store/compute/model/serve) as sub-tabs"],
        ["/maturity", "Agent Maturity — agents grouped by maturity tag"],
        ["/maturity/agents/:agentId", "Same detail view as AI Performance's agent page"],
        ["/governance", "Governance & Evidence — KPI glossary, ontology/area coverage"],
        ["/tree", "Pipeline Topology — React Flow graph per pipeline, click a node to drill in"],
        ["/pipeline/:runId", "Run detail — live tracker graph, execution steps, linked HITL reviews"],
    ],
    col_widths=[2.0, 4.5],
)

# 10. UI conventions
doc.add_heading("10. Notable UI Conventions", level=1)
add_bullets(
    [
        "Every data table (`src/components/tables/DataTable.tsx`) supports per-column "
        "text or select filtering out of the box — pass `meta: { filterKind, "
        "filterOptions }` on a `ColumnDef` to opt a column in.",
        "Clicking a HITL node in any topology/tracker graph, or a row in the HITL queue "
        "table, routes to `/hitl/:reviewId` — the single “Reviewer” surface "
        "for accept/reject/feedback.",
        "The top-bar persona switcher (`sme_legend.config.json`) and environment badge "
        "(`environment.config.json`) are both config-driven, not hardcoded.",
        "No company names or business-specific literals appear in .ts/.tsx source — "
        "only in the JSON config files, and even those use generic/pharma-standard terminology.",
    ]
)

os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
doc.save(OUT_PATH)
print(f"Wrote {OUT_PATH}")
