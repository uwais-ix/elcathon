export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata?: { title?: string; layout?: 'force' | 'hierarchical' | 'radial' | 'grid' };
}

export interface GraphNode {
  id: string;
  label: string;
  type: NodeVisualType;
  group?: string;
  size?: 'small' | 'medium' | 'large';
  color?: string;
  icon?: string;
  data?: any;
  x?: number;
  y?: number;
  fx?: number;
  fy?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: EdgeVisualType;
  color?: string;
  width?: number;
  dashed?: boolean;
  animated?: boolean;
  data?: any;
}

export type NodeVisualType =
  | 'domain' | 'stream' | 'run' | 'artifact'
  | 'user' | 'feedback' | 'suggestion' | 'gate'
  | 'template' | 'skill' | 'calculation' | 'export'
  | 'entity' | 'process' | 'data';

export type EdgeVisualType =
  | 'contains' | 'creates' | 'references' | 'flows_to'
  | 'feedback_on' | 'depends_on' | 'triggers' | 'approved_by'
  | 'traces_to' | 'generates';

export interface GraphSelection {
  type: 'node' | 'edge';
  id: string;
  data: GraphNode | GraphEdge;
}

export interface GraphViewport {
  x: number;
  y: number;
  scale: number;
}

export interface GraphContextMenu {
  x: number;
  y: number;
  node: GraphNode;
}

export interface Point {
  x: number;
  y: number;
}

export interface ForceSimulationNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx?: number;
  fy?: number;
  pinned: boolean;
}
