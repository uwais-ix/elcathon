import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StreamDepsGraphComponent } from '../../../shared/graph-viz/views/stream-deps-graph.component';
import { RunTraceGraphComponent } from '../../../shared/graph-viz/views/run-trace-graph.component';
import { FeedbackNetworkGraphComponent } from '../../../shared/graph-viz/views/feedback-network-graph.component';

@Component({
  selector: 'app-admin-graph-page',
  standalone: true,
  imports: [
    CommonModule,
    StreamDepsGraphComponent,
    RunTraceGraphComponent,
    FeedbackNetworkGraphComponent,
  ],
  template: `
    <div class="graph-page-container">
      <div class="page-header">
        <h2>Graph Visualizations</h2>
        <nav class="graph-tabs">
          <button
            *ngFor="let tab of tabs"
            class="tab-btn"
            [class.active]="activeTab === tab.id"
            (click)="activeTab = tab.id"
          >
            <i [class]="tab.icon"></i>
            {{ tab.label }}
          </button>
        </nav>
      </div>

      <div class="graph-viewport" [style.display]="activeTab === 'streams' ? 'block' : 'none'">
        <app-stream-deps-graph />
      </div>
      <div class="graph-viewport" [style.display]="activeTab === 'runs' ? 'block' : 'none'">
        <app-run-trace-graph />
      </div>
      <div class="graph-viewport" [style.display]="activeTab === 'feedback' ? 'block' : 'none'">
        <app-feedback-network-graph />
      </div>
    </div>
  `,
  styles: [`
    .graph-page-container { height: 100%; display: flex; flex-direction: column; }
    .page-header { margin-bottom: 1rem; }
    .page-header h2 { margin: 0 0 0.75rem; font-weight: 600; font-size: 1.5rem; }
    .graph-tabs { display: flex; gap: 0.25rem; }
    .tab-btn {
      display: flex; align-items: center; gap: 0.4rem;
      padding: 0.5rem 1rem; border: 1px solid #313244;
      background: transparent; color: #a6adc8; border-radius: 6px;
      font-size: 0.85rem; cursor: pointer; transition: all 0.15s ease;
    }
    .tab-btn:hover { background: rgba(137, 180, 250, 0.1); color: #cdd6f4; }
    .tab-btn.active {
      background: rgba(137, 180, 250, 0.15); border-color: #89b4fa; color: #89b4fa;
    }
    .graph-viewport {
      flex: 1; min-height: 0;
      border-radius: 8px; overflow: hidden;
    }
  `],
})
export class AdminGraphPageComponent {
  activeTab = 'streams';
  tabs = [
    { id: 'streams', label: 'Stream Dependencies', icon: 'pi pi-sitemap' },
    { id: 'runs', label: 'Run Traceability', icon: 'pi pi-arrow-right' },
    { id: 'feedback', label: 'Feedback Network', icon: 'pi pi-comments' },
  ];
}
