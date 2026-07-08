export type PortDataType = 'string' | 'number' | 'boolean' | 'object' | 'any';

export type NodeType =
  | 'INPUT' | 'OUTPUT'
  | 'CALCULATION' | 'CONDITION' | 'TRANSFORM'
  | 'FILTER' | 'AGGREGATE' | 'LOOKUP'
  | 'GATE' | 'APPROVAL' | 'NOTIFICATION'
  | 'AI_SKILL' | 'TEMPLATE' | 'EXPORT';

export type PortType = 'input' | 'output' | 'both';

export interface NodePort {
  id: string;
  name: string;
  type: PortType;
  dataType: PortDataType;
  connected: boolean;
}

export interface BlueprintNode {
  id: string;
  type: NodeType;
  label: string;
  x: number;
  y: number;
  inputs: NodePort[];
  outputs: NodePort[];
  config: Record<string, unknown>;
  color?: string;
  icon?: string;
}

export interface BlueprintConnection {
  id: string;
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
  label?: string;
  color?: string;
}

export interface BlueprintGraph {
  id: string;
  name: string;
  nodes: BlueprintNode[];
  connections: BlueprintConnection[];
  metadata: { created: Date; updated: Date; version: number };
}

export interface ValidationError {
  nodeId?: string;
  connectionId?: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export const NODE_TYPE_META: Record<NodeType, { color: string; icon: string; label: string; category: string; description: string }> = {
  INPUT:        { color: '#a6e3a1', icon: '←',     label: 'Input',         category: 'Data',  description: 'Data source (file, API, manual)' },
  OUTPUT:       { color: '#89b4fa', icon: '→',     label: 'Output',        category: 'Data',  description: 'Result/output node' },
  CALCULATION:  { color: '#fab387', icon: '∑',     label: 'Calculation',   category: 'Logic', description: 'Math operation (sum, avg, custom)' },
  CONDITION:    { color: '#cba6f7', icon: '◇',     label: 'Condition',     category: 'Logic', description: 'If/else branching' },
  TRANSFORM:    { color: '#94e2d5', icon: '⟳',     label: 'Transform',     category: 'Data',  description: 'Data transformation' },
  FILTER:       { color: '#f5c2e7', icon: '⌧',     label: 'Filter',        category: 'Data',  description: 'Filter data by criteria' },
  AGGREGATE:    { color: '#f9e2af', icon: '▤',     label: 'Aggregate',     category: 'Logic', description: 'Group and aggregate' },
  LOOKUP:       { color: '#bac2de', icon: '🔍',    label: 'Lookup',        category: 'Data',  description: 'Reference data lookup' },
  GATE:         { color: '#f38ba8', icon: '⊘',     label: 'Gate',          category: 'Logic', description: 'Approval gate' },
  APPROVAL:     { color: '#f38ba8', icon: '✓',     label: 'Approval',      category: 'Logic', description: 'Multi-step approval' },
  NOTIFICATION: { color: '#f9e2af', icon: '⚡',     label: 'Notification',  category: 'Output', description: 'Send notification' },
  AI_SKILL:     { color: '#89dceb', icon: '✦',     label: 'AI Skill',      category: 'AI',    description: 'AI-powered analysis' },
  TEMPLATE:     { color: '#a6adc8', icon: '📄',    label: 'Template',      category: 'Output', description: 'Document template' },
  EXPORT:       { color: '#a6e3a1', icon: '⬇',     label: 'Export',        category: 'Output', description: 'Export to DOCX/XLSX' },
};

export const CATEGORIES = ['Data', 'Logic', 'AI', 'Output'] as const;

export function createDefaultPorts(type: NodeType): { inputs: NodePort[]; outputs: NodePort[] } {
  const id = (name: string) => `port-${crypto.randomUUID()}`;
  switch (type) {
    case 'INPUT':
      return {
        inputs: [],
        outputs: [{ id: id('out'), name: 'Output', type: 'output', dataType: 'any', connected: false }],
      };
    case 'OUTPUT':
      return {
        inputs: [{ id: id('in'), name: 'Input', type: 'input', dataType: 'any', connected: false }],
        outputs: [],
      };
    case 'CALCULATION':
      return {
        inputs: [
          { id: id('a'), name: 'A', type: 'input', dataType: 'number', connected: false },
          { id: id('b'), name: 'B', type: 'input', dataType: 'number', connected: false },
        ],
        outputs: [{ id: id('result'), name: 'Result', type: 'output', dataType: 'number', connected: false }],
      };
    case 'CONDITION':
      return {
        inputs: [{ id: id('value'), name: 'Value', type: 'input', dataType: 'any', connected: false }],
        outputs: [
          { id: id('true'), name: 'True', type: 'output', dataType: 'any', connected: false },
          { id: id('false'), name: 'False', type: 'output', dataType: 'any', connected: false },
        ],
      };
    case 'FILTER':
      return {
        inputs: [{ id: id('data'), name: 'Data', type: 'input', dataType: 'object', connected: false }],
        outputs: [
          { id: id('passed'), name: 'Passed', type: 'output', dataType: 'object', connected: false },
          { id: id('rejected'), name: 'Rejected', type: 'output', dataType: 'object', connected: false },
        ],
      };
    case 'AI_SKILL':
      return {
        inputs: [{ id: id('prompt'), name: 'Prompt', type: 'input', dataType: 'any', connected: false }],
        outputs: [{ id: id('result'), name: 'Result', type: 'output', dataType: 'any', connected: false }],
      };
    case 'GATE':
    case 'APPROVAL':
      return {
        inputs: [
          { id: id('data'), name: 'Data', type: 'input', dataType: 'object', connected: false },
          { id: id('approve'), name: 'Approve', type: 'input', dataType: 'boolean', connected: false },
        ],
        outputs: [
          { id: id('approved'), name: 'Approved', type: 'output', dataType: 'object', connected: false },
          { id: id('rejected'), name: 'Rejected', type: 'output', dataType: 'object', connected: false },
        ],
      };
    case 'NOTIFICATION':
      return {
        inputs: [{ id: id('message'), name: 'Message', type: 'input', dataType: 'any', connected: false }],
        outputs: [{ id: id('sent'), name: 'Sent', type: 'output', dataType: 'boolean', connected: false }],
      };
    case 'AGGREGATE':
      return {
        inputs: [{ id: id('data'), name: 'Data', type: 'input', dataType: 'object', connected: false }],
        outputs: [{ id: id('result'), name: 'Result', type: 'output', dataType: 'object', connected: false }],
      };
    case 'TRANSFORM':
      return {
        inputs: [{ id: id('data'), name: 'Data', type: 'input', dataType: 'any', connected: false }],
        outputs: [{ id: id('result'), name: 'Result', type: 'output', dataType: 'any', connected: false }],
      };
    case 'LOOKUP':
      return {
        inputs: [{ id: id('key'), name: 'Key', type: 'input', dataType: 'string', connected: false }],
        outputs: [{ id: id('value'), name: 'Value', type: 'output', dataType: 'object', connected: false }],
      };
    case 'TEMPLATE':
      return {
        inputs: [{ id: id('data'), name: 'Data', type: 'input', dataType: 'object', connected: false }],
        outputs: [{ id: id('doc'), name: 'Document', type: 'output', dataType: 'object', connected: false }],
      };
    case 'EXPORT':
      return {
        inputs: [{ id: id('data'), name: 'Data', type: 'input', dataType: 'object', connected: false }],
        outputs: [{ id: id('done'), name: 'Done', type: 'output', dataType: 'boolean', connected: false }],
      };
    default:
      return {
        inputs: [{ id: id('in'), name: 'In', type: 'input', dataType: 'any', connected: false }],
        outputs: [{ id: id('out'), name: 'Out', type: 'output', dataType: 'any', connected: false }],
      };
  }
}
