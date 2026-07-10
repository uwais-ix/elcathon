import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlowDiagram, FlowMetrics } from './flow-viz.models';

@Component({
  selector: 'app-flow-metrics',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flow-metrics-bar">
      <div class="metric-item">
        <i class="metric-icon pi pi-chart-bar"></i>
        <span class="metric-value metric-value-blue">{{ metrics.totalSteps }}</span>
        <span class="metric-label">Steps</span>
      </div>

      <div class="metric-divider"></div>

      <div class="metric-item">
        <i class="metric-icon pi pi-check-circle" style="color: #40a02b"></i>
        <span class="metric-value metric-value-green">{{ metrics.completedSteps }}</span>
        <span class="metric-label">Done</span>
      </div>

      <div class="metric-divider"></div>

      <div class="metric-item" *ngIf="metrics.failedSteps > 0">
        <i class="metric-icon pi pi-exclamation-circle" style="color: #d20f39"></i>
        <span class="metric-value metric-value-red">{{ metrics.failedSteps }}</span>
        <span class="metric-label">Failed</span>
      </div>

      <div class="metric-divider" *ngIf="metrics.failedSteps > 0"></div>

      <div class="metric-item">
        <i class="metric-icon pi pi-clock" style="color: #df8e1d"></i>
        <span class="metric-value metric-value-yellow">{{ formatDuration(metrics.averageDuration) }}</span>
        <span class="metric-label">Avg</span>
      </div>

      <div class="metric-divider"></div>

      <div class="metric-item metric-progress">
        <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
          <span class="metric-label">Progress</span>
          <span class="metric-value" style="font-size: 0.8rem">{{ completionPercent }}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" [style.width.%]="completionPercent"></div>
        </div>
      </div>

      <div class="metric-divider"></div>

      <div class="metric-item" *ngIf="metrics.lastRun">
        <i class="metric-icon pi pi-calendar"></i>
        <span class="metric-label">{{ metrics.lastRun | date:'short' }}</span>
      </div>
    </div>
  `,
  styles: [`:host { display: block; }`],
  styleUrls: ['./styles/_flow-metrics.scss'],
})
export class FlowMetricsComponent implements OnChanges {
  @Input() diagram!: FlowDiagram;
  metrics: FlowMetrics = { totalSteps: 0, completedSteps: 0, failedSteps: 0, averageDuration: 0 };
  completionPercent = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['diagram']) this.computeMetrics();
  }

  private computeMetrics(): void {
    if (!this.diagram) return;
    const steps = this.diagram.steps;
    const completed = steps.filter((s) => s.status === 'completed' || s.status === 'approved').length;
    const failed = steps.filter((s) => s.status === 'failed' || s.status === 'rejected').length;
    const withDuration = steps.filter((s) => s.duration != null);
    const avg = withDuration.length
      ? Math.round(withDuration.reduce((sum, s) => sum + (s.duration || 0), 0) / withDuration.length)
      : 0;

    this.metrics = {
      totalSteps: steps.length,
      completedSteps: completed,
      failedSteps: failed,
      averageDuration: avg,
      lastRun: steps
        .map((s) => s.timestamp)
        .filter((d): d is Date => d != null)
        .sort((a, b) => b.getTime() - a.getTime())[0],
    };
    this.completionPercent = steps.length ? Math.round((completed / steps.length) * 100) : 0;
  }

  formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  }
}
