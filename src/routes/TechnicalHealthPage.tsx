import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart';
import {
  fixtureAgentEvaluationMetrics,
  fixtureAgentDailyMetrics,
  fixtureAgentRuntimeMetrics,
  fixtureMetricScopeData,
} from '@/mock';
import type { MetricScopeId } from '@/types/config';
import { agentRolesConfig, kpiGlossaryConfig, smeLegendConfig } from '@/config';
import { useAgentQualitySummaries, useHitlAggregate } from '@/hooks/useMetrics';

const SCOPES: { id: MetricScopeId; label: string; description: string }[] = [
  { id: 'emit', label: 'Emit', description: 'Functional health of the pipeline itself, grouped by role: Reader, Mapper, Builder, and Inspector (QC Gate & HITL Workbench).' },
  { id: 'ingest', label: 'Ingest', description: 'Pub/Sub message throughput and Cloud Audit Trail events.' },
  { id: 'store', label: 'Store', description: 'BigQuery raw event storage — the durable record of every pipeline transition.' },
  { id: 'compute', label: 'Compute', description: 'Vertex AI inference/evaluation and BigQuery KPI mart compute.' },
  { id: 'model', label: 'Model', description: 'Fleet-wide model performance and the governed KPI semantic layer.' },
  { id: 'serve', label: 'Serve', description: 'The dashboard UI itself — what it serves, to whom, and how much it is used.' },
];

function buildSeries(scope: MetricScopeId) {
  const rows = fixtureMetricScopeData.filter((d) => d.scope === scope);
  const bySource = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = bySource.get(row.source) ?? [];
    list.push(row);
    bySource.set(row.source, list);
  }
  return bySource;
}

