import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphSelection, GraphNode, GraphEdge } from './graph-viz.models';

@Component({
  selector: 'app-graph-info-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="graph-info-panel" *ngIf="selection" (click)="$event.stopPropagation()">
      <div class="panel-header">
        <h4>{{ selection.type === 'node' ? getNodeLabel() : getEdgeLabel() }}</h4>
        <button (click)="close.emit()"><i class="pi pi-times"></i></button>
      </div>
      <div class="panel-body">
        <div class="prop">
          <span class="prop-label">Type:</span>
          <span class="prop-value">{{ selection.type === 'node' ? nodeData?.type : edgeData?.type || 'edge' }}</span>
        </div>
        <div class="prop">
          <span class="prop-label">ID:</span>
          <span class="prop-value"><code>{{ selection.id }}</code></span>
        </div>
        <ng-container *ngIf="selection.type === 'node' && nodeData?.group">
          <div class="prop">
            <span class="prop-label">Group:</span>
            <span class="prop-value">{{ nodeData?.group }}</span>
          </div>
        </ng-container>
        <ng-container *ngIf="selection.type === 'edge'">
          <div class="prop">
            <span class="prop-label">From:</span>
            <span class="prop-value">{{ edgeData?.source }}</span>
          </div>
          <div class="prop">
            <span class="prop-label">To:</span>
            <span class="prop-value">{{ edgeData?.target }}</span>
          </div>
        </ng-container>
        <ng-container *ngIf="nodeData?.data">
          <div class="prop" *ngFor="let entry of extraProps">
            <span class="prop-label">{{ entry.key }}:</span>
            <span class="prop-value">{{ entry.value }}</span>
          </div>
        </ng-container>
      </div>
      <div class="panel-actions" *ngIf="selection.type === 'node'">
        <button (click)="focusNode.emit(nodeData!)"><i class="pi pi-search-plus"></i> Focus</button>
        <button (click)="traceNode.emit(nodeData!)"><i class="pi pi-arrow-right"></i> Trace</button>
        <button (click)="feedbackNode.emit(nodeData!)"><i class="pi pi-comment"></i> Feedback</button>
      </div>
    </div>
  `,
})
export class GraphInfoPanelComponent {
  @Input() selection: GraphSelection | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() focusNode = new EventEmitter<GraphNode>();
  @Output() traceNode = new EventEmitter<GraphNode>();
  @Output() feedbackNode = new EventEmitter<GraphNode>();

  get nodeData(): GraphNode | null { return this.selection?.type === 'node' ? this.selection.data as GraphNode : null; }
  get edgeData(): GraphEdge | null { return this.selection?.type === 'edge' ? this.selection.data as GraphEdge : null; }

  get extraProps(): { key: string; value: any }[] {
    const d = this.nodeData?.data;
    if (!d || typeof d !== 'object') return [];
    return Object.entries(d).slice(0, 5).map(([key, value]) => ({
      key, value: typeof value === 'object' ? JSON.stringify(value).slice(0, 60) : value,
    }));
  }

  getNodeLabel(): string {
    return this.nodeData?.label || this.nodeData?.id || '';
  }

  getEdgeLabel(): string {
    return this.edgeData?.label || `${this.edgeData?.source} → ${this.edgeData?.target}`;
  }
}
