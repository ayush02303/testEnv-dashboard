import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TriggerPipelineForm } from '@/components/domain/TriggerPipelineForm';
import { useCaseCounts, useHitlAggregate } from '@/hooks/useMetrics';
import { agentConfig } from '@/config';
import { useDashboardStore } from '@/store/useDashboardStore';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

export function OverviewPage() {
  const caseCounts = useCaseCounts();
  const hitl = useHitlAggregate();
  const runs = useDashboardStore((s) => s.runs);
  const navigate = useNavigate();

  const liveRunCount = runs.filter((r) => r.isLive).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Pipeline Overview</h1>
        <p className="text-sm text-muted-foreground">
          Multi-agent document processing pipeline with human-in-the-loop review checkpoints.
        </p>
      </div>

      <TriggerPipelineForm />

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle>Live Tracking</CardTitle>
            <CardDescription>
              {liveRunCount > 0
                ? `${liveRunCount} document${liveRunCount === 1 ? '' : 's'} currently in flight.`
                : 'No documents currently in flight.'}{' '}
              See every in-progress and completed run, filterable by date.
            </CardDescription>
          </div>
          <Button variant="outline" onClick={() => navigate('/live-tracking')}>
            Open Live Tracking
          </Button>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total Documents Processed" value={caseCounts.total} />
        <StatCard label="Cases Completed (Accepted End-to-End)" value={caseCounts.completed} />
        <StatCard label="Cases Quarantined" value={caseCounts.quarantined} />
        <StatCard label="Cases Failed / In Progress" value={caseCounts.failed + caseCounts.inProgress} />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="HITL Reviews Accepted" value={hitl.accepted} />
        <StatCard label="HITL Reviews Rejected" value={hitl.rejected} />
        <StatCard label="HITL Sent to Disposition" value={hitl.disposition} />
        <StatCard label="Agents in Pipeline" value={agentConfig.agents.length} />
      </div>
    </div>
  );
}
