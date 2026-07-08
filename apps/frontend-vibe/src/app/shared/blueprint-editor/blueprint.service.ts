import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import {
  BlueprintGraph, BlueprintNode, BlueprintConnection,
  NodeType, ValidationResult, ValidationError, createDefaultPorts,
  NODE_TYPE_META,
} from './blueprint.models';

const STORAGE_KEY = 'elcathon_blueprints';

@Injectable({ providedIn: 'root' })
export class BlueprintService {
  private graphs = new BehaviorSubject<BlueprintGraph[]>(this.loadFromStorage());

  private loadFromStorage(): BlueprintGraph[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as BlueprintGraph[];
      return parsed.map(g => ({
        ...g,
        metadata: { ...g.metadata, created: new Date(g.metadata.created), updated: new Date(g.metadata.updated) },
      }));
    } catch { return []; }
  }

  private persist(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.graphs.value));
  }

  private getNextId(): string {
    return `bpg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }

  blueprints$(): Observable<BlueprintGraph[]> {
    return this.graphs.asObservable();
  }

  listBlueprints(): BlueprintGraph[] {
    return this.graphs.value;
  }

  getBlueprint(id: string): BlueprintGraph | undefined {
    return this.graphs.value.find(g => g.id === id);
  }

  createBlueprint(name: string): BlueprintGraph {
    const graph: BlueprintGraph = {
      id: this.getNextId(),
      name,
      nodes: [],
      connections: [],
      metadata: { created: new Date(), updated: new Date(), version: 1 },
    };
    const updated = [...this.graphs.value, graph];
    this.graphs.next(updated);
    this.persist();
    return graph;
  }

  saveBlueprint(graph: BlueprintGraph): void {
    const updated = this.graphs.value.map(g =>
      g.id === graph.id ? { ...graph, metadata: { ...graph.metadata, updated: new Date(), version: graph.metadata.version + 1 } } : g
    );
    if (!updated.find(g => g.id === graph.id)) {
      updated.push(graph);
    }
    this.graphs.next(updated);
    this.persist();
  }

  deleteBlueprint(id: string): void {
    const updated = this.graphs.value.filter(g => g.id !== id);
    this.graphs.next(updated);
    this.persist();
  }

  addNode(graph: BlueprintGraph, type: NodeType, x: number, y: number): BlueprintNode {
    const meta = NODE_TYPE_META[type];
    const ports = createDefaultPorts(type);
    const node: BlueprintNode = {
      id: `node-${crypto.randomUUID()}`,
      type,
      label: meta.label,
      x, y,
      inputs: ports.inputs,
      outputs: ports.outputs,
      config: {},
      color: meta.color,
      icon: meta.icon,
    };
    graph.nodes = [...graph.nodes, node];
    return node;
  }

  removeNode(graph: BlueprintGraph, nodeId: string): void {
    graph.nodes = graph.nodes.filter(n => n.id !== nodeId);
    graph.connections = graph.connections.filter(
      c => c.sourceNodeId !== nodeId && c.targetNodeId !== nodeId
    );
  }

  moveNode(graph: BlueprintGraph, nodeId: string, x: number, y: number): void {
    const node = graph.nodes.find(n => n.id === nodeId);
    if (node) { node.x = x; node.y = y; }
  }

  updateNodeConfig(graph: BlueprintGraph, nodeId: string, config: Record<string, unknown>): void {
    const node = graph.nodes.find(n => n.id === nodeId);
    if (node) node.config = { ...node.config, ...config };
  }

  updateNodeLabel(graph: BlueprintGraph, nodeId: string, label: string): void {
    const node = graph.nodes.find(n => n.id === nodeId);
    if (node) node.label = label;
  }

  addConnection(
    graph: BlueprintGraph,
    source: { nodeId: string; portId: string },
    target: { nodeId: string; portId: string }
  ): BlueprintConnection | null {
    const exists = graph.connections.some(
      c => c.sourceNodeId === source.nodeId && c.sourcePortId === source.portId
        && c.targetNodeId === target.nodeId && c.targetPortId === target.portId
    );
    if (exists) return null;
    const sourceNode = graph.nodes.find(n => n.id === source.nodeId);
    const targetNode = graph.nodes.find(n => n.id === target.nodeId);
    if (!sourceNode || !targetNode) return null;

    const conn: BlueprintConnection = {
      id: `conn-${crypto.randomUUID()}`,
      sourceNodeId: source.nodeId,
      sourcePortId: source.portId,
      targetNodeId: target.nodeId,
      targetPortId: target.portId,
    };

    const srcPort = sourceNode.outputs.find(p => p.id === source.portId);
    const tgtPort = targetNode.inputs.find(p => p.id === target.portId);
    if (srcPort) srcPort.connected = true;
    if (tgtPort) tgtPort.connected = true;

    graph.connections = [...graph.connections, conn];
    return conn;
  }

  removeConnection(graph: BlueprintGraph, connectionId: string): void {
    const conn = graph.connections.find(c => c.id === connectionId);
    if (conn) {
      const srcNode = graph.nodes.find(n => n.id === conn.sourceNodeId);
      const srcPort = srcNode?.outputs.find(p => p.id === conn.sourcePortId);
      const tgtNode = graph.nodes.find(n => n.id === conn.targetNodeId);
      const tgtPort = tgtNode?.inputs.find(p => p.id === conn.targetPortId);
      if (srcPort) srcPort.connected = graph.connections.some(c => c.id !== connectionId && c.sourcePortId === conn.sourcePortId);
      if (tgtPort) tgtPort.connected = graph.connections.some(c => c.id !== connectionId && c.targetPortId === conn.targetPortId);
    }
    graph.connections = graph.connections.filter(c => c.id !== connectionId);
  }

  validateGraph(graph: BlueprintGraph, _executionContext?: Record<string, unknown>): ValidationResult {
    const errors: ValidationError[] = [];
    const hasNode = (id: string) => graph.nodes.some(n => n.id === id);
    const hasPort = (nodeId: string, portId: string, side: 'inputs' | 'outputs') => {
      const n = graph.nodes.find(node => node.id === nodeId);
      return n ? n[side].some(p => p.id === portId) : false;
    };

    for (const conn of graph.connections) {
      if (!hasNode(conn.sourceNodeId)) {
        errors.push({ connectionId: conn.id, message: `Source node ${conn.sourceNodeId} not found`, severity: 'error' });
      }
      if (!hasNode(conn.targetNodeId)) {
        errors.push({ connectionId: conn.id, message: `Target node ${conn.targetNodeId} not found`, severity: 'error' });
      }
      if (!hasPort(conn.sourceNodeId, conn.sourcePortId, 'outputs')) {
        errors.push({ connectionId: conn.id, message: `Source port ${conn.sourcePortId} not found`, severity: 'error' });
      }
      if (!hasPort(conn.targetNodeId, conn.targetPortId, 'inputs')) {
        errors.push({ connectionId: conn.id, message: `Target port ${conn.targetPortId} not found`, severity: 'error' });
      }
    }

    for (const node of graph.nodes) {
      for (const port of node.inputs) {
        const connected = graph.connections.some(c => c.targetNodeId === node.id && c.targetPortId === port.id);
        if (port.connected !== connected) port.connected = connected;
      }
      for (const port of node.outputs) {
        const connected = graph.connections.some(c => c.sourceNodeId === node.id && c.sourcePortId === port.id);
        if (port.connected !== connected) port.connected = connected;
      }
    }

    const outputs = graph.nodes.filter(n => n.type === 'OUTPUT');
    for (const out of outputs) {
      const hasInput = graph.connections.some(c => c.targetNodeId === out.id);
      if (!hasInput) {
        errors.push({ nodeId: out.id, message: `Output "${out.label}" has no incoming connection`, severity: 'warning' });
      }
    }

    return { valid: errors.filter(e => e.severity === 'error').length === 0, errors };
  }

  autoLayout(graph: BlueprintGraph): void {
    const H_SPACING = 260;
    const V_SPACING = 160;
    const START_X = 80;
    const START_Y = 80;

    const layers: BlueprintNode[][] = [];
    const visited = new Set<string>();
    const assignLayer = (nodeId: string, depth: number) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      while (layers.length <= depth) layers.push([]);
      const node = graph.nodes.find(n => n.id === nodeId);
      if (node) layers[depth].push(node);
      const children = graph.connections
        .filter(c => c.sourceNodeId === nodeId)
        .map(c => c.targetNodeId);
      for (const child of children) assignLayer(child, depth + 1);
    };

    const roots = graph.nodes.filter(
      n => !graph.connections.some(c => c.targetNodeId === n.id)
    );
    for (const root of roots) assignLayer(root.id, 0);
    graph.nodes.filter(n => !visited.has(n.id)).forEach(n => assignLayer(n.id, 0));

    layers.forEach((layer, li) => {
      const totalHeight = layer.length * V_SPACING;
      const startY = START_Y + (800 - totalHeight) / 2;
      layer.forEach((node, ni) => {
        node.x = START_X + li * H_SPACING;
        node.y = startY + ni * V_SPACING;
      });
    });
  }

  toApiPayload(graph: BlueprintGraph): Record<string, unknown> {
    return {
      id: graph.id,
      name: graph.name,
      version: graph.metadata.version,
      steps: graph.nodes.map(n => ({
        id: n.id,
        type: n.type,
        label: n.label,
        config: n.config,
        inputs: n.inputs.map(i => ({ port: i.id, source: graph.connections.find(c => c.targetPortId === i.id)?.sourceNodeId || null })),
      })),
      connections: graph.connections.map(c => ({
        from: { node: c.sourceNodeId, port: c.sourcePortId },
        to: { node: c.targetNodeId, port: c.targetPortId },
      })),
    };
  }

  suggestNodeType(context: string): NodeType {
    const lower = context.toLowerCase();
    if (lower.includes('calculate') || lower.includes('sum') || lower.includes('math')) return 'CALCULATION';
    if (lower.includes('filter') || lower.includes('search')) return 'FILTER';
    if (lower.includes('ai') || lower.includes('analyze') || lower.includes('skill')) return 'AI_SKILL';
    if (lower.includes('approve') || lower.includes('review') || lower.includes('gate')) return 'GATE';
    if (lower.includes('transform') || lower.includes('convert')) return 'TRANSFORM';
    if (lower.includes('aggregate') || lower.includes('group')) return 'AGGREGATE';
    if (lower.includes('export') || lower.includes('docx') || lower.includes('xlsx')) return 'EXPORT';
    if (lower.includes('notify') || lower.includes('email') || lower.includes('alert')) return 'NOTIFICATION';
    if (lower.includes('template') || lower.includes('doc')) return 'TEMPLATE';
    if (lower.includes('lookup') || lower.includes('reference')) return 'LOOKUP';
    if (lower.includes('condition') || lower.includes('if') || lower.includes('branch')) return 'CONDITION';
    return 'CALCULATION';
  }

  duplicateNode(graph: BlueprintGraph, nodeId: string): BlueprintNode | null {
    const original = graph.nodes.find(n => n.id === nodeId);
    if (!original) return null;
    const ports = createDefaultPorts(original.type);
    const clone: BlueprintNode = {
      ...original,
      id: `node-${crypto.randomUUID()}`,
      label: `${original.label} (copy)`,
      x: original.x + 30,
      y: original.y + 30,
      inputs: ports.inputs,
      outputs: ports.outputs,
    };
    graph.nodes = [...graph.nodes, clone];
    return clone;
  }
}
