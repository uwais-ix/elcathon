import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphVizComponent } from '../graph-viz.component';
import { GraphData, GraphNode, GraphEdge } from '../graph-viz.models';

@Component({
  selector: 'app-feedback-network-graph',
  standalone: true,
  imports: [CommonModule, GraphVizComponent],
  templateUrl: './feedback-network-graph.component.html',
  styles: [`
    .graph-page { height: 100%; display: flex; flex-direction: column; }
    .graph-page-header {
      display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem;
    }
    .graph-page-header h3 { margin: 0; font-size: 1.1rem; font-weight: 600; }
    .graph-subtitle { font-size: 0.8rem; color: #9ca0b0; }
    .graph-control-bar {
      display: flex; align-items: center; gap: 0.75rem;
      margin-bottom: 0.75rem; padding: 0.5rem 0.75rem;
      background: #e6e9ef; border-radius: 6px; border: 1px solid #ccd0da;
    }
    .filter-label { display: flex; align-items: center; gap: 0.5rem; font-size: 0.8rem; color: #9ca0b0; }
    .filter-select {
      background: transparent; border: 1px solid #ccd0da; color: #4c4f69;
      border-radius: 4px; padding: 0.25rem 0.5rem; font-size: 0.8rem;
    }
    .feedback-stats { margin-left: auto; font-size: 0.75rem; color: #9ca0b0; }
    .graph-container { flex: 1; min-height: 500px; border-radius: 8px; overflow: hidden; }
  `],
})
export class FeedbackNetworkGraphComponent implements OnInit {
  @Input() title = 'Feedback Network Graph';
  @Input() showControls = true;

  allData: GraphData = { nodes: [], edges: [] };
  filteredData: GraphData = { nodes: [], edges: [] };
  filterRating = '0';
  visibleFeedback = 0;

  ngOnInit(): void {
    this.buildGraph();
  }

  private buildGraph(): void {
    const users: GraphNode[] = [
      { id: 'user-001', label: 'Alice (Admin)', type: 'user' as const, data: { role: 'admin', feedbackCount: 12 } },
      { id: 'user-002', label: 'Bob (Operator)', type: 'user' as const, data: { role: 'operator', feedbackCount: 8 } },
      { id: 'user-003', label: 'Carol (Viewer)', type: 'user' as const, data: { role: 'viewer', feedbackCount: 3 } },
      { id: 'user-004', label: 'Dave (Admin)', type: 'user' as const, data: { role: 'admin', feedbackCount: 15 } },
    ];

    const artifacts: GraphNode[] = [
      { id: 'art-001', label: 'Cover Letter v2', type: 'artifact' as const, group: 'eval', data: { runs: 45 } },
      { id: 'art-002', label: 'Eval Matrix', type: 'artifact' as const, group: 'eval', data: { runs: 38 } },
      { id: 'art-003', label: 'Quote v3', type: 'artifact' as const, group: 'quote', data: { runs: 52 } },
    ];

    const suggestions: GraphNode[] = [
      { id: 'sg-001', label: 'Add section on pricing', type: 'suggestion' as const, data: { status: 'accepted' } },
      { id: 'sg-002', label: 'Improve formatting', type: 'suggestion' as const, data: { status: 'pending' } },
    ];

    const feedbacks: GraphNode[] = [
      { id: 'fb-001', label: 'Rating: 5/5', type: 'feedback' as const, data: { rating: 5, comment: 'Excellent quality', type: 'praise' } },
      { id: 'fb-002', label: 'Rating: 4/5', type: 'feedback' as const, data: { rating: 4, comment: 'Good but needs more detail', type: 'improvement' } },
      { id: 'fb-003', label: 'Rating: 3/5', type: 'feedback' as const, data: { rating: 3, comment: 'Average output', type: 'neutral' } },
      { id: 'fb-004', label: 'Rating: 5/5', type: 'feedback' as const, data: { rating: 5, type: 'praise' } },
      { id: 'fb-005', label: 'Rating: 2/5', type: 'feedback' as const, data: { rating: 2, comment: 'Missing key requirements', type: 'issue' } },
    ];

    const nodes = [...users, ...artifacts, ...suggestions, ...feedbacks];

    const edges: GraphEdge[] = [
      { id: 'r-u1-f1', source: 'user-001', target: 'fb-001', label: 'gave', type: 'creates' as const },
      { id: 'r-u1-f2', source: 'user-001', target: 'fb-002', label: 'gave', type: 'creates' as const },
      { id: 'r-u2-f3', source: 'user-002', target: 'fb-003', label: 'gave', type: 'creates' as const },
      { id: 'r-u2-f4', source: 'user-002', target: 'fb-004', label: 'gave', type: 'creates' as const },
      { id: 'r-u3-f5', source: 'user-003', target: 'fb-005', label: 'gave', type: 'creates' as const },
      { id: 'r-u4-f2', source: 'user-004', target: 'fb-002', label: 'also agreed', type: 'references' as const, dashed: true },

      { id: 'r-f1-a1', source: 'fb-001', target: 'art-001', label: 'about', type: 'feedback_on' as const },
      { id: 'r-f2-a2', source: 'fb-002', target: 'art-002', label: 'about', type: 'feedback_on' as const },
      { id: 'r-f3-a3', source: 'fb-003', target: 'art-003', label: 'about', type: 'feedback_on' as const },
      { id: 'r-f4-a1', source: 'fb-004', target: 'art-001', label: 'about', type: 'feedback_on' as const },
      { id: 'r-f5-a3', source: 'fb-005', target: 'art-003', label: 'about', type: 'feedback_on' as const },

      { id: 'r-sg1-a1', source: 'sg-001', target: 'art-001', label: 'improves', type: 'traces_to' as const },
      { id: 'r-sg2-a2', source: 'sg-002', target: 'art-002', label: 'improves', type: 'traces_to' as const },

      { id: 'r-u1-sg1', source: 'user-001', target: 'sg-001', label: 'suggested', type: 'creates' as const },
      { id: 'r-u2-sg2', source: 'user-002', target: 'sg-002', label: 'suggested', type: 'creates' as const },
    ];

    this.allData = { nodes, edges, metadata: { title: this.title, layout: 'radial' } };
    this.applyFilter();
  }

  applyFilter(): void {
    const minRating = parseInt(this.filterRating, 10);
    if (minRating === 0) {
      this.filteredData = this.allData;
    } else {
      const validFeedbackIds = new Set(
        this.allData.nodes
          .filter((n) => n.type === 'feedback' && (n.data?.rating || 0) >= minRating)
          .map((n) => n.id)
      );
      const connectedIds = new Set<string>();
      this.allData.edges.forEach((e) => {
        if (validFeedbackIds.has(e.source) || validFeedbackIds.has(e.target)) {
          connectedIds.add(e.source);
          connectedIds.add(e.target);
        }
      });
      this.filteredData = {
        nodes: this.allData.nodes.filter((n) => connectedIds.has(n.id)),
        edges: this.allData.edges.filter((e) => connectedIds.has(e.source) && connectedIds.has(e.target)),
      };
    }
    this.visibleFeedback = this.filteredData.nodes.filter((n) => n.type === 'feedback').length;
  }

  onFilterChange(value: string): void {
    this.filterRating = value;
    this.applyFilter();
  }

  onNodeAction(ev: { action: string; node: GraphNode }): void {
    console.log('Feedback network action:', ev.action, ev.node.id, ev.node.type);
  }
}
