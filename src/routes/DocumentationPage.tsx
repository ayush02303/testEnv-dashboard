import { useMemo } from 'react';
import { Printer } from 'lucide-react';
import {
  operationConfig,
  kpiGlossaryConfig,
  kpiLayersConfig,
  externalSystemsConfig,
  sourceDocumentTypesConfig,
  smeLegendConfig,
  epiStageDetailsConfig,
  agentRolesConfig,
  agentConfig,
  documentationGuideConfig,
} from '@/config';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function DocumentationPage() {
  const pipeline = operationConfig.pipelines[0];

  const kpisByLayer = useMemo(() => {
    const map = new Map<string, typeof kpiGlossaryConfig.kpis>();
    for (const layer of kpiLayersConfig.layers) map.set(layer.id, []);
    for (const kpi of kpiGlossaryConfig.kpis) map.get(kpi.layer)?.push(kpi);
    return map;
  }, []);

  const hitlNodes = useMemo(() => pipeline?.nodes.filter((n) => n.type === 'hitl') ?? [], [pipeline]);
  const quarantineNode = useMemo(() => pipeline?.nodes.find((n) => n.type === 'terminal' && n.outcome === 'quarantined'), [pipeline]);
  const quarantineEdges = useMemo(
    () => (quarantineNode ? pipeline?.edges.filter((e) => e.to === quarantineNode.id) ?? [] : []),
    [pipeline, quarantineNode],
  );

  if (!pipeline) {
    return <p className="text-sm text-muted-foreground">No pipeline configured.</p>;
  }

  return (
    <div className="print-area space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Documentation</h1>
          <p className="text-sm text-muted-foreground">
            A single reference for how the {pipeline.name} works — sourced from the same configuration that drives
            the rest of this dashboard.
          </p>
        </div>
        <Button variant="outline" className="no-print" onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      {documentationGuideConfig.guide.map((section) => (
        <Card key={section.id}>
          <CardHeader>
            <CardTitle>{section.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm text-muted-foreground">
                {p}
              </p>
            ))}
            {section.subsections?.map((sub) => (
              <div key={sub.id} className="space-y-1 border-t pt-3">
                <div className="text-sm font-medium">{sub.title}</div>
                {sub.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-sm text-muted-foreground">
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>Pipeline Overview</CardTitle>
          <CardDescription>{pipeline.description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {pipeline.sections.map((section) => (
            <div key={section.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{section.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{section.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>HITL Gate Decisions</CardTitle>
          <CardDescription>Where each gate's accept, reject, and disposition outcomes route to.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {hitlNodes.map((node) => {
            const outgoing = pipeline.edges.filter((e) => e.from === node.id);
            return (
              <div key={node.id} className="rounded-md border p-3 text-sm">
                <div className="font-medium">{node.label}</div>
                <div className="mt-2 space-y-1">
                  {outgoing.map((edge, idx) => {
                    const targetNode = pipeline.nodes.find((n) => n.id === edge.to);
                    return (
                      <div key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant={edge.condition === 'rejected' ? 'destructive' : edge.condition === 'disposition' ? 'warning' : 'success'}>
                          {edge.condition ?? 'default'}
                        </Badge>
                        <span>→ {targetNode?.label ?? edge.to}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {quarantineNode && (
        <Card>
          <CardHeader>
            <CardTitle>Quarantine Policy</CardTitle>
            <CardDescription>When a document is routed to the quarantine path, and why.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              {quarantineEdges.map((edge, idx) => {
                const sourceNode = pipeline.nodes.find((n) => n.id === edge.from);
                return (
                  <div key={idx} className="flex items-center gap-2 text-sm">
                    <Badge variant="destructive">{edge.condition ?? 'fit-for-purpose failure'}</Badge>
                    <span>at {sourceNode?.label ?? edge.from}</span>
                  </div>
                );
              })}
            </div>
            {epiStageDetailsConfig.stages
              .filter((s) => s.agentId === 'agt-ingestion' || s.agentId === 'agt-disposition')
              .map((stage) => (
                <div key={stage.agentId} className="rounded-md border p-3 text-sm">
                  <p className="text-muted-foreground">{stage.summary}</p>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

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
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Source Document Types</CardTitle>
          <CardDescription>Formats the Ingestion Agent accepts from GCS.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sourceDocumentTypesConfig.documentTypes.map((docType) => (
            <div key={docType.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{docType.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{docType.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>External Systems</CardTitle>
          <CardDescription>Ontology services the Coder Agent depends on.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {externalSystemsConfig.systems.map((system) => (
            <div key={system.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{system.name}</div>
              <p className="mt-1 text-xs text-muted-foreground">{system.purpose}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline Roles</CardTitle>
          <CardDescription>How the 8 agents and 2 HITL gates group into functional roles.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {agentRolesConfig.roles.map((role) => (
            <div key={role.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{role.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {role.agentIds.map((id) => (
                  <Badge key={id} variant="outline">
                    {agentConfig.agents.find((a) => a.id === id)?.name ?? id}
                  </Badge>
                ))}
                {role.gateIds.map((id) => (
                  <Badge key={id} variant="secondary">
                    {id}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Agent Maturity Framework</CardTitle>
          <CardDescription>
            Agents are tagged along three independent dimensions: a capability-maturity spectrum (emerging →
            virtuoso), a Current AGI Level, and an Autonomy &amp; Risk tier, per{' '}
            <a
              href="https://arxiv.org/pdf/2311.02462"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary hover:underline"
            >
              arXiv:2311.02462
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {agentConfig.agents.map((agent) => (
            <div key={agent.id} className="flex items-center justify-between rounded-md border p-2 text-sm">
              <span className="font-medium">{agent.name}</span>
              <span className="flex gap-2 text-xs text-muted-foreground">
                <Badge variant="outline">{agent.agiLevel.code}</Badge>
                <Badge variant="outline">
                  {agent.autonomyRisk.code} · {agent.autonomyRisk.riskTier} risk
                </Badge>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SME Roles</CardTitle>
          <CardDescription>Who this dashboard serves, and what each role is configured to see.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {smeLegendConfig.legends.map((legend) => (
            <div key={legend.id} className="rounded-md border p-3 text-sm">
              <div className="font-medium">{legend.label}</div>
              <p className="mt-1 text-xs text-muted-foreground">{legend.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
