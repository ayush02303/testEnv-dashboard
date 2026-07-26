import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { operationConfig, kpiGlossaryConfig, kpiLayersConfig, externalSystemsConfig, sourceDocumentTypesConfig } from '@/config';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PipelineTopologyGraph } from '@/components/tree/PipelineTopologyGraph';
import { fixtureExternalSystemHealth } from '@/mock';
import { useCaseCounts, useHitlAggregate } from '@/hooks/useMetrics';

const statusVariant: Record<string, 'success' | 'warning' | 'destructive'> = {
  healthy: 'success',
  degraded: 'warning',
  down: 'destructive',
};

export function PipelineTopologyPage() {
  const pipeline = operationConfig.pipelines[0];
  const caseCounts = useCaseCounts();
  const hitl = useHitlAggregate();

  const kpisByLayer = useMemo(() => {
    const map = new Map<string, typeof kpiGlossaryConfig.kpis>();
    for (const layer of kpiLayersConfig.layers) map.set(layer.id, []);
    for (const kpi of kpiGlossaryConfig.kpis) {
      map.get(kpi.layer)?.push(kpi);
    }
    return map;
  }, []);

  const latestSystemHealth = useMemo(() => {
    return externalSystemsConfig.systems.map((system) => {
      const rows = fixtureExternalSystemHealth
        .filter((h) => h.systemId === system.id)
        .sort((a, b) => a.date.localeCompare(b.date));
      return { system, latest: rows[rows.length - 1] };
    });
  }, []);

  if (!pipeline) {
    return <p className="text-sm text-muted-foreground">No pipeline configured.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{pipeline.name}</h1>
        <p className="text-sm text-muted-foreground">{pipeline.description}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {sourceDocumentTypesConfig.documentTypes.map((docType) => (
            <Badge key={docType.id} variant="outline">
              {docType.label}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Total Documents</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{caseCounts.total}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Completed</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{caseCounts.completed}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Quarantined</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{caseCounts.quarantined}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Sent to Disposition</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{hitl.disposition}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Topology</CardTitle>
          <CardDescription>
            Click an agent node for its performance detail, a HITL node for its review queue, or the Quarantine
            node for quarantined documents.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PipelineTopologyGraph pipeline={pipeline} height={480} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline Sections</CardTitle>
          <CardDescription>The six sections that make up the ePI Conversion Pipeline.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {pipeline.sections.map((section) => (
            <div key={section.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{section.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{section.description}</p>
              {section.nodeIds.length === 0 && (
                <Link to="/governance" className="mt-2 inline-block text-xs font-medium text-primary hover:underline">
                  View governance evidence →
                </Link>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>5-Layer KPI Framework</CardTitle>
          <CardDescription>Every KPI tracked across the pipeline, grouped by monitoring layer.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {kpiLayersConfig.layers.map((layer) => {
            const kpis = kpisByLayer.get(layer.id) ?? [];
            return (
              <div key={layer.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{layer.label}</div>
                  <Badge variant="secondary">{kpis.length} KPIs</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{layer.description}</p>
                <div className="mt-2 space-y-1">
                  {kpis.map((kpi) => (
                    <div key={kpi.id} className="rounded bg-muted/50 p-1.5 text-xs">
                      <span className="font-medium">{kpi.name}</span> — {kpi.definition}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>External System Stability</CardTitle>
          <CardDescription>
            The Coder Agent depends on these external ontology services for clinical/regulatory coding.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {latestSystemHealth.map(({ system, latest }) => (
            <div key={system.id} className="rounded-md border p-3 text-sm">
              <div className="flex items-center justify-between">
                <div className="font-medium">{system.name}</div>
                {latest && <Badge variant={statusVariant[latest.status]}>{latest.status}</Badge>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{system.purpose}</p>
              {latest && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div>Uptime: {latest.uptimePercent}%</div>
                  <div>p95 Latency: {latest.latencyP95Ms} ms</div>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
