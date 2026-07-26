import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useDashboardStore } from '@/store/useDashboardStore';
import { getAgentById } from '@/config';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StepInspectorDialog } from '@/components/domain/StepInspectorDialog';

interface QuarantineRow {
  caseId: string;
  documentPath: string;
  documentName: string;
  originNodeId: string;
  violationCount: number;
  violationSummary: string;
  quarantinedAt: string;
}

export function QuarantinePage() {
  const navigate = useNavigate();
  const cases = useDashboardStore((s) => s.cases);
  const runs = useDashboardStore((s) => s.runs);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);

  const columns: ColumnDef<QuarantineRow>[] = useMemo(
    () => [
      {
        id: 'expand',
        header: '',
        enableColumnFilter: false,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpandedCaseId((current) => (current === row.original.caseId ? null : row.original.caseId));
            }}
            className="rounded p-1 hover:bg-accent"
            aria-label="Toggle steps"
          >
            {expandedCaseId === row.original.caseId ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        ),
      },
      { accessorKey: 'caseId', header: 'Case', meta: { filterKind: 'text', filterPlaceholder: 'Search case' } as DataTableColumnMeta },
      { accessorKey: 'documentPath', header: 'Document Path', meta: { filterKind: 'text', filterPlaceholder: 'Search path' } as DataTableColumnMeta },
      { accessorKey: 'documentName', header: 'Document Name', enableColumnFilter: false },
      { accessorKey: 'originNodeId', header: 'Origin Node', enableColumnFilter: false },
      {
        accessorKey: 'violationCount',
        header: 'Violations',
        enableColumnFilter: false,
        cell: ({ getValue }) => <Badge variant="destructive">{getValue() as number}</Badge>,
      },
      { accessorKey: 'violationSummary', header: 'Violation Summary', enableColumnFilter: false },
      { accessorKey: 'quarantinedAt', header: 'Quarantined At', enableColumnFilter: false, cell: ({ getValue }) => new Date(getValue() as string).toLocaleString() },
    ],
    [expandedCaseId],
  );

  const rows: QuarantineRow[] = useMemo(
    () =>
      cases
        .filter((c) => c.status === 'quarantined')
        .map((c) => ({
          caseId: c.id,
          documentPath: c.gsUri.split('/').slice(0, -1).join('/'),
          documentName: c.gsUri.split('/').pop() ?? c.gsUri,
          originNodeId: c.quarantinedAtNodeId ?? '—',
          violationCount: c.violations.length,
          violationSummary: c.violations.map((v) => v.code).join(', ') || 'No violations recorded',
          quarantinedAt: c.completedAt ?? c.createdAt,
        })),
    [cases],
  );

  const expandedCase = useMemo(() => cases.find((c) => c.id === expandedCaseId), [cases, expandedCaseId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Quarantine</h1>
        <p className="text-sm text-muted-foreground">
          Documents the pipeline could not resolve automatically — failed the Ingestion fit-for-purpose gate, or
          rejected at HITL Gate 1 — awaiting human-in-the-loop review.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Quarantined Documents</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{rows.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Total Violations Logged</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{rows.reduce((sum, r) => sum + r.violationCount, 0)}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quarantined Documents</CardTitle>
          <CardDescription>
            Expand a row (chevron) to see its execution steps and agent output inline, or click the row to open
            the full run detail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={rows}
            emptyMessage="No documents are currently quarantined."
            onRowClick={(row) => {
              const run = runs.find((r) => r.caseId === row.caseId);
              if (run) navigate(`/pipeline/${run.id}`);
            }}
          />
        </CardContent>
      </Card>

      {expandedCase && (
        <Card>
          <CardHeader>
            <CardTitle>Steps for {expandedCase.id}</CardTitle>
            <CardDescription>Every agent execution step, with its output, before this case was quarantined.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {expandedCase.steps.map((step, idx) => {
              const stepAgent = getAgentById(step.agentId);
              return (
                <div key={step.id} className="rounded-md border p-2 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{stepAgent?.name ?? step.agentId}</div>
                      <div className="text-xs text-muted-foreground">{step.outputSummary}</div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{step.confidence !== undefined ? `${(step.confidence * 100).toFixed(1)}%` : '—'}</span>
                      <Badge variant={step.status === 'failed' ? 'destructive' : 'secondary'}>{step.status}</Badge>
                      <StepInspectorDialog step={step} previousStep={expandedCase.steps[idx - 1]} documentCase={expandedCase} />
                    </div>
                  </div>
                  {step.outputFields.length > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-2 sm:grid-cols-4">
                      {step.outputFields.map((field) => (
                        <div key={field.label} className="text-xs">
                          <div className="text-muted-foreground">{field.label}</div>
                          <div className="font-medium">{field.value}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {expandedCase.steps.length === 0 && <p className="text-sm text-muted-foreground">No steps executed yet.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
