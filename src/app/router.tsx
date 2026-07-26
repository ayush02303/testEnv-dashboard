import { createBrowserRouter } from 'react-router-dom';
import { Shell } from '@/components/layout/Shell';
import { OverviewPage } from '@/routes/OverviewPage';
import { LiveTrackingPage } from '@/routes/LiveTrackingPage';
import { AiPerformancePage } from '@/routes/AiPerformancePage';
import { AgentDetailPage } from '@/routes/AgentDetailPage';
import { HitlQueuePage } from '@/routes/HitlQueuePage';
import { HitlReviewerPage } from '@/routes/HitlReviewerPage';
import { QuarantinePage } from '@/routes/QuarantinePage';
import { TechnicalHealthPage } from '@/routes/TechnicalHealthPage';
import { AgentMaturityPage } from '@/routes/AgentMaturityPage';
import { GovernancePage } from '@/routes/GovernancePage';
import { PipelineTopologyPage } from '@/routes/PipelineTopologyPage';
import { PipelineRunDetailPage } from '@/routes/PipelineRunDetailPage';
import { DocumentationPage } from '@/routes/DocumentationPage';
import { AiThreatsPage } from '@/routes/AiThreatsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'live-tracking', element: <LiveTrackingPage /> },
      { path: 'performance', element: <AiPerformancePage /> },
      { path: 'performance/agents/:agentId', element: <AgentDetailPage /> },
      { path: 'hitl', element: <HitlQueuePage /> },
      { path: 'hitl/:reviewId', element: <HitlReviewerPage /> },
      { path: 'quarantine', element: <QuarantinePage /> },
      { path: 'technical-health', element: <TechnicalHealthPage /> },
      { path: 'maturity', element: <AgentMaturityPage /> },
      { path: 'maturity/agents/:agentId', element: <AgentDetailPage /> },
      { path: 'governance', element: <GovernancePage /> },
      { path: 'tree', element: <PipelineTopologyPage /> },
      { path: 'pipeline/:runId', element: <PipelineRunDetailPage /> },
      { path: 'documentation', element: <DocumentationPage /> },
      { path: 'ai-threats', element: <AiThreatsPage /> },
    ],
  },
]);
