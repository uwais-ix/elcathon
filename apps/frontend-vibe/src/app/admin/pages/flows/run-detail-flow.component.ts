import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FlowVizComponent } from '../../../shared/flow-viz/flow-viz.component';
import { RUN_EXECUTION_FLOW } from '../../../shared/flow-viz/diagrams/run-execution-flow';
import { FlowDiagram, FlowStep } from '../../../shared/flow-viz/flow-viz.models';

@Component({
  selector: 'app-run-detail-flow',
  standalone: true,
  imports: [CommonModule, FlowVizComponent, RouterLink],
  template: `
    <div class="flow-page">
      <div class="flow-page-header">
        <a routerLink="/admin/flows" class="back-link"><i class="pi pi-arrow-left"></i> Flows</a>
        <div class="header-info">
          <h3>Run Execution Flow</h3>
          <span class="run-badge" *ngIf="runId">Run: {{ runId }}</span>
        </div>
        <span class="status-badge" [class.running]="isRunning" [class.completed]="!isRunning">
          {{ isRunning ? 'Running' : 'Completed' }}
        </span>
      </div>

      <div class="flow-container">
        <app-flow-viz
          [diagram]="diagram"
          [showMetrics]="false"
          (stepClick)="onStepClick($event)"
        ></app-flow-viz>
      </div>
    </div>
  `,
  styles: [`
    .flow-page { display: flex; flex-direction: column; height: 100%; }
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
    .run-badge {
      font-size: 0.72rem;
      padding: 0.2rem 0.5rem;
      background: rgba(166, 227, 161, 0.15);
      color: #40a02b;
      border-radius: 4px;
      font-weight: 600;
    }
    .status-badge {
      font-size: 0.72rem;
      padding: 0.25rem 0.6rem;
      border-radius: 4px;
      font-weight: 600;
    }
    .status-badge.running {
      background: rgba(137, 180, 250, 0.15);
      color: #1e66f5;
      animation: pulse-badge 1.5s ease-in-out infinite;
    }
    .status-badge.completed {
      background: rgba(166, 227, 161, 0.15);
      color: #40a02b;
    }
    @keyframes pulse-badge {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }
    .flow-container { flex: 1; min-height: 400px; border-radius: 8px; overflow: hidden; }
  `],
})
export class RunDetailFlowComponent implements OnInit {
  runId = '';
  isRunning = true;
  diagram: FlowDiagram = RUN_EXECUTION_FLOW;

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.params.subscribe((params) => {
      this.runId = params['id'] || 'unknown';
      const runNumber = parseInt(this.runId.replace(/\D/g, ''), 10) || 0;
      this.isRunning = runNumber % 2 === 0;
      this.diagram = {
        ...RUN_EXECUTION_FLOW,
        name: `Run Execution — ${this.runId}`,
        steps: RUN_EXECUTION_FLOW.steps.map((s, i) => ({
          ...s,
          status: this.isRunning
            ? (i < 3 ? 'completed' as const : i === 3 ? 'running' as const : 'pending' as const)
            : 'completed' as const,
          timestamp: new Date(Date.now() - (RUN_EXECUTION_FLOW.steps.length - i) * 60000),
        })),
      };
    });
  }

  onStepClick(step: FlowStep): void {
    console.log('Run flow step click:', step.id, step.label);
  }
}
