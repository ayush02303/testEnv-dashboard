import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { agentConfig } from '@/config';
import { useAgentQualitySummaries } from '@/hooks/useMetrics';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { MaturityTag, RiskTier } from '@/types/config';

const MATURITY_ORDER: MaturityTag[] = ['emerging', 'competent', 'expert', 'exceptional', 'virtuoso'];

const maturityVariant: Record<MaturityTag, 'outline' | 'secondary' | 'success' | 'warning' | 'default'> = {
  emerging: 'outline',
  competent: 'secondary',
  expert: 'warning',
  exceptional: 'success',
  virtuoso: 'default',
};

const AGI_LEVEL_ORDER = ['L1', 'L1-L2', 'L2', 'L2-L3', 'L3', 'L3-L4', 'L4'];

const RISK_TIER_ORDER: RiskTier[] = ['low', 'medium', 'medium-high', 'critical', 'maximum'];

const riskVariant: Record<RiskTier, 'outline' | 'secondary' | 'warning' | 'destructive' | 'default'> = {
  low: 'secondary',
  medium: 'warning',
  'medium-high': 'warning',
  critical: 'destructive',
  maximum: 'default',
};

export function AgentMaturityPage() {
  const navigate = useNavigate();
  const summaries = useAgentQualitySummaries();

  const grouped = useMemo(() => {
    const groups = new Map<MaturityTag, typeof agentConfig.agents>();
    for (const tag of MATURITY_ORDER) groups.set(tag, []);
    for (const agent of agentConfig.agents) {
      for (const tag of agent.maturityTags) {
        groups.get(tag)?.push(agent);
      }
    }
    return groups;
  }, []);

  const groupedByAgiLevel = useMemo(() => {
    const groups = new Map<string, typeof agentConfig.agents>();
    for (const agent of agentConfig.agents) {
      const list = groups.get(agent.agiLevel.code) ?? [];
      list.push(agent);
      groups.set(agent.agiLevel.code, list);
    }
    return groups;
  }, []);

  const groupedByRiskTier = useMemo(() => {
    const groups = new Map<RiskTier, typeof agentConfig.agents>();
    for (const tier of RISK_TIER_ORDER) groups.set(tier, []);
    for (const agent of agentConfig.agents) {
      groups.get(agent.autonomyRisk.riskTier)?.push(agent);
    }
    return groups;
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Agent Maturity</h1>
        <p className="text-sm text-muted-foreground">
          Agents are tagged along a capability-maturity spectrum inspired by depth/breadth AGI-level framing —
          emerging through virtuoso. Tags are configured per agent in agent_config.json and can be multi-valued.
        </p>
      </div>

      {MATURITY_ORDER.map((tag) => {
        const agents = grouped.get(tag) ?? [];
        if (agents.length === 0) return null;
        return (
          <Card key={tag}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 capitalize">
                {tag}
                <Badge variant={maturityVariant[tag]}>
                  {agents.length} agent{agents.length === 1 ? '' : 's'}
                </Badge>
              </CardTitle>
              <CardDescription>
                {tag === 'emerging' && 'Early-stage capability, higher-scrutiny HITL gates recommended.'}
                {tag === 'competent' && 'Reliable on well-defined tasks within a bounded domain.'}
                {tag === 'expert' && 'Consistently high-quality output across most inputs in its domain.'}
                {tag === 'exceptional' && 'Performance at or above expert human reviewers on its task.'}
                {tag === 'virtuoso' && 'Broadest generality and depth observed for this task class.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {agents.map((agent) => {
                const summary = summaries.find((s) => s.agentId === agent.id);
                return (
                  <button
                    key={agent.id}
                    onClick={() => navigate(`/maturity/agents/${agent.id}`)}
                    className="rounded-md border p-3 text-left text-sm hover:bg-accent/50"
                  >
                    <div className="font-medium">{agent.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {agent.maturityTags.map((t) => (
                        <Badge key={t} variant={maturityVariant[t]}>
                          {t}
                        </Badge>
                      ))}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Avg confidence: {summary ? `${(summary.averageConfidence * 100).toFixed(1)}%` : '—'}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        );
      })}

      <div>
        <h2 className="text-lg font-semibold">AI Maturity Tagging</h2>
        <p className="text-sm text-muted-foreground">
          Independent framing of AGI capability level and autonomy/risk tier, per{' '}
          <a
            href="https://arxiv.org/pdf/2311.02462"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary hover:underline"
          >
            arXiv:2311.02462
          </a>
          .
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current AGI Level</CardTitle>
          <CardDescription>Depth/breadth of general capability observed for each agent's task class.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AGI_LEVEL_ORDER.filter((code) => groupedByAgiLevel.has(code)).map((code) => {
            const agents = groupedByAgiLevel.get(code) ?? [];
            return (
              <div key={code} className="rounded-md border p-3 text-sm">
                <div className="flex items-center gap-2 font-medium">
                  {code}
                  <Badge variant="outline">{agents[0]?.agiLevel.label}</Badge>
                </div>
                <div className="mt-2 space-y-1">
                  {agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => navigate(`/maturity/agents/${agent.id}`)}
                      className="block w-full rounded p-1.5 text-left text-xs hover:bg-accent/50"
                    >
                      {agent.name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Autonomy &amp; Risk</CardTitle>
          <CardDescription>Autonomy role and the risk tier that follows from it.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RISK_TIER_ORDER.map((tier) => {
            const agents = groupedByRiskTier.get(tier) ?? [];
            if (agents.length === 0) return null;
            return (
              <div key={tier} className="rounded-md border p-3 text-sm">
                <div className="flex items-center gap-2 font-medium capitalize">
                  {tier} risk
                  <Badge variant={riskVariant[tier]}>
                    {agents.length} agent{agents.length === 1 ? '' : 's'}
                  </Badge>
                </div>
                <div className="mt-2 space-y-1">
                  {agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => navigate(`/maturity/agents/${agent.id}`)}
                      className="block w-full rounded p-1.5 text-left text-xs hover:bg-accent/50"
                    >
                      {agent.name} — {agent.autonomyRisk.code} ({agent.autonomyRisk.role})
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
