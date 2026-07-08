import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphVizComponent } from '../graph-viz.component';
import { GraphData, GraphNode, GraphEdge } from '../graph-viz.models';

@Component({
  selector: 'app-stream-deps-graph',
  standalone: true,
  imports: [CommonModule, GraphVizComponent],
  template: `
    <div class="graph-page">
      <div class="graph-page-header">
        <h3>{{ title }}</h3>
        <span class="graph-subtitle">{{ data.nodes.length }} nodes · {{ data.edges.length }} edges</span>
      </div>
      <div class="graph-container">
        <app-graph-viz
          [data]="data"
          [layoutType]="'hierarchical'"
          (nodeClick)="onNodeClick($event)"
          (nodeDoubleClick)="onNodeDoubleClick($event)"
          (nodeAction)="onNodeAction($event)"
        ></app-graph-viz>
      </div>
    </div>
  `,
  styles: [`
    .graph-page { height: 100%; display: flex; flex-direction: column; }
    .graph-page-header {
      display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem;
    }
    .graph-page-header h3 { margin: 0; font-size: 1.1rem; font-weight: 600; }
    .graph-subtitle { font-size: 0.8rem; color: #6c7086; }
    .graph-container { flex: 1; min-height: 500px; border-radius: 8px; overflow: hidden; }
  `],
})
export class StreamDepsGraphComponent implements OnInit {
  @Input() domainKey?: string;
  @Input() streamKey?: string;
  @Input() title = 'Stream Dependency Graph';

  data: GraphData = { nodes: [], edges: [] };

  ngOnInit(): void {
    this.buildGraph();
  }

  private buildGraph(): void {
    const domains = this.domainKey
      ? [{ id: this.domainKey, label: this.domainKey, type: 'domain' as const }]
      : [
        { id: 'domain-strategic', label: 'Strategic/Normal', type: 'domain' as const },
        { id: 'domain-light', label: 'Light', type: 'domain' as const },
      ];

    const streams = this.streamKey
      ? [{ id: this.streamKey, label: `Stream: ${this.streamKey}`, type: 'stream' as const, group: this.domainKey || 'domain-strategic' }]
      : [
        { id: 'stream-eval', label: 'Evaluation Stream', type: 'stream' as const, group: 'domain-strategic' },
        { id: 'stream-quote', label: 'Quote Stream', type: 'stream' as const, group: 'domain-strategic' },
        { id: 'stream-response', label: 'Response Stream', type: 'stream' as const, group: 'domain-light' },
      ];

    const templates: GraphNode[] = [
      { id: 'tmpl-cover', label: 'Cover Letter', type: 'template' as const, group: 'stream-eval', data: { version: 'v2.1' } },
      { id: 'tmpl-eval', label: 'Eval Matrix', type: 'template' as const, group: 'stream-eval', data: { version: 'v1.3' } },
      { id: 'tmpl-quote', label: 'Quote Sheet', type: 'template' as const, group: 'stream-quote', data: { version: 'v3.0' } },
    ];

    const nodes: GraphNode[] = [...domains, ...streams, ...templates];
    const edges: GraphEdge[] = [
      ...domains.map((d) => streams.filter((s) => s.group === d.id).map((s) => ({
        id: `${d.id}-contains-${s.id}`,
        source: d.id, target: s.id,
        label: 'contains', type: 'contains' as const,
      }))).flat(),
      ...streams.map((s) => templates.filter((t) => t.group === s.id).map((t) => ({
        id: `${s.id}-uses-${t.id}`,
        source: s.id, target: t.id,
        label: 'uses', type: 'references' as const,
      }))).flat(),
      { id: 'dep-eval-quote', source: 'stream-eval', target: 'stream-quote', label: 'depends on', type: 'depends_on' as const, dashed: true },
    ];

    this.data = { nodes, edges, metadata: { title: this.title, layout: 'hierarchical' } };
  }

  onNodeClick(node: GraphNode): void {
    console.log('Stream deps node click:', node.id);
  }

  onNodeDoubleClick(node: GraphNode): void {
    console.log('Stream deps double-click:', node.id);
  }

  onNodeAction(ev: { action: string; node: GraphNode }): void {
    console.log('Stream deps action:', ev.action, ev.node.id);
  }
}
