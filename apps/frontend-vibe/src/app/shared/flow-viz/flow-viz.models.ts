export interface FlowDiagram {
  id: string;
  name: string;
  description?: string;
  steps: FlowStep[];
  connections: FlowConnection[];
  layout?: 'horizontal' | 'vertical';
}

export interface FlowStep {
  id: string;
  label: string;
  description?: string;
  type: FlowStepType;
  status: FlowStepStatus;
  icon?: string;
  duration?: number;
  timestamp?: Date;
  metadata?: Record<string, any>;
  expanded?: boolean;
  subSteps?: FlowStep[];
}

export type FlowStepType =
  | 'input' | 'process' | 'transform' | 'analyze'
  | 'gate' | 'approval' | 'export' | 'notification'
  | 'api_call' | 'database' | 'ai_skill' | 'render'
  | 'storage' | 'decision' | 'start' | 'end';

export type FlowStepStatus =
  | 'pending' | 'running' | 'completed' | 'failed'
  | 'skipped' | 'warning' | 'approved' | 'rejected';

export interface FlowConnection {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
  type?: 'data' | 'control' | 'reference';
  animated?: boolean;
}

export interface FlowMetrics {
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  averageDuration: number;
  lastRun?: Date;
}

export interface FlowViewport {
  x: number;
  y: number;
  scale: number;
}
