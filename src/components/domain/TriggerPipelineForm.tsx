import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { operationConfig } from '@/config';
import { pipelineSimulationEngine } from '@/simulation/engine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function TriggerPipelineForm() {
  const navigate = useNavigate();
  const [gsUri, setGsUri] = useState('gs://pharma-doc-intake/structured/manual-upload.pdf');
  const [pipelineId, setPipelineId] = useState(operationConfig.pipelines[0]?.id ?? '');

  function handleTrigger() {
    if (!gsUri.trim()) return;
    pipelineSimulationEngine.trigger(gsUri.trim(), pipelineId);
    navigate('/live-tracking');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trigger Pipeline Run</CardTitle>
        <CardDescription>
          Provide a source document GCS link to start the first agent and track its progress through the
          pipeline in real time.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Document GCS URI</label>
          <Input value={gsUri} onChange={(e) => setGsUri(e.target.value)} placeholder="gs://bucket/path/document.pdf" />
        </div>
        <div className="w-full space-y-1 sm:w-64">
          <label className="text-xs font-medium text-muted-foreground">Pipeline</label>
          <Select value={pipelineId} onValueChange={setPipelineId}>
            <SelectTrigger>
              <SelectValue placeholder="Select pipeline" />
            </SelectTrigger>
            <SelectContent>
              {operationConfig.pipelines.map((pipeline) => (
                <SelectItem key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleTrigger}>Trigger Pipeline</Button>
      </CardContent>
    </Card>
  );
}
