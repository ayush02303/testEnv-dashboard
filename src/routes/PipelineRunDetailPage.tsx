import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDashboardStore } from '@/store/useDashboardStore';
import { getAgentById, getPipelineById } from '@/config';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PipelineTopologyGraph } from '@/components/tree/PipelineTopologyGraph';
import { StepInspectorDialog } from '@/components/domain/StepInspectorDialog';

const statusVariant: Record<string, 'success' | 'destructive' | 'warning' | 'secondary'> = {
  completed: 'success',
  rejected: 'destructive',
  failed: 'destructive',
  'in-progress': 'warning',
  quarantined: 'secondary',
};

export function PipelineRunDetailPage() {
  const { runId } = useParams<{ runId: string }>();
  const runs = useDashboardStore((s) => s.runs);
  const cases = useDashboardStore((s) => s.cases);

  const run = useMemo(() => runs.find((r) => r.id === runId), [runs, runId]);
  const documentCase = useMemo(() => cases.find((c) => c.id === run?.caseId), [cases, run]);
  const pipeline = run ? getPipelineById(run.pipelineId) : undefined;
  const reviewIdByNodeId = useMemo(() => {
    if (!documentCase) return {};
    const map: Record<string, string> = {};
    for (const review of documentCase.reviews) map[review.nodeId] = review.id;
    return map;
  }, [documentCase]);

  if (!run || !documentCase || !pipeline) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Run not found.</p>
        <Button asChild variant="outline">
          <Link to="/">Back to Overview</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Run {run.id}</h1>
          <p className="text-sm text-muted-foreground">
            Case {documentCase.id} · {documentCase.gsUri}
          </p>
        </div>
        <Badge variant={statusVariant[run.status]}>{run.status}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Live Tracker</CardTitle>
          <CardDescription>
            Current position highlighted in blue; if quarantined, the origin node is bolded in red. Click a HITL
            node to open its Reviewer view, or an agent node for its performance detail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PipelineTopologyGraph
            pipeline={pipeline}
            currentNodeId={documentCase.currentNodeId}
            quarantinedAtNodeId={documentCase.quarantinedAtNodeId}
            reviewIdByNodeId={reviewIdByNodeId}
            height={380}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Execution Steps</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {documentCase.steps.map((step, idx) => {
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
                    <span>{step.latencyMs ? `${step.latencyMs} ms` : ''}</span>
                    <Badge variant={step.status === 'failed' ? 'destructive' : 'secondary'}>{step.status}</Badge>
                    <StepInspectorDialog step={step} previousStep={documentCase.steps[idx - 1]} documentCase={documentCase} />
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
          {documentCase.steps.length === 0 && <p className="text-sm text-muted-foreground">No steps executed yet.</p>}
        </CardContent>
      </Card>

      {documentCase.violations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Intake Violations</CardTitle>
            <CardDescription>Reasons the document failed the fit-for-purpose gate at ingestion.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {documentCase.violations.map((violation, idx) => (
              <div key={`${violation.code}-${idx}`} className="rounded-md border p-2 text-sm">
                <div className="font-mono text-xs text-muted-foreground">{violation.code}</div>
                <p>{violation.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {documentCase.reviews.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>HITL Reviews</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {documentCase.reviews.map((review) => (
              <Link
                key={review.id}
                to={`/hitl/${review.id}`}
                className="flex items-center justify-between rounded-md border p-2 text-sm hover:bg-accent/50"
              >
                <div>
                  <div className="font-medium">{review.gateId}</div>
                  <div className="text-xs text-muted-foreground">Severity: {review.severity}</div>
                </div>
                <Badge
                  variant={
                    review.decision === 'accepted' ? 'success' : review.decision === 'rejected' ? 'destructive' : review.decision === 'disposition' ? 'warning' : 'outline'
                  }
                >
                  {review.decision ?? 'pending'}
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
