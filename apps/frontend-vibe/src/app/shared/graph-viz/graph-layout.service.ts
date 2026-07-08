import { Injectable } from '@angular/core';
import { GraphData, GraphNode, GraphEdge, ForceSimulationNode, Point } from './graph-viz.models';

@Injectable({ providedIn: 'root' })
export class GraphLayoutService {
  private readonly WIDTH = 1200;
  private readonly HEIGHT = 800;
  private readonly REPULSION_STRENGTH = 3000;
  private readonly ATTRACTION_STRENGTH = 0.005;
  private readonly CENTER_GRAVITY = 0.01;
  private readonly DAMPING = 0.85;
  private readonly MIN_VELOCITY = 0.1;
  private readonly MAX_DISPLACEMENT = 50;

  computeForceLayout(
    data: GraphData, alpha = 1, cooling = 0.995, minAlpha = 0.001
  ): ForceSimulationNode[] {
    const nodes: ForceSimulationNode[] = data.nodes.map((n) => ({
      id: n.id,
      x: n.x ?? Math.random() * this.WIDTH,
      y: n.y ?? Math.random() * this.HEIGHT,
      vx: 0, vy: 0,
      fx: n.fx, fy: n.fy,
      pinned: n.fx !== undefined || n.fy !== undefined,
    }));

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const edges = data.edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));

    const cx = this.WIDTH / 2;
    const cy = this.HEIGHT / 2;
    let a = alpha;

    const maxIter = 300;
    for (let iter = 0; iter < maxIter && a > minAlpha; iter++) {
      const forces: Map<string, { fx: number; fy: number }> = new Map();
      nodes.forEach((n) => forces.set(n.id, { fx: 0, fy: 0 }));

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const aN = nodes[i];
          const bN = nodes[j];
          let dx = aN.x - bN.x;
          let dy = aN.y - bN.y;
          let dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 1) { dist = 1; dx = 1; }

          const force = (this.REPULSION_STRENGTH * a) / (dist * dist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          const fa = forces.get(aN.id)!;
          const fb = forces.get(bN.id)!;
          fa.fx += fx; fa.fy += fy;
          fb.fx -= fx; fb.fy -= fy;
        }
      }

      for (const edge of edges) {
        const src = nodeMap.get(edge.source)!;
        const tgt = nodeMap.get(edge.target)!;
        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (dist - 100) * this.ATTRACTION_STRENGTH * a;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        const fs = forces.get(src.id)!;
        const ft = forces.get(tgt.id)!;
        fs.fx += fx; fs.fy += fy;
        ft.fx -= fx; ft.fy -= fy;
      }

      for (const node of nodes) {
        if (node.pinned) continue;
        const f = forces.get(node.id)!;
        f.fx += (cx - node.x) * this.CENTER_GRAVITY * a;
        f.fy += (cy - node.y) * this.CENTER_GRAVITY * a;

        node.vx = (node.vx + f.fx) * this.DAMPING;
        node.vy = (node.vy + f.fy) * this.DAMPING;

        const speed = Math.sqrt(node.vx * node.vx + node.vy * node.vy);
        if (speed > this.MAX_DISPLACEMENT) {
          node.vx = (node.vx / speed) * this.MAX_DISPLACEMENT;
          node.vy = (node.vy / speed) * this.MAX_DISPLACEMENT;
        }

        if (speed > this.MIN_VELOCITY) {
          node.x += node.vx;
          node.y += node.vy;
        }
      }

      a *= cooling;
    }

    return nodes;
  }

  computeHierarchicalLayout(data: GraphData): ForceSimulationNode[] {
    const nodeMap = new Map<string, GraphNode>();
    data.nodes.forEach((n) => nodeMap.set(n.id, n));

    const adj = new Map<string, string[]>();
    data.nodes.forEach((n) => adj.set(n.id, []));
    data.edges.forEach((e) => {
      if (adj.has(e.source)) adj.get(e.source)!.push(e.target);
    });

    const visited = new Set<string>();
    const levels = new Map<string, number>();
    const order: string[] = [];

    const dfs = (id: string, depth: number) => {
      if (visited.has(id)) return;
      visited.add(id);
      levels.set(id, depth);
      order.push(id);
      for (const neighbor of adj.get(id) || []) {
        dfs(neighbor, depth + 1);
      }
    };

    for (const node of data.nodes) {
      if (!visited.has(node.id)) dfs(node.id, 0);
    }

    const maxLevel = Math.max(...Array.from(levels.values()), 0);
    const heightPerLevel = this.HEIGHT / (maxLevel + 2);
    const nodesAtLevel = new Map<number, string[]>();
    levels.forEach((level, id) => {
      if (!nodesAtLevel.has(level)) nodesAtLevel.set(level, []);
      nodesAtLevel.get(level)!.push(id);
    });

    return Array.from(levels.entries()).map(([id, level]) => {
      const siblings = nodesAtLevel.get(level) || [];
      const idx = siblings.indexOf(id);
      const widthPerNode = this.WIDTH / (siblings.length + 1);
      return {
        id, pinned: false,
        x: widthPerNode * (idx + 1),
        y: heightPerLevel * (level + 1),
        vx: 0, vy: 0,
      };
    });
  }

  computeRadialLayout(data: GraphData): ForceSimulationNode[] {
    const cx = this.WIDTH / 2;
    const cy = this.HEIGHT / 2;
    const nodeMap = new Map(data.nodes.map((n) => [n.id, n]));

    const rootId = data.nodes[0]?.id;
    if (!rootId) return [];

    const adj = new Map<string, string[]>();
    data.nodes.forEach((n) => adj.set(n.id, []));
    data.edges.forEach((e) => {
      if (adj.has(e.source)) adj.get(e.source)!.push(e.target);
    });

    const depth = new Map<string, number>();
    const queue = [rootId];
    depth.set(rootId, 0);
    while (queue.length) {
      const curr = queue.shift()!;
      for (const next of adj.get(curr) || []) {
        if (!depth.has(next)) {
          depth.set(next, (depth.get(curr) || 0) + 1);
          queue.push(next);
        }
      }
    }

    data.nodes.forEach((n) => { if (!depth.has(n.id)) depth.set(n.id, 1); });

    const maxDepth = Math.max(...Array.from(depth.values()), 1);
    const byDepth = new Map<number, string[]>();
    depth.forEach((d, id) => {
      if (!byDepth.has(d)) byDepth.set(d, []);
      byDepth.get(d)!.push(id);
    });

    const result: ForceSimulationNode[] = [];
    byDepth.forEach((ids, d) => {
      const radius = (d / maxDepth) * Math.min(this.WIDTH, this.HEIGHT) * 0.4;
      ids.forEach((id, i) => {
        const angle = (i / ids.length) * Math.PI * 2 - Math.PI / 2;
        result.push({
          id, pinned: false,
          x: cx + radius * Math.cos(angle),
          y: cy + radius * Math.sin(angle),
          vx: 0, vy: 0,
        });
      });
    });

    return result;
  }

  computeGridLayout(data: GraphData): ForceSimulationNode[] {
    const cols = Math.ceil(Math.sqrt(data.nodes.length));
    const cellW = this.WIDTH / (cols + 1);
    const cellH = this.HEIGHT / (Math.ceil(data.nodes.length / cols) + 1);

    return data.nodes.map((n, i) => ({
      id: n.id, pinned: false,
      x: cellW * ((i % cols) + 1),
      y: cellH * (Math.floor(i / cols) + 1),
      vx: 0, vy: 0,
    }));
  }

  computeLayout(data: GraphData): ForceSimulationNode[] {
    const layout = data.metadata?.layout || 'force';
    switch (layout) {
      case 'hierarchical': return this.computeHierarchicalLayout(data);
      case 'radial': return this.computeRadialLayout(data);
      case 'grid': return this.computeGridLayout(data);
      default: return this.computeForceLayout(data);
    }
  }

  findNodeAt(nodes: ForceSimulationNode[], viewport: Point, scale: number, offset: Point): string | null {
    const mx = (viewport.x - offset.x) / scale;
    const my = (viewport.y - offset.y) / scale;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = n.x - mx;
      const dy = n.y - my;
      if (dx * dx + dy * dy < 400) return n.id;
    }
    return null;
  }

  findNodeById(nodes: ForceSimulationNode[], id: string): ForceSimulationNode | undefined {
    return nodes.find((n) => n.id === id);
  }
}
