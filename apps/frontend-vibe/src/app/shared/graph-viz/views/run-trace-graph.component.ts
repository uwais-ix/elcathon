import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphVizComponent } from '../graph-viz.component';
import { GraphData, GraphNode, GraphEdge } from '../graph-viz.models';

@Component({
  selector: 'app-run-trace-graph',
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
          [layoutType]="'force'"
          [showAnimations]="true"
          (nodeClick)="onNodeClick($event)"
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
    .graph-subtitle { font-size: 0.8rem; color: #9ca0b0; }
    .graph-container { flex: 1; min-height: 500px; border-radius: 8px; overflow: hidden; }
  `],
})
export class RunTraceGraphComponent implements OnInit {
  @Input() runId?: string;
  @Input() title = 'Run Traceability Graph';

  data: GraphData = { nodes: [], edges: [] };

  ngOnInit(): void {
    this.buildGraph();
  }

  private buildGraph(): void {
    const run: GraphNode = {
      id: this.runId || 'run-2026-07-08-001',
      label: `Run: ${this.runId || '2026-07-08-001'}`,
      type: 'run', size: 'large',
      data: { status: 'in_progress', startedAt: '2026-07-08T10:00:00Z' },
    };

    const resources: GraphNode[] = [
      { id: 'res-001', label: 'SOW Document', type: 'artifact' as const, group: 'input', data: { format: 'pdf', size: '2.4MB' } },
      { id: 'res-002', label: 'RFP Response', type: 'artifact' as const, group: 'input', data: { format: 'docx', size: '1.1MB' } },
      { id: 'res-003', label: 'Pricing Data', type: 'data' as const, group: 'input', data: { records: 150 } },
      { id: 'skill-001', label: 'Eval GPT-4', type: 'skill' as const, group: 'skill', data: { model: 'gpt-4', version: '2.1.0' } },
      { id: 'skill-002', label: 'Quote Calc', type: 'calculation' as const, group: 'calc', data: { version: '1.5.0' } },
    ];

    const gates: GraphNode[] = [
      { id: 'gate-001', label: 'Quality Gate', type: 'gate' as const, data: { threshold: 0.85 } },
      { id: 'gate-002', label: 'Approval Gate', type: 'gate' as const, data: { required: 'Manager' } },
    ];

    const exportNode: GraphNode = {
      id: 'export-001', label: 'Final Output', type: 'export' as const, size: 'medium',
      data: { formats: ['docx', 'xlsx', 'pdf'] },
    };

    const feedbackNode: GraphNode = {
      id: 'fb-001', label: 'User Feedback', type: 'feedback' as const, size: 'small',
      data: { rating: 4, comment: 'Great output quality' },
    };

    const nodes = [run, ...resources, ...gates, exportNode, feedbackNode];

    const edges: GraphEdge[] = [
      { id: 'e-input-1', source: run.id, target: 'res-001', label: 'reads', type: 'references' as const },
      { id: 'e-input-2', source: run.id, target: 'res-002', label: 'reads', type: 'references' as const },
      { id: 'e-input-3', source: run.id, target: 'res-003', label: 'loads', type: 'references' as const },
      { id: 'e-skill-1', source: run.id, target: 'skill-001', label: 'invokes', type: 'triggers' as const, animated: true },
      { id: 'e-skill-2', source: run.id, target: 'skill-002', label: 'invokes', type: 'triggers' as const, animated: true },
      { id: 'e-gate-1', source: run.id, target: 'gate-001', label: 'checked by', type: 'traces_to' as const },
      { id: 'e-gate-2', source: 'gate-001', target: 'gate-002', label: 'escalates', type: 'flows_to' as const },
      { id: 'e-export', source: 'gate-002', target: 'export-001', label: 'generates', type: 'generates' as const },
      { id: 'e-feedback', source: feedbackNode.id, target: exportNode.id, label: 'rates', type: 'feedback_on' as const, dashed: true },
    ];

    this.data = { nodes, edges, metadata: { title: this.title, layout: 'force' } };
  }

  onNodeClick(node: GraphNode): void {
    console.log('Run trace node:', node.id, node.type);
  }

  onNodeAction(ev: { action: string; node: GraphNode }): void {
    console.log('Run trace action:', ev.action, ev.node.id);
  }
}
