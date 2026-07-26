import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { useDashboardStore } from '@/store/useDashboardStore';
import { getPipelineById } from '@/config';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const statusVariant: Record<string, 'success' | 'destructive' | 'warning' | 'secondary'> = {
  completed: 'success',
  rejected: 'destructive',
  failed: 'destructive',
  'in-progress': 'warning',
  quarantined: 'secondary',
};

interface InProgressRow {
  runId: string;
  caseId: string;
  currentNodeLabel: string;
  startedAt: string;
  elapsed: string;
}

interface CompletedRow {
  runId: string;
  caseId: string;
  status: string;
  startedAt: string;
  endedAt: string;
  duration: string;
}

function formatDuration(startIso: string, endIso?: string): string {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  const totalSeconds = Math.max(0, Math.round((end - start) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function currentNodeLabel(pipelineId: string, nodeId: string | undefined): string {
  if (!nodeId) return '—';
  const pipeline = getPipelineById(pipelineId);
  return pipeline?.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

const inProgressColumns: ColumnDef<InProgressRow>[] = [
  { accessorKey: 'caseId', header: 'Case', meta: { filterKind: 'text', filterPlaceholder: 'Search case' } as DataTableColumnMeta },
  { accessorKey: 'currentNodeLabel', header: 'Currently At', enableColumnFilter: false },
  { accessorKey: 'startedAt', header: 'Started At', enableColumnFilter: false, cell: ({ getValue }) => new Date(getValue() as string).toLocaleString() },
  { accessorKey: 'elapsed', header: 'Elapsed', enableColumnFilter: false },
];

const completedColumns: ColumnDef<CompletedRow>[] = [
  { accessorKey: 'caseId', header: 'Case', meta: { filterKind: 'text', filterPlaceholder: 'Search case' } as DataTableColumnMeta },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: {
      filterKind: 'select',
      filterOptions: [
        { label: 'Completed', value: 'completed' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Failed', value: 'failed' },
        { label: 'Quarantined', value: 'quarantined' },
      ],
    } as DataTableColumnMeta,
    cell: ({ getValue }) => <Badge variant={statusVariant[getValue() as string]}>{getValue() as string}</Badge>,
  },
  { accessorKey: 'startedAt', header: 'Started At', enableColumnFilter: false, cell: ({ getValue }) => new Date(getValue() as string).toLocaleString() },
  { accessorKey: 'endedAt', header: 'Ended At', enableColumnFilter: false, cell: ({ getValue }) => new Date(getValue() as string).toLocaleString() },
  { accessorKey: 'duration', header: 'Duration', enableColumnFilter: false },
];

export function LiveTrackingPage() {
  const navigate = useNavigate();
  const runs = useDashboardStore((s) => s.runs);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const dateFilteredRuns = useMemo(() => {
    const fromTime = fromDate ? new Date(fromDate).getTime() : undefined;
    const toTime = toDate ? new Date(toDate).getTime() + 24 * 60 * 60 * 1000 - 1 : undefined;
    return runs.filter((run) => {
      const startedTime = new Date(run.startedAt).getTime();
      if (fromTime !== undefined && startedTime < fromTime) return false;
      if (toTime !== undefined && startedTime > toTime) return false;
      return true;
    });
  }, [runs, fromDate, toDate]);

  const inProgressRows: InProgressRow[] = useMemo(
    () =>
      dateFilteredRuns
        .filter((run) => run.isLive)
        .map((run) => ({
          runId: run.id,
          caseId: run.caseId,
          currentNodeLabel: currentNodeLabel(run.pipelineId, run.pathTaken[run.pathTaken.length - 1]),
          startedAt: run.startedAt,
          elapsed: formatDuration(run.startedAt),
        })),
    [dateFilteredRuns],
  );

  const completedRows: CompletedRow[] = useMemo(
    () =>
      dateFilteredRuns
        .filter((run) => !run.isLive)
        .map((run) => ({
          runId: run.id,
          caseId: run.caseId,
          status: run.status,
          startedAt: run.startedAt,
          endedAt: run.endedAt ?? run.startedAt,
          duration: formatDuration(run.startedAt, run.endedAt),
        })),
    [dateFilteredRuns],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Live Tracking</h1>
        <p className="text-sm text-muted-foreground">
          Every document triggered through the pipeline — in progress or completed — filterable by the date it
          started.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-4">
          <div className="space-y-1">
            <Label htmlFor="live-tracking-from">From</Label>
            <Input id="live-tracking-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="live-tracking-to">To</Label>
            <Input id="live-tracking-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
          </div>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Clear dates
            </button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>In Progress</CardTitle>
          <CardDescription>Documents currently in flight through the pipeline. Click a row for its live tracker.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={inProgressColumns}
            data={inProgressRows}
            emptyMessage="No documents currently in progress."
            onRowClick={(row) => navigate(`/pipeline/${row.runId}`)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Completed</CardTitle>
          <CardDescription>
            Documents that finished processing — completed, rejected, failed, or quarantined. Click a row for its
            full run detail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={completedColumns}
            data={completedRows}
            emptyMessage="No completed documents in this date range."
            onRowClick={(row) => navigate(`/pipeline/${row.runId}`)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