function buildEvaluationSeries() {
  const byDate = new Map<string, { taskSuccessSum: number; safetySum: number; helpfulnessSum: number; exactMatchSum: number; count: number }>();
  for (const m of fixtureAgentEvaluationMetrics) {
    const bucket = byDate.get(m.date) ?? { taskSuccessSum: 0, safetySum: 0, helpfulnessSum: 0, exactMatchSum: 0, count: 0 };
    bucket.taskSuccessSum += m.taskSuccessRate;
    bucket.safetySum += m.safetyScore;
    bucket.helpfulnessSum += m.helpfulnessScore;
    bucket.exactMatchSum += m.exactMatchRate;
    bucket.count += 1;
    byDate.set(m.date, bucket);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .filter((_, idx) => idx % 3 === 0)
    .map(([date, bucket]) => ({
      date,
      taskSuccess: Number((bucket.taskSuccessSum / bucket.count).toFixed(3)),
      safety: Number((bucket.safetySum / bucket.count).toFixed(3)),
      helpfulness: Number((bucket.helpfulnessSum / bucket.count).toFixed(3)),
      exactMatch: Number((bucket.exactMatchSum / bucket.count).toFixed(3)),
    }));
}

function buildAccuracySeries() {
  const byDate = new Map<string, { accuracySum: number; confidenceSum: number; count: number }>();
  for (const m of fixtureAgentDailyMetrics) {
    const bucket = byDate.get(m.date) ?? { accuracySum: 0, confidenceSum: 0, count: 0 };
    bucket.accuracySum += m.accuracy;
    bucket.confidenceSum += m.averageConfidence;
    bucket.count += 1;
    byDate.set(m.date, bucket);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .filter((_, idx) => idx % 3 === 0)
    .map(([date, bucket]) => ({
      date,
      accuracy: Number((bucket.accuracySum / bucket.count).toFixed(3)),
      confidence: Number((bucket.confidenceSum / bucket.count).toFixed(3)),
    }));
}

function buildRuntimeSeries() {
  const byDate = new Map<
    string,
    { requests2xx: number; requests4xx: number; requests5xx: number; latencyP95Sum: number; tokenSum: number; toolCallSum: number; count: number }
  >();
  for (const m of fixtureAgentRuntimeMetrics) {
    const bucket =
      byDate.get(m.date) ?? { requests2xx: 0, requests4xx: 0, requests5xx: 0, latencyP95Sum: 0, tokenSum: 0, toolCallSum: 0, count: 0 };
    bucket.requests2xx += m.requestCount2xx;
    bucket.requests4xx += m.requestCount4xx;
    bucket.requests5xx += m.requestCount5xx;
    bucket.latencyP95Sum += m.requestLatencyP95Ms;
    bucket.tokenSum += m.tokenCount;
    bucket.toolCallSum += m.toolCallingCount;
    bucket.count += 1;
    byDate.set(m.date, bucket);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .filter((_, idx) => idx % 3 === 0)
    .map(([date, bucket]) => ({
      date,
      requests2xx: bucket.requests2xx,
      requests4xx: bucket.requests4xx,
      requests5xx: bucket.requests5xx,
      latencyP95Ms: Math.round(bucket.latencyP95Sum / bucket.count),
      tokenCount: bucket.tokenSum,
      toolCallCount: bucket.toolCallSum,
    }));
}

export function TechnicalHealthPage() {
  const navigate = useNavigate();
  const [activeScope, setActiveScope] = useState<MetricScopeId>('emit');
  const bySource = useMemo(() => buildSeries(activeScope), [activeScope]);
  const relevantKpis = kpiGlossaryConfig.kpis.filter((k) => k.scope === activeScope);
  const runtimeSeries = useMemo(() => buildRuntimeSeries(), []);
  const evaluationSeries = useMemo(() => buildEvaluationSeries(), []);
  const accuracySeries = useMemo(() => buildAccuracySeries(), []);
  const agentSummaries = useAgentQualitySummaries();
  const hitl = useHitlAggregate();

  const roleHealth = useMemo(
    () =>
      agentRolesConfig.roles.map((role) => {
        const summaries = agentSummaries.filter((s) => role.agentIds.includes(s.agentId));
        const totalSteps = summaries.reduce((sum, s) => sum + s.totalSteps, 0);
        const failedSteps = summaries.reduce((sum, s) => sum + s.failedSteps, 0);
        const confidenceSum = summaries.reduce((sum, s) => sum + s.averageConfidence * s.totalSteps, 0);
        const averageConfidence = totalSteps > 0 ? confidenceSum / totalSteps : 0;
        const gateBuckets = role.gateIds.map((gateId) => ({ gateId, bucket: hitl.byGate[gateId] }));
        return { role, summaries, totalSteps, failedSteps, averageConfidence, gateBuckets };
      }),
    [agentSummaries, hitl],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Technical Health</h1>
        <p className="text-sm text-muted-foreground">
          Six metric scopes spanning the emit → ingest → store → compute → model → serve data lifecycle, framed
          around how the ePI pipeline actually operates so a system admin can tell which part is unhealthy.
        </p>
      </div>

      <Tabs value={activeScope} onValueChange={(v) => setActiveScope(v as MetricScopeId)}>
        <TabsList className="flex-wrap">
          {SCOPES.map((scope) => (
            <TabsTrigger key={scope.id} value={scope.id}>
              {scope.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {SCOPES.map((scope) => (
          <TabsContent key={scope.id} value={scope.id} className="space-y-4">
            <p className="text-sm text-muted-foreground">{scope.description}</p>

            {relevantKpis.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Governed KPIs for this Scope</CardTitle>
                  <CardDescription>Definitions sourced from kpi_glossary.config.json (Model Scope registry).</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {relevantKpis.map((kpi) => (
                    <div key={kpi.id} className="rounded-md border p-2 text-sm">
                      <div className="font-medium">{kpi.name}</div>
                      <div className="text-xs text-muted-foreground">{kpi.definition}</div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {scope.id === 'emit' && (
              <Card>
                <CardHeader>
                  <CardTitle>Pipeline Roles</CardTitle>
                  <CardDescription>
                    Every agent and HITL gate grouped by functional role, so you can see which part of the pipeline
                    is under strain.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2">
                  {roleHealth.map(({ role, summaries, totalSteps, failedSteps, averageConfidence, gateBuckets }) => (
                    <div key={role.id} className="rounded-md border p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <div className="font-medium">{role.label}</div>
                        <Badge variant={failedSteps > 0 ? 'warning' : 'secondary'}>{totalSteps} executions</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <div>Avg confidence: {(averageConfidence * 100).toFixed(1)}%</div>
                        <div>Failures: {failedSteps}</div>
                      </div>
                      <div className="mt-2 space-y-1">
                        {summaries.map((s) => (
                          <button
                            key={s.agentId}
                            onClick={() => navigate(`/performance/agents/${s.agentId}`)}
                            className="block w-full rounded bg-muted/50 p-1.5 text-left text-xs hover:bg-accent/50"
                          >
                            {s.agentName} — {s.totalSteps} runs, {(s.averageConfidence * 100).toFixed(1)}% confidence
                          </button>
                        ))}
                      </div>
                      {gateBuckets.length > 0 && (
                        <div className="mt-2 space-y-1 border-t pt-2">
                          {gateBuckets.map(({ gateId, bucket }) => (
                            <div key={gateId} className="text-xs text-muted-foreground">
                              <span className="font-medium">{gateId}:</span>{' '}
                              {bucket ? `${bucket.accepted} accepted · ${bucket.rejected} rejected · ${bucket.disposition} disposition` : 'no reviews yet'}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {scope.id === 'compute' && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Agent Runtime Monitoring (Vertex AI Reasoning Engine)</CardTitle>
                    <CardDescription>
                      Fleet-wide request volume by response class, p95 latency, token consumption, and tool-calling
                      activity.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-2">
                    <div>
                      <div className="mb-1 text-xs font-medium text-muted-foreground">Request Count by Response Class</div>
                      <TimeSeriesChart
                        data={runtimeSeries}
                        xKey="date"
                        variant="area"
                        series={[
                          { key: 'requests2xx', label: '2xx', color: '#059669' },
                          { key: 'requests4xx', label: '4xx', color: '#d97706' },
                          { key: 'requests5xx', label: '5xx', color: '#dc2626' },
                        ]}
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-xs font-medium text-muted-foreground">p95 Latency &amp; Token Consumption</div>
                      <TimeSeriesChart
                        data={runtimeSeries}
                        xKey="date"
                        series={[
                          { key: 'latencyP95Ms', label: 'p95 Latency (ms)', color: '#2563eb' },
                          { key: 'toolCallCount', label: 'Tool Calls', color: '#7c3aed' },
                        ]}
                      />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Vertex AI Evaluation</CardTitle>
                    <CardDescription>
                      Fleet-wide reference-free (Task Success, Safety, Helpfulness) and reference-based (Exact
                      Match) evaluation scores.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <TimeSeriesChart
                      data={evaluationSeries}
                      xKey="date"
                      series={[
                        { key: 'taskSuccess', label: 'Task Success', color: '#2563eb' },
                        { key: 'safety', label: 'Safety', color: '#059669' },
                        { key: 'helpfulness', label: 'Helpfulness', color: '#7c3aed' },
                        { key: 'exactMatch', label: 'Exact Match', color: '#d97706' },
                      ]}
                      yDomain={[0.3, 1]}
                    />
                  </CardContent>
                </Card>
              </>
            )}

            {scope.id === 'model' && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Fleet-wide Accuracy &amp; Confidence</CardTitle>
                    <CardDescription>90-day trailing trend across all agents in the pipeline.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <TimeSeriesChart
                      data={accuracySeries}
                      xKey="date"
                      series={[
                        { key: 'accuracy', label: 'Accuracy', color: '#2563eb' },
                        { key: 'confidence', label: 'Confidence', color: '#059669' },
                      ]}
                      yDomain={[0.5, 1]}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Per-Agent Model Performance</CardTitle>
                    <CardDescription>Click an agent for its full detail view.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {agentSummaries.map((s) => (
                      <button
                        key={s.agentId}
                        onClick={() => navigate(`/performance/agents/${s.agentId}`)}
                        className="flex w-full items-center justify-between rounded-md border p-2 text-left text-sm hover:bg-accent/50"
                      >
                        <span className="font-medium">{s.agentName}</span>
                        <span className="flex gap-3 text-xs text-muted-foreground">
                          <span>{(s.averageConfidence * 100).toFixed(1)}% confidence</span>
                          <span>{s.failedSteps} failures</span>
                        </span>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </>
            )}

            {scope.id === 'serve' && (
              <Card>
                <CardHeader>
                  <CardTitle>Views This Dashboard Serves</CardTitle>
                  <CardDescription>Role-based SME legends and the scopes each is configured to see.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2">
                  {smeLegendConfig.legends.map((legend) => (
                    <div key={legend.id} className="rounded-md border p-3 text-sm">
                      <div className="font-medium">{legend.label}</div>
                      <p className="mt-1 text-xs text-muted-foreground">{legend.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {legend.visibleScopes.map((s) => (
                          <Badge key={s} variant="outline">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {Array.from(bySource.entries())
              .filter(([source]) => !(scope.id === 'emit' && ['agent-execution-log', 'qc-gate-log', 'hitl-review-log'].includes(source)))
              .map(([source, rows]) => {
                const valueKeys = Object.keys(rows[0]?.values ?? {});
                const chartData = rows
                  .filter((_, idx) => idx % 3 === 0)
                  .map((row) => ({ timestamp: row.timestamp.slice(0, 10), ...row.values }));
                const displaySource = source === 'bigquery-analytics-jobs' ? 'bigquery-kpi-marts' : source === 'bigquery-dataset-pipeline-runs' ? 'bigquery-raw-event-store' : source;
                return (
                  <Card key={source}>
                    <CardHeader>
                      <CardTitle className="font-mono text-sm">{displaySource}</CardTitle>
                      <CardDescription>Illustrative GCP-flavored metrics (mock data, no live connection).</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <TimeSeriesChart
                        data={chartData}
                        xKey="timestamp"
                        variant="area"
                        series={valueKeys.map((key, idx) => ({
                          key,
                          label: key,
                          color: ['#2563eb', '#059669', '#d97706', '#7c3aed'][idx % 4] as string,
                        }))}
                      />
                    </CardContent>
                  </Card>
                );
              })}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
