import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDashboardStore } from '@/store/useDashboardStore';
import { pipelineSimulationEngine } from '@/simulation/engine';
import { getAgentById, getPipelineById, ontologySourcesConfig } from '@/config';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { StepInspectorDialog } from '@/components/domain/StepInspectorDialog';

const severityVariant: Record<string, 'destructive' | 'warning' | 'secondary'> = {
  critical: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

const stepStatusVariant: Record<string, 'destructive' | 'secondary' | 'warning'> = {
  complete: 'secondary',
  failed: 'destructive',
  processing: 'warning',
  pending: 'warning',
};

export function HitlReviewerPage() {
  const { reviewId } = useParams<{ reviewId: string }>();
  const navigate = useNavigate();
  const cases = useDashboardStore((s) => s.cases);
  const [reviewerName, setReviewerName] = useState('reviewer.current-user');
  const [feedbackCategory, setFeedbackCategory] = useState('terminology-mapping');
  const [feedbackComment, setFeedbackComment] = useState('');

  const context = useMemo(() => {
    for (const documentCase of cases) {
      const review = documentCase.reviews.find((r) => r.id === reviewId);
      if (review) return { documentCase, review };
    }
    return null;
  }, [cases, reviewId]);

  if (!context) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Review not found.</p>
        <Button asChild variant="outline">
          <Link to="/hitl">Back to HITL Queue</Link>
        </Button>
      </div>
    );
  }

  const { documentCase, review } = context;
  const agent = getAgentById(review.agentId);
  const pipeline = getPipelineById(documentCase.pipelineId);
  const relatedStep = documentCase.steps.find((s) => s.nodeId === review.nodeId) ?? documentCase.steps[documentCase.steps.length - 1];
  const availableDecisions = pipeline?.edges.filter((e) => e.from === review.nodeId && e.condition).map((e) => e.condition!) ?? [
    'accepted',
    'rejected',
  ];
  const ontologySourceNames = documentCase.ontologySourceIds
    .map((id) => ontologySourcesConfig.sources.find((s) => s.id === id)?.name ?? id);

  function handleDecision(decision: 'accepted' | 'rejected' | 'disposition') {
    const feedback = feedbackComment.trim()
      ? [{ category: feedbackCategory, comment: feedbackComment.trim() }]
      : undefined;
    pipelineSimulationEngine.resolveHitlGate(review.id, decision, reviewerName || 'reviewer.current-user');
    if (!feedback) {
      navigate('/hitl');
      return;
    }
    useDashboardStore.getState().resolveHitlReview({
      reviewId: review.id,
      decision,
      reviewer: reviewerName || 'reviewer.current-user',
      feedback,
    });
    navigate('/hitl');
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">HITL Reviewer</h1>
          <p className="text-sm text-muted-foreground">
            Case {documentCase.id} · Gate {review.gateId}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/hitl">Back to Queue</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Agentic Output Under Review</CardTitle>
            <CardDescription>Produced by {agent?.name ?? review.agentId}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div>
                <div className="text-xs text-muted-foreground">Confidence</div>
                <div className="font-semibold">
                  {relatedStep?.confidence !== undefined ? `${(relatedStep.confidence * 100).toFixed(1)}%` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Latency</div>
                <div className="font-semibold">{relatedStep?.latencyMs ? `${relatedStep.latencyMs} ms` : '—'}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Document Area</div>
                <div className="font-semibold capitalize">{documentCase.documentArea}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Severity</div>
                <Badge variant={severityVariant[review.severity]}>{review.severity}</Badge>
              </div>
            </div>
            <Separator />
            <div>
              <div className="text-xs text-muted-foreground">Output Summary</div>
              <p className="mt-1 text-sm">{relatedStep?.outputSummary ?? 'No output summary available.'}</p>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Source Document</div>
              <p className="mt-1 font-mono text-xs">{documentCase.gsUri}</p>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Pipeline</div>
              <p className="mt-1 text-sm">{pipeline?.name ?? documentCase.pipelineId}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reviewer Decision</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Reviewer</label>
              <Input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Feedback Category</label>
              <Input value={feedbackCategory} onChange={(e) => setFeedbackCategory(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Feedback Comment (optional)</label>
              <Textarea value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} rows={3} />
            </div>
            <div className="flex gap-2 pt-2">
              {availableDecisions.includes('accepted') && (
                <Button className="flex-1" onClick={() => handleDecision('accepted')}>
                  Accept
                </Button>
              )}
              {availableDecisions.includes('rejected') && (
                <Button className="flex-1" variant="destructive" onClick={() => handleDecision('rejected')}>
                  Reject
                </Button>
              )}
              {availableDecisions.includes('disposition') && (
                <Button className="flex-1" variant="outline" onClick={() => handleDecision('disposition')}>
                  Disposition
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Case Progress</CardTitle>
          <CardDescription>
            Every agent execution step for this case, in order, so you can see how the document was transformed
            before reaching this gate.
          </CardDescription>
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
                    <Badge variant={stepStatusVariant[step.status]}>{step.status}</Badge>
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
            <CardDescription>Reasons this document previously failed the fit-for-purpose gate.</CardDescription>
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

      {ontologySourceNames.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Ontology Sources Applied</CardTitle>
            <CardDescription>Controlled vocabularies used while processing this case's document area.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1">
            {ontologySourceNames.map((name) => (
              <Badge key={name} variant="outline">
                {name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {review.feedback.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Prior Feedback</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {review.feedback.map((f) => (
              <div key={f.id} className="rounded-md border p-2 text-sm">
                <div className="text-xs text-muted-foreground">
                  {f.category} · {new Date(f.createdAt).toLocaleString()}
                </div>
                <p>{f.comment}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
