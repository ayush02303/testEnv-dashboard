import { useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getAgentById, getStageDetailByAgentId } from '@/config';
import { fixtureAgentDailyMetrics, fixtureAgentEvaluationMetrics, fixtureAgentRuntimeMetrics } from '@/mock';
import { useDashboardStore } from '@/store/useDashboardStore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart';
import { AgentRadarChart } from '@/components/charts/AgentRadarChart';
import { Button } from '@/components/ui/button';

export function AgentDetailPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const agent = agentId ? getAgentById(agentId) : undefined;
  const stageDetail = agentId ? getStageDetailByAgentId(agentId) : undefined;
  const cases = useDashboardStore((s) => s.cases);

  const series = useMemo(() => {
    if (!agentId) return [];
    return fixtureAgentDailyMetrics
      .filter((m) => m.agentId === agentId)
      .filter((_, idx) => idx % 3 === 0)
      .map((m) => ({ date: m.date, accuracy: m.accuracy, confidence: m.averageConfidence }));
  }, [agentId]);

  const steps = useMemo(() => cases.flatMap((c) => c.steps).filter((s) => s.agentId === agentId), [cases, agentId]);
  const reviews = useMemo(() => cases.flatMap((c) => c.reviews).filter((r) => r.agentId === agentId), [cases, agentId]);

  const evaluationSeries = useMemo(() => {
    if (!agentId) return [];
    return fixtureAgentEvaluationMetrics
      .filter((m) => m.agentId === agentId)
      .filter((_, idx) => idx % 3 === 0)
      .map((m) => ({
        date: m.date,
        taskSuccess: m.taskSuccessRate,
        safety: m.safetyScore,
        helpfulness: m.helpfulnessScore,
        exactMatch: m.exactMatchRate,
      }));
  }, [agentId]);

  const runtimeRows = useMemo(
    () => (agentId ? fixtureAgentRuntimeMetrics.filter((m) => m.agentId === agentId) : []),
    [agentId],
  );
  const runtimeSeries = useMemo(
    () =>
      runtimeRows.filter((_, idx) => idx % 3 === 0).map((m) => ({
        date: m.date,
        requestCount2xx: m.requestCount2xx,
        requestCount4xx: m.requestCount4xx,
        requestCount5xx: m.requestCount5xx,
      })),
    [runtimeRows],
  );
  const runtimeLatencySeries = useMemo(
    () =>
      runtimeRows.filter((_, idx) => idx % 3 === 0).map((m) => ({
        date: m.date,
        p50: m.requestLatencyP50Ms,
        p95: m.requestLatencyP95Ms,
      })),
    [runtimeRows],
  );
  const runtimeTotals = useMemo(() => {
    const totalRequests = runtimeRows.reduce((sum, m) => sum + m.requestCount2xx + m.requestCount4xx + m.requestCount5xx, 0);
    const totalErrors = runtimeRows.reduce((sum, m) => sum + m.requestCount4xx + m.requestCount5xx, 0);
    const totalTokens = runtimeRows.reduce((sum, m) => sum + m.tokenCount, 0);
    const totalToolCalls = runtimeRows.reduce((sum, m) => sum + m.toolCallingCount, 0);
    return {
      totalRequests,
      errorRatePercent: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0,
      totalTokens,
      totalToolCalls,
    };
  }, [runtimeRows]);

  if (!agent) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Agent not found.</p>
        <Button asChild variant="outline">
          <Link to="/performance">Back to AI Performance</Link>
        </Button>
      </div>
    );
  }

  const failureRate = steps.length > 0 ? steps.filter((s) => s.status === 'failed').length / steps.length : 0;
  const avgConfidence =
    steps.filter((s) => s.confidence !== undefined).reduce((sum, s) => sum + (s.confidence ?? 0), 0) /
      Math.max(1, steps.filter((s) => s.confidence !== undefined).length) || 0;

  const radarData = [
    { metric: 'Accuracy', value: Math.max(0, 1 - failureRate) },
    { metric: 'Confidence', value: avgConfidence },
    { metric: 'Throughput', value: Math.min(1, steps.length / 40) },
    { metric: 'Reliability', value: Math.max(0, 1 - failureRate * 2) },
    { metric: 'Review Pass Rate', value: reviews.length > 0 ? reviews.filter((r) => r.decision === 'accepted').length / reviews.length : 0.5 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{agent.name}</h1>
          <p className="text-sm text-muted-foreground">{agent.description}</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/performance">Back</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>Sourced from agent_config.json</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
          <div>
            <div className="text-xs text-muted-foreground">Model (GCP Vertex AI)</div>
            <div className="font-medium">{agent.model}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Version</div>
            <div className="font-medium">{agent.version}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Owner</div>
            <div className="font-medium">{agent.owner}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Status</div>
            <Badge variant={agent.status === 'canary' ? 'warning' : 'secondary'}>{agent.status}</Badge>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">AGI Level</div>
            <Badge variant="outline">
              {agent.agiLevel.code} ({agent.agiLevel.label})
            </Badge>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Autonomy &amp; Risk</div>
            <Badge variant={agent.autonomyRisk.riskTier === 'low' ? 'secondary' : agent.autonomyRisk.riskTier === 'critical' || agent.autonomyRisk.riskTier === 'maximum' ? 'destructive' : 'warning'}>
              {agent.autonomyRisk.code} · {agent.autonomyRisk.role} · {agent.autonomyRisk.riskTier} risk
            </Badge>
          </div>
          <div className="col-span-2 md:col-span-4">
            <div className="text-xs text-muted-foreground">Maturity Tags</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {agent.maturityTags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {stageDetail && (
        <Card>
          <CardHeader>
            <CardTitle>ePI Stage Detail</CardTitle>
            <CardDescription>{stageDetail.summary}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {stageDetail.fields.map((field) => (
              <div key={field.label} className="rounded-md border p-2">
                <div className="text-xs text-muted-foreground">{field.label}</div>
                <div className="mt-0.5 font-medium">{field.value}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Accuracy &amp; Confidence Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              data={series}
              xKey="date"
              series={[
                { key: 'accuracy', label: 'Accuracy', color: '#2563eb' },
                { key: 'confidence', label: 'Confidence', color: '#059669' },
              ]}
              yDomain={[0.4, 1]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Capability Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <AgentRadarChart data={radarData} series={[{ key: 'value', label: agent.name, color: '#7c3aed' }]} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agent Evaluation Scores</CardTitle>
          <CardDescription>
            Reference-free Task Success, Safety, and Helpfulness scores plus reference-based Exact Match rate.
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

      <Card>
        <CardHeader>
          <CardTitle>Runtime Metrics (GCP Vertex AI Reasoning Engine)</CardTitle>
          <CardDescription>
            Illustrative runtime telemetry — request volume by response class, latency, token consumption, and
            tool-calling activity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <div>
              <div className="text-xs text-muted-foreground">Total Requests (90d)</div>
              <div className="font-semibold">{runtimeTotals.totalRequests.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Error Rate</div>
              <div className="font-semibold">{runtimeTotals.errorRatePercent.toFixed(2)}%</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Token Consumption (90d)</div>
              <div className="font-semibold">{runtimeTotals.totalTokens.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Tool Calls (90d)</div>
              <div className="font-semibold">{runtimeTotals.totalToolCalls.toLocaleString()}</div>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-1 text-xs font-medium text-muted-foreground">Request Count by Response Class</div>
              <TimeSeriesChart
                data={runtimeSeries}
                xKey="date"
                variant="area"
                series={[
                  { key: 'requestCount2xx', label: '2xx', color: '#059669' },
                  { key: 'requestCount4xx', label: '4xx', color: '#d97706' },
                  { key: 'requestCount5xx', label: '5xx', color: '#dc2626' },
                ]}
              />
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-muted-foreground">Request Latency (p50 / p95)</div>
              <TimeSeriesChart
                data={runtimeLatencySeries}
                xKey="date"
                series={[
                  { key: 'p50', label: 'p50 (ms)', color: '#2563eb' },
                  { key: 'p95', label: 'p95 (ms)', color: '#7c3aed' },
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
