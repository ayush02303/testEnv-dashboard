import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { securityDfdElementsConfig, securityThreatsConfig, getDfdElementById } from '@/config';
import { ThreatDfdGraph } from '@/components/tree/ThreatDfdGraph';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { ThreatRating } from '@/types/config';

interface ThreatRow {
  id: string;
  title: string;
  rating: ThreatRating;
  affectedElements: string;
  affectedElementIds: string[];
  description: string;
}

const ratingVariant: Record<ThreatRating, 'destructive' | 'warning' | 'secondary'> = {
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

const legendItems: { label: string; swatch: string; shape: string }[] = [
  { label: 'Process (AI agent / control)', swatch: '#dbeafe', shape: 'rounded rectangle, solid blue border' },
  { label: 'External Entity', swatch: '#e2e8f0', shape: 'pill shape, dashed slate border' },
  { label: 'Data Store', swatch: '#f1f5f9', shape: 'square-cornered, solid gray border' },
];

export function AiThreatsPage() {
  const [expandedThreatId, setExpandedThreatId] = useState<string | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | undefined>(undefined);

  const rows: ThreatRow[] = useMemo(
    () =>
      securityThreatsConfig.threats.map((threat) => ({
        id: threat.id,
        title: threat.title,
        rating: threat.rating,
        affectedElements: threat.affectedElementIds
          .map((id) => getDfdElementById(id)?.name ?? id)
          .join(', '),
        affectedElementIds: threat.affectedElementIds,
        description: threat.description,
      })),
    [],
  );

  const columns: ColumnDef<ThreatRow>[] = useMemo(
    () => [
      { accessorKey: 'id', header: 'Threat ID', meta: { filterKind: 'text', filterPlaceholder: 'Search ID' } as DataTableColumnMeta },
      { accessorKey: 'title', header: 'Title', meta: { filterKind: 'text', filterPlaceholder: 'Search title' } as DataTableColumnMeta },
      { accessorKey: 'affectedElements', header: 'Affected Elements', enableColumnFilter: false },
      {
        accessorKey: 'rating',
        header: 'Rating',
        meta: {
          filterKind: 'select',
          filterOptions: [
            { label: 'High', value: 'high' },
            { label: 'Medium', value: 'medium' },
            { label: 'Low', value: 'low' },
          ],
        } as DataTableColumnMeta,
        cell: ({ getValue }) => <Badge variant={ratingVariant[getValue() as ThreatRating]}>{getValue() as string}</Badge>,
      },
    ],
    [],
  );

  const severityChartData = useMemo(
    () => [
      {
        rating: 'Threat Rating',
        High: securityThreatsConfig.summary.find((s) => s.rating === 'high')?.count ?? 0,
        Medium: securityThreatsConfig.summary.find((s) => s.rating === 'medium')?.count ?? 0,
        Low: securityThreatsConfig.summary.find((s) => s.rating === 'low')?.count ?? 0,
      },
    ],
    [],
  );

  const expandedThreat = rows.find((r) => r.id === expandedThreatId);

  function handleElementClick(elementId: string) {
    setSelectedElementId(elementId);
    const matches = securityThreatsConfig.threats.filter((t) => t.affectedElementIds.includes(elementId));
    setExpandedThreatId(matches[0]?.id ?? null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">AI Threats</h1>
        <p className="text-sm text-muted-foreground">
          A STRIDE-based cybersecurity assessment of the ePI Conversion Pipeline architecture — its AI agents,
          deterministic processing components, human review gates, data stores, external integrations, and the
          trust boundaries between them. Source code, infrastructure hardening, and enterprise IAM beyond
          documented interfaces are out of scope; this reflects the architecture as documented, not a
          penetration test or implementation verification.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Total Threats Identified</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{securityThreatsConfig.totalCount}</CardContent>
        </Card>
        {securityThreatsConfig.summary.map((s) => (
          <Card key={s.rating}>
            <CardHeader className="pb-1">
              <CardDescription className="capitalize">{s.rating} Rating</CardDescription>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{s.count}</CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Architecture & Threat Overlay</CardTitle>
          <CardDescription>
            The full data-flow diagram — 13 processes, 6 external entities, 9 data stores, 46 data flows. Nodes
            with a red badge and thick red border have one or more documented High threats; click one to jump to
            its entry in the register below. Dashed red edges cross a trust boundary between company
            infrastructure and the GCP pipeline.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-3 text-xs">
            {legendItems.map((item) => (
              <div key={item.label} className="flex items-center gap-2 rounded-md border px-2 py-1">
                <span className="inline-block h-3 w-3 rounded-sm border" style={{ background: item.swatch }} />
                <span className="font-medium">{item.label}</span>
                <span className="text-muted-foreground">— {item.shape}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 rounded-md border px-2 py-1">
              <span className="inline-block h-3 w-3 rounded-full bg-destructive" />
              <span className="font-medium">Threat count badge</span>
            </div>
            <div className="flex items-center gap-2 rounded-md border px-2 py-1">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-destructive" />
              <span className="font-medium">Trust boundary crossing</span>
            </div>
          </div>
          <ThreatDfdGraph
            elements={securityDfdElementsConfig.elements}
            height={640}
            onElementClick={handleElementClick}
            selectedElementId={selectedElementId}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Threat Rating Breakdown</CardTitle>
          <CardDescription>{securityThreatsConfig.methodology}</CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryBarChart
            data={severityChartData}
            xKey="rating"
            layout="vertical"
            series={[
              { key: 'High', label: 'High', color: '#dc2626' },
              { key: 'Medium', label: 'Medium', color: '#d97706' },
              { key: 'Low', label: 'Low', color: '#64748b' },
            ]}
            height={140}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Highest-Risk Threats (Register)</CardTitle>
          <CardDescription>
            The 9 High-rated threats, each fully detailed in the source assessment. Click a row to expand its full
            description.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={rows}
            onRowClick={(row) => setExpandedThreatId((current) => (current === row.id ? null : row.id))}
          />
        </CardContent>
      </Card>

      {expandedThreat && (
        <Card>
          <CardHeader>
            <CardTitle>
              {expandedThreat.id} — {expandedThreat.title}
            </CardTitle>
            <CardDescription>Affects: {expandedThreat.affectedElements}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{expandedThreat.description}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4 text-xs text-muted-foreground">
          The 26 Medium-rated and 2 Low-rated threats identified in the source assessment are counted above but not
          itemized in this register — the source document details only the 9 High-rated threats individually. The
          full threat-by-threat detail for Medium and Low findings lives in the companion threat register
          maintained by the security team.
        </CardContent>
      </Card>
    </div>
  );
}
