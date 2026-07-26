import { getAgentById } from '@/config';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { AgentExecutionStep, DocumentCase } from '@/types/domain';

interface StepInspectorDialogProps {
  step: AgentExecutionStep;
  previousStep?: AgentExecutionStep;
  documentCase: DocumentCase;
}

export function StepInspectorDialog({ step, previousStep, documentCase }: StepInspectorDialogProps) {
  const agent = getAgentById(step.agentId);
  const previousAgent = previousStep ? getAgentById(previousStep.agentId) : undefined;

  const inputFields = previousStep
    ? previousStep.outputFields
    : [
        { label: 'Source Document', value: documentCase.gsUri },
        { label: 'Document Area', value: documentCase.documentArea },
      ];
  const inputSourceLabel = previousStep ? previousAgent?.name ?? previousStep.agentId : 'Source document (first step in case)';

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          View
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{agent?.name ?? step.agentId} — Input / Output Inspection</DialogTitle>
          <DialogDescription>Case {documentCase.id}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Input — from {inputSourceLabel}</div>
            <div className="space-y-2">
              {inputFields.map((field) => (
                <div key={field.label} className="rounded-md border p-2 text-sm">
                  <div className="text-xs text-muted-foreground">{field.label}</div>
                  <div className="font-medium">{field.value}</div>
                </div>
              ))}
              {inputFields.length === 0 && <p className="text-sm text-muted-foreground">No input data available.</p>}
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Output — from {agent?.name ?? step.agentId}</div>
            <div className="space-y-2">
              <div className="rounded-md border p-2 text-sm">
                <div className="text-xs text-muted-foreground">Summary</div>
                <div className="font-medium">{step.outputSummary ?? '—'}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border p-2 text-sm">
                  <div className="text-xs text-muted-foreground">Confidence</div>
                  <div className="font-medium">{step.confidence !== undefined ? `${(step.confidence * 100).toFixed(1)}%` : '—'}</div>
                </div>
                <div className="rounded-md border p-2 text-sm">
                  <div className="text-xs text-muted-foreground">Latency</div>
                  <div className="font-medium">{step.latencyMs ? `${step.latencyMs} ms` : '—'}</div>
                </div>
              </div>
              {step.outputFields.map((field) => (
                <div key={field.label} className="rounded-md border p-2 text-sm">
                  <div className="text-xs text-muted-foreground">{field.label}</div>
                  <div className="font-medium">{field.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
