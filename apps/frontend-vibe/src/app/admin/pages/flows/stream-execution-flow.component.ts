import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FlowVizComponent } from '../../../shared/flow-viz/flow-viz.component';
import { OFFER_STREAM_FLOW } from '../../../shared/flow-viz/diagrams/offer-stream-flow';
import { FlowDiagram, FlowStep } from '../../../shared/flow-viz/flow-viz.models';

@Component({
  selector: 'app-stream-execution-flow',
  standalone: true,
  imports: [CommonModule, FlowVizComponent, RouterLink],
  template: `
    <div class="flow-page">
      <div class="flow-page-header">
        <a routerLink="/admin/flows" class="back-link"><i class="pi pi-arrow-left"></i> Flows</a>
        <div class="header-info">
          <h3>Offer Stream Process</h3>
          <span class="stream-badge" *ngIf="streamKey">Stream: {{ streamKey }}</span>
        </div>
        <span class="flow-step-indicator">{{ diagram.steps.length }} steps</span>
      </div>

      <div class="flow-container">
        <app-flow-viz
          [diagram]="diagram"
          (stepClick)="onStepClick($event)"
        ></app-flow-viz>
      </div>

      <div class="flow-detail-panel" *ngIf="selectedStep">
        <div class="detail-header">
          <h4>{{ selectedStep.label }}</h4>
          <button class="detail-close" (click)="selectedStep = null">&times;</button>
        </div>
        <div class="detail-body">
          <div class="detail-row">
            <span class="detail-label">Type</span>
            <span class="detail-value">{{ selectedStep.type }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Status</span>
            <span class="detail-value" [style.color]="statusColor(selectedStep.status)">{{ selectedStep.status }}</span>
          </div>
          <div class="detail-row" *ngIf="selectedStep.duration">
            <span class="detail-label">Duration</span>
            <span class="detail-value">{{ selectedStep.duration }}ms</span>
          </div>
          <div class="detail-row" *ngIf="selectedStep.description">
            <span class="detail-label">Description</span>
            <span class="detail-value">{{ selectedStep.description }}</span>
          </div>
          <div class="detail-section" *ngIf="selectedStep.metadata">
            <span class="detail-label">Metadata</span>
            <div class="detail-meta">
              <span class="meta-chip" *ngFor="let item of metadataEntries(selectedStep)">
                {{ item.key }}: {{ item.value }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .flow-page {
      display: flex;
      flex-direction: column;
      height: 100%;
      position: relative;
    }
    .flow-page-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 0.75rem;
      flex-shrink: 0;
    }
    .back-link {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.85rem;
      color: #1e66f5;
      text-decoration: none;
      padding: 0.35rem 0.6rem;
      border-radius: 6px;
      transition: background 0.15s;
    }
    .back-link:hover { background: rgba(137, 180, 250, 0.1); }
    .header-info { flex: 1; display: flex; align-items: center; gap: 0.75rem; }
    .header-info h3 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #4c4f69; }
    .stream-badge {
      font-size: 0.72rem;
      padding: 0.2rem 0.5rem;
      background: rgba(137, 180, 250, 0.15);
      color: #1e66f5;
      border-radius: 4px;
      font-weight: 600;
    }
    .flow-step-indicator {
      font-size: 0.8rem;
      color: #9ca0b0;
    }
    .flow-container {
      flex: 1;
      min-height: 400px;
      border-radius: 8px;
      overflow: hidden;
    }
    .flow-detail-panel {
      position: absolute;
      right: 0;
      top: 0;
      width: 320px;
      height: 100%;
      background: #e6e9ef;
      border-left: 1px solid #ccd0da;
      display: flex;
      flex-direction: column;
      z-index: 10;
      animation: slideIn 0.2s ease;
    }
    @keyframes slideIn {
      from { transform: translateX(20px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    .detail-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem;
      border-bottom: 1px solid #ccd0da;
    }
    .detail-header h4 { margin: 0; font-size: 0.95rem; font-weight: 600; color: #4c4f69; }
    .detail-close {
      background: none;
      border: none;
      color: #9ca0b0;
      font-size: 1.2rem;
      cursor: pointer;
      padding: 0;
      line-height: 1;
    }
    .detail-close:hover { color: #4c4f69; }
    .detail-body { flex: 1; padding: 1rem; overflow-y: auto; }
    .detail-row {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-bottom: 0.75rem;
    }
    .detail-label {
      font-size: 0.7rem;
      color: #9ca0b0;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-weight: 600;
    }
    .detail-value {
      font-size: 0.85rem;
      color: #4c4f69;
    }
    .detail-section {
      margin-top: 1rem;
    }
    .detail-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.35rem;
    }
    .meta-chip {
      font-size: 0.72rem;
      padding: 0.2rem 0.5rem;
      background: rgba(137, 180, 250, 0.1);
      border: 1px solid rgba(137, 180, 250, 0.2);
      border-radius: 4px;
      color: #9ca0b0;
    }
  `],
})
export class StreamExecutionFlowComponent implements OnInit {
  streamKey = '';
  diagram: FlowDiagram = OFFER_STREAM_FLOW;
  selectedStep: FlowStep | null = null;

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.params.subscribe((params) => {
      this.streamKey = params['key'] || 'strategic';
      this.diagram = {
        ...OFFER_STREAM_FLOW,
        steps: OFFER_STREAM_FLOW.steps.map((s) => ({
          ...s,
          timestamp: new Date(),
        })),
      };
    });
  }

  onStepClick(step: FlowStep): void {
    this.selectedStep = step;
  }

  metadataEntries(step: FlowStep): { key: string; value: string }[] {
    if (!step.metadata) return [];
    return Object.entries(step.metadata).map(([k, v]) => ({
      key: k,
      value: typeof v === 'object' ? JSON.stringify(v) : String(v),
    }));
  }

  statusColor(status: string): string {
    const colors: Record<string, string> = {
      pending: '#8c8fa1', running: '#1e66f5', completed: '#40a02b',
      failed: '#d20f39', approved: '#40a02b', rejected: '#d20f39',
    };
    return colors[status] || '#8c8fa1';
  }
}
