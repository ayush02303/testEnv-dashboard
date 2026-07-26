import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { agentConfig } from '@/config';
import { useAgentQualitySummaries } from '@/hooks/useMetrics';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart';
import { fixtureAgentDailyMetrics, fixtureAgentEvaluationMetrics } from '@/mock';

interface AgentRow {
  agentId: string;
  name: string;
  model: string;
  maturityTags: string[];
  status: string;
  totalSteps: number;
  failedSteps: number;
  averageConfidence: number;
  editCount: number;
}

const columns: ColumnDef<AgentRow>[] = [
  { accessorKey: 'name', header: 'Agent', meta: { filterKind: 'text', filterPlaceholder: 'Search name' } as DataTableColumnMeta },
  { accessorKey: 'model', header: 'Model (Vertex AI)', meta: { filterKind: 'text', filterPlaceholder: 'Search model' } as DataTableColumnMeta },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: {
      filterKind: 'select',
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Canary', value: 'canary' },
        { label: 'Inactive', value: 'inactive' },
        { label: 'Deprecated', value: 'deprecated' },
      ],
    } as DataTableColumnMeta,
    cell: ({ getValue }) => <Badge variant={getValue() === 'canary' ? 'warning' : 'secondary'}>{getValue() as string}</Badge>,
  },
  {
    accessorKey: 'maturityTags',
    header: 'Maturity',
    enableColumnFilter: false,
    cell: ({ getValue }) => (
      <div className="flex flex-wrap gap-1">
        {(getValue() as string[]).map((tag) => (
          <Badge key={tag} variant="outline">
            {tag}
          </Badge>
        ))}
      </div>
    ),
  },
  { accessorKey: 'totalSteps', header: 'Executions', enableColumnFilter: false },
  { accessorKey: 'failedSteps', header: 'Failures', enableColumnFilter: false },
  {
    accessorKey: 'averageConfidence',
    header: 'Avg Confidence',
    enableColumnFilter: false,
    cell: ({ getValue }) => `${((getValue() as number) * 100).toFixed(1)}%`,
  },
  { accessorKey: 'editCount', header: 'HITL Edits', enableColumnFilter: false },
];

export function AiPerformancePage() {
  const navigate = useNavigate();
  const summaries = useAgentQualitySummaries();

  const rows: AgentRow[] = useMemo(
    () =>
      agentConfig.agents.map((agent) => {
        const summary = summaries.find((s) => s.agentId === agent.id);
        return {
          agentId: agent.id,
          name: agent.name,
          model: agent.model,
          maturityTags: agent.maturityTags,
          status: agent.status,
          totalSteps: summary?.totalSteps ?? 0,
          failedSteps: summary?.failedSteps ?? 0,
          averageConfidence: summary?.averageConfidence ?? 0,
          editCount: summary?.editCount ?? 0,
        };
      }),
    [summaries],
  );

  const aggregateSeries = useMemo(() => {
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
  }, []);

  const evaluationSeries = useMemo(() => {
    const byDate = new Map<
      string,
      { taskSuccessSum: number; safetySum: number; helpfulnessSum: number; exactMatchSum: number; count: number }
    >();
    for (const m of fixtureAgentEvaluationMetrics) {
      const bucket =
        byDate.get(m.date) ?? { taskSuccessSum: 0, safetySum: 0, helpfulnessSum: 0, exactMatchSum: 0, count: 0 };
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
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">AI Performance</h1>
        <p className="text-sm text-muted-foreground">
          Aggregate accuracy and confidence trends across all agents, and per-agent execution quality.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fleet-wide Accuracy &amp; Confidence</CardTitle>
          <CardDescription>90-day trailing trend across all agents in the pipeline.</CardDescription>
        </CardHeader>
        <CardContent>
          <TimeSeriesChart
            data={aggregateSeries}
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
          <CardTitle>Agent Evaluation Scores</CardTitle>
          <CardDescription>
            Reference-free Task Success, Safety, and Helpfulness scores plus reference-based Exact Match rate —
            modeled on the platform's agent evaluation raters, aggregated fleet-wide.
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
          <CardTitle>Agent Roster</CardTitle>
          <CardDescription>Click a row to open the per-agent detail view.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={rows} onRowClick={(row) => navigate(`/performance/agents/${row.agentId}`)} />
        </CardContent>
      </Card>
    </div>
  );
}
