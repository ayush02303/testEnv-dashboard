import { useMemo } from 'react';
import { ReactFlow, Background, Controls, MiniMap, type Edge, type Node, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { securityDfdFlowsConfig, getThreatsForElement } from '@/config';
import type { DfdElement, DfdElementType } from '@/types/config';

interface ThreatDfdGraphProps {
  elements: DfdElement[];
  height?: number;
  onElementClick?: (elementId: string) => void;
  selectedElementId?: string;
}

const fillByType: Record<DfdElementType, string> = {
  process: '#dbeafe',
  'external-entity': '#e2e8f0',
  'data-store': '#f1f5f9',
};

const borderByType: Record<DfdElementType, string> = {
  process: '1px solid #3b82f6',
  'external-entity': '2px dashed #64748b',
  'data-store': '1px solid #94a3b8',
};

function radiusByType(type: DfdElementType): number {
  if (type === 'process') return 8;
  if (type === 'external-entity') return 999;
  return 2;
}

export function ThreatDfdGraph({ elements, height = 640, onElementClick, selectedElementId }: ThreatDfdGraphProps) {
  const { nodes, edges } = useMemo(() => {
    const rfNodes: Node[] = elements.map((element, idx) => {
      const threats = getThreatsForElement(element.id);
      const hasThreats = threats.length > 0;
      const isSelected = element.id === selectedElementId;

      return {
        id: element.id,
        position: element.position ?? { x: idx * 220, y: 0 },
        data: {
          label: (
            <div style={{ position: 'relative' }}>
              <div style={{ fontWeight: 600 }}>{element.name}</div>
              <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>{element.id}</div>
              {hasThreats && (
                <div
                  style={{
                    position: 'absolute',
                    top: -14,
                    right: -14,
                    background: '#dc2626',
                    color: '#fff',
                    borderRadius: 999,
                    width: 20,
                    height: 20,
                    fontSize: 11,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {threats.length}
                </div>
              )}
            </div>
          ),
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        style: {
          background: fillByType[element.type],
          border: isSelected ? '3px solid #1d4ed8' : hasThreats ? '2px solid #dc2626' : borderByType[element.type],
          borderRadius: radiusByType(element.type),
          padding: 10,
          fontSize: 11,
          width: 200,
        },
      };
    });

    const rfEdges: Edge[] = securityDfdFlowsConfig.flows.map((flow) => ({
      id: flow.id,
      source: flow.from,
      target: flow.to,
      label: flow.crossesTrustBoundary ? `${flow.label} (trust boundary)` : undefined,
      style: {
        stroke: flow.crossesTrustBoundary ? '#dc2626' : '#94a3b8',
        strokeWidth: flow.crossesTrustBoundary ? 2.5 : 1,
        strokeDasharray: flow.crossesTrustBoundary ? '6 4' : undefined,
      },
      labelStyle: { fontSize: 10, fill: '#dc2626', fontWeight: 600 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [elements, selectedElementId]);

  function handleNodeClick(_: unknown, node: Node) {
    onElementClick?.(node.id);
  }

  return (
    <div style={{ height }}>
      <ReactFlow nodes={nodes} edges={edges} onNodeClick={handleNodeClick} fitView proOptions={{ hideAttribution: true }}>
        <Background />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable style={{ height: 100 }} />
      </ReactFlow>
    </div>
  );
}
