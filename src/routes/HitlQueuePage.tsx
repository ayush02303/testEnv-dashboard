import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { useDashboardStore } from '@/store/useDashboardStore';
import { getAgentById } from '@/config';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useHitlAggregate } from '@/hooks/useMetrics';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';

interface HitlRow {
  reviewId: string;
  caseId: string;
  gateId: string;
  agentName: string;
  severity: string;
  decision: string;
  feedbackCount: number;
  requestedAt: string;
}

const severityVariant: Record<string, 'destructive' | 'warning' | 'secondary'> = {
  critical: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

const columns: ColumnDef<HitlRow>[] = [
  { accessorKey: 'caseId', header: 'Case', meta: { filterKind: 'text', filterPlaceholder: 'Search case' } as DataTableColumnMeta },
  { accessorKey: 'gateId', header: 'Gate', meta: { filterKind: 'text', filterPlaceholder: 'Search gate' } as DataTableColumnMeta },
  { accessorKey: 'agentName', header: 'Upstream Agent', meta: { filterKind: 'text', filterPlaceholder: 'Search agent' } as DataTableColumnMeta },
  {
    accessorKey: 'severity',
    header: 'Severity',
    meta: {
      filterKind: 'select',
      filterOptions: [
        { label: 'Critical', value: 'critical' },
        { label: 'Medium', value: 'medium' },
        { label: 'Low', value: 'low' },
      ],
    } as DataTableColumnMeta,
    cell: ({ getValue }) => <Badge variant={severityVariant[getValue() as string]}>{getValue() as string}</Badge>,
  },
  {
    accessorKey: 'decision',
    header: 'Decision',
    meta: {
      filterKind: 'select',
      filterOptions: [
        { label: 'Accepted', value: 'accepted' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Disposition', value: 'disposition' },
        { label: 'Pending', value: 'pending' },
      ],
    } as DataTableColumnMeta,
    cell: ({ getValue }) => {
      const value = getValue() as string;
      return (
        <Badge variant={value === 'accepted' ? 'success' : value === 'rejected' ? 'destructive' : value === 'disposition' ? 'warning' : 'outline'}>
          {value}
        </Badge>
      );
    },
  },
  { accessorKey: 'feedbackCount', header: 'Feedback', enableColumnFilter: false },
  { accessorKey: 'requestedAt', header: 'Requested At', enableColumnFilter: false, cell: ({ getValue }) => new Date(getValue() as string).toLocaleString() },
];

export function HitlQueuePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const gateFilter = searchParams.get('gate');
  const cases = useDashboardStore((s) => s.cases);
  const aggregate = useHitlAggregate();

  const allRows: HitlRow[] = useMemo(
    () =>
      cases.flatMap((c) =>
        c.reviews.map((r) => ({
          reviewId: r.id,
          caseId: c.id,
          gateId: r.gateId,
          agentName: getAgentById(r.agentId)?.name ?? r.agentId,
          severity: r.severity,
          decision: r.decision ?? 'pending',
          feedbackCount: r.feedback.length,
          requestedAt: r.requestedAt,
        })),
      ),
    [cases],
  );

  const rows = useMemo(() => (gateFilter ? allRows.filter((r) => r.gateId === gateFilter) : allRows), [allRows, gateFilter]);

  const gateChartData = useMemo(
    () =>
      Object.entries(aggregate.byGate).map(([gateId, bucket]) => ({
        gate: gateId,
        accepted: bucket.accepted,
        rejected: bucket.rejected,
        disposition: bucket.disposition,
        feedback: bucket.feedback,
      })),
    [aggregate],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Human-in-the-Loop</h1>
          <p className="text-sm text-muted-foreground">
            Review queue, acceptance/rejection/disposition outcomes, and feedback volume across all HITL gates.
          </p>
        </div>
        {gateFilter && (
          <Badge variant="outline" className="cursor-pointer" onClick={() => setSearchParams({})}>
            Gate: {gateFilter} ✕
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Accepted</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{aggregate.accepted}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Rejected</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{aggregate.rejected}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Disposition</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{aggregate.disposition}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Pending Review</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{aggregate.pending}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Feedback Entries</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{aggregate.feedbackCount}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Outcomes by Gate</CardTitle>
          <CardDescription>Identify which pipeline gate has the highest rejection, disposition, or feedback volume.</CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryBarChart
            data={gateChartData}
            xKey="gate"
            series={[
              { key: 'accepted', label: 'Accepted', color: '#059669' },
              { key: 'rejected', label: 'Rejected', color: '#dc2626' },
              { key: 'disposition', label: 'Disposition', color: '#d97706' },
              { key: 'feedback', label: 'Feedback', color: '#7c3aed' },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Review Queue</CardTitle>
          <CardDescription>Click a row to open the HITL Reviewer view.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={rows} onRowClick={(row) => navigate(`/hitl/${row.reviewId}`)} />
        </CardContent>
      </Card>
    </div>
  );
}
