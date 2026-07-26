import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumnMeta } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/badge';
import { kpiGlossaryConfig, medicalDocumentAreasConfig, ontologySourcesConfig } from '@/config';
import { useDashboardStore } from '@/store/useDashboardStore';
import type { KpiDefinition } from '@/types/config';

const columns: ColumnDef<KpiDefinition>[] = [
  { accessorKey: 'name', header: 'KPI', meta: { filterKind: 'text', filterPlaceholder: 'Search KPI' } as DataTableColumnMeta },
  {
    accessorKey: 'scope',
    header: 'Scope',
    meta: {
      filterKind: 'select',
      filterOptions: ['emit', 'ingest', 'store', 'compute', 'model', 'serve'].map((s) => ({ label: s, value: s })),
    } as DataTableColumnMeta,
    cell: ({ getValue }) => <Badge variant="outline">{getValue() as string}</Badge>,
  },
  { accessorKey: 'definition', header: 'Definition', meta: { filterKind: 'text', filterPlaceholder: 'Search definition' } as DataTableColumnMeta },
  { accessorKey: 'unit', header: 'Unit', enableColumnFilter: false },
  { accessorKey: 'owner', header: 'Owner', meta: { filterKind: 'text', filterPlaceholder: 'Search owner' } as DataTableColumnMeta },
];

export function GovernancePage() {
  const cases = useDashboardStore((s) => s.cases);

  const areaCoverage = useMemo(() => {
    return medicalDocumentAreasConfig.areas.map((area) => {
      const areaCases = cases.filter((c) => c.documentArea === area.id);
      const sources = ontologySourcesConfig.sources.filter((s) => s.appliesToAreas.includes(area.id));
      return { area, caseCount: areaCases.length, sources };
    });
  }, [cases]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Governance &amp; Evidence</h1>
        <p className="text-sm text-muted-foreground">
          Governed KPI glossary (Model Scope semantic layer) and ontology/terminology source coverage by document
          area.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>KPI Glossary</CardTitle>
          <CardDescription>
            One governed definition per KPI, sourced from kpi_glossary.config.json, so a metric name means the same
            thing everywhere in the dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={kpiGlossaryConfig.kpis} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ontology &amp; Terminology Coverage</CardTitle>
          <CardDescription>
            Documents are classified into medical document areas; each area has associated ontology/terminology
            normalization sources applied during processing.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {areaCoverage.map(({ area, caseCount, sources }) => (
            <div key={area.id} className="rounded-md border p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">{area.label}</div>
                <Badge variant="secondary">{caseCount} docs</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{area.description}</p>
              <div className="mt-2 space-y-1">
                {sources.map((source) => (
                  <div key={source.id} className="rounded bg-muted/50 p-1.5 text-xs">
                    <span className="font-medium">{source.name}</span> — {source.description}
                  </div>
                ))}
                {sources.length === 0 && (
                  <div className="text-xs text-muted-foreground">No ontology sources configured for this area.</div>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
