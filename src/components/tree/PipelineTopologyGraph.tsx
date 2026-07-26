import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReactFlow, Background, Controls, type Edge, type Node, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getAgentById } from '@/config';
import type { PipelineDefinition, PipelineNode as PipelineNodeConfig, RiskTier } from '@/types/config';

interface PipelineTopologyGraphProps {
  pipeline: PipelineDefinition;
  currentNodeId?: string;
  height?: number;
  reviewIdByNodeId?: Record<string, string>;
  quarantinedAtNodeId?: string;
}

const agentColor = '#dbeafe';
const hitlColor = '#fef3c7';
const terminalColor: Record<string, string> = {
  accepted: '#dcfce7',
  quarantined: '#fee2e2',
  rejected: '#fee2e2',
  failed: '#fee2e2',
};

const riskBorderColor: Record<RiskTier, string> = {
  low: '#16a34a',
  medium: '#d97706',
  'medium-high': '#ea580c',
  critical: '#dc2626',
  maximum: '#7f1d1d',
};

function nodeFill(node: PipelineNodeConfig): string {
  if (node.type === 'agent') return agentColor;
  if (node.type === 'hitl') return hitlColor;
  return terminalColor[node.outcome] ?? '#e2e8f0';
}

function autoPosition(node: PipelineNodeConfig, idx: number): { x: number; y: number } {
  return node.position ?? { x: idx * 200, y: node.type === 'hitl' ? 120 : 0 };
}

function nodeLabel(node: PipelineNodeConfig) {
  if (node.type !== 'agent') return node.label;
  const agent = getAgentById(node.refId);
  if (!agent) return node.label;
  return (
    <div>
      <div>{node.label}</div>
      <div style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>
        {agent.autonomyRisk.code} · {agent.autonomyRisk.riskTier} risk
      </div>
    </div>
  );
}

export function PipelineTopologyGraph({
  pipeline,
  currentNodeId,
  height = 360,
  reviewIdByNodeId,
  quarantinedAtNodeId,
}: PipelineTopologyGraphProps) {
  const navigate = useNavigate();

  const { nodes, edges } = useMemo(() => {
    const rfNodes: Node[] = pipeline.nodes.map((node, idx) => {
      const isCurrent = node.id === currentNodeId;
      const isQuarantineOrigin = node.id === quarantinedAtNodeId;
      const agent = node.type === 'agent' ? getAgentById(node.refId) : undefined;

      let border = '1px solid #cbd5e1';
      if (isCurrent) {
        border = '2px solid #1d4ed8';
      } else if (isQuarantineOrigin) {
        border = '3px solid #dc2626';
      } else if (agent) {
        border = `2px solid ${riskBorderColor[agent.autonomyRisk.riskTier]}`;
      }

      return {
        id: node.id,
        position: autoPosition(node, idx),
        data: { label: nodeLabel(node) },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        style: {
          background: isCurrent ? '#93c5fd' : nodeFill(node),
          border,
          borderRadius: 8,
          padding: 8,
          fontSize: 12,
          width: 190,
        },
      };
    });

    const rfEdges: Edge[] = pipeline.edges.map((edge, idx) => ({
      id: `${edge.from}-${edge.to}-${idx}`,
      source: edge.from,
      target: edge.to,
      label: edge.condition,
      animated: edge.from === currentNodeId,
      style: {
        stroke: edge.condition === 'rejected' ? '#dc2626' : edge.condition === 'disposition' ? '#d97706' : '#64748b',
        strokeDasharray: edge.condition === 'disposition' ? '6 4' : undefined,
      },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [pipeline, currentNodeId, quarantinedAtNodeId]);

  function handleNodeClick(_: unknown, node: Node) {
    const pipelineNode = pipeline.nodes.find((n) => n.id === node.id);
    if (!pipelineNode) return;
    if (pipelineNode.type === 'agent') {
      navigate(`/performance/agents/${pipelineNode.refId}`);
    } else if (pipelineNode.type === 'hitl') {
      const reviewId = reviewIdByNodeId?.[pipelineNode.id];
      if (reviewId) {
        navigate(`/hitl/${reviewId}`);
      } else {
        navigate(`/hitl?gate=${pipelineNode.gateId}`);
      }
    } else if (pipelineNode.type === 'terminal' && pipelineNode.outcome === 'quarantined') {
      navigate('/quarantine');
    }
  }

  return (
    <div style={{ height }}>
      <ReactFlow nodes={nodes} edges={edges} onNodeClick={handleNodeClick} fitView proOptions={{ hideAttribution: true }}>
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
