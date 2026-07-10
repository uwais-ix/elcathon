import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlowStep, FlowStepType } from './flow-viz.models';

@Component({
  selector: 'app-flow-step',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="flow-step-card"
      [class.selected]="selected"
      [class.status-pending]="step.status === 'pending'"
      [class.status-running]="step.status === 'running'"
      [class.status-completed]="step.status === 'completed'"
      [class.status-failed]="step.status === 'failed'"
      [class.status-skipped]="step.status === 'skipped'"
      [class.status-warning]="step.status === 'warning'"
      [class.status-approved]="step.status === 'approved'"
      [class.status-rejected]="step.status === 'rejected'"
      (click)="onClick()"
    >
      <div class="step-icon" [class]="'step-icon-' + step.type">
        <i [class]="step.icon || defaultIcon"></i>
      </div>

      <div class="step-body">
        <div class="step-label">{{ step.label }}</div>
        <div class="step-meta">
          <span class="step-status-dot"></span>
          <span class="step-duration" *ngIf="step.duration != null">{{ formatDuration(step.duration) }}</span>
          <span class="step-duration" *ngIf="step.status === 'running'">running…</span>
        </div>
      </div>

      <i class="pi pi-chevron-down" style="font-size: 0.7rem; color: var(--flow-text-dim); opacity: 0.5"
        *ngIf="step.subSteps?.length"></i>
    </div>

    <div class="flow-step-detail" *ngIf="expanded && step.description">
      <p class="step-description">{{ step.description }}</p>
      <div class="step-metadata" *ngIf="step.metadata">
        <span class="meta-tag" *ngFor="let item of metadataEntries">
          <span style="font-weight: 600">{{ item.key }}:</span>
          {{ item.value }}
        </span>
      </div>
    </div>

    <div class="flow-substeps" *ngIf="expanded && step.subSteps?.length">
      <div class="substep-item" *ngFor="let sub of step.subSteps">
        <span class="substep-bullet" [style.background]="statusColor(sub.status)"></span>
        <span>{{ sub.label }}</span>
        <span style="margin-left: auto; font-size: 0.7rem; color: var(--flow-text-dim)" *ngIf="sub.duration">
          {{ formatDuration(sub.duration) }}
        </span>
      </div>
    </div>
  `,
  styleUrls: ['./styles/_flow-steps.scss'],
})
export class FlowStepComponent {
  @Input() step!: FlowStep;
  @Input() selected = false;
  @Input() expanded = false;
  @Output() stepClick = new EventEmitter<FlowStep>();

  get defaultIcon(): string {
    const map: Record<FlowStepType, string> = {
      input: 'pi pi-arrow-right',
      process: 'pi pi-cog',
      transform: 'pi pi-refresh',
      analyze: 'pi pi-search',
      gate: 'pi pi-shield',
      approval: 'pi pi-check-circle',
      export: 'pi pi-download',
      notification: 'pi pi-bell',
      api_call: 'pi pi-cloud',
      database: 'pi pi-database',
      ai_skill: 'pi pi-bolt',
      render: 'pi pi-eye',
      storage: 'pi pi-box',
      decision: 'pi pi-question-circle',
      start: 'pi pi-play',
      end: 'pi pi-stop',
    };
    return map[this.step.type] || 'pi pi-circle';
  }

  get metadataEntries(): { key: string; value: string }[] {
    if (!this.step.metadata) return [];
    return Object.entries(this.step.metadata).map(([key, val]) => ({
      key,
      value: typeof val === 'object' ? JSON.stringify(val) : String(val),
    }));
  }

  statusColor(status: string): string {
    const colors: Record<string, string> = {
      pending: '#8c8fa1', running: '#1e66f5', completed: '#40a02b',
      failed: '#d20f39', skipped: '#8c8fa1', warning: '#df8e1d',
      approved: '#40a02b', rejected: '#d20f39',
    };
    return colors[status] || '#8c8fa1';
  }

  formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  }

  onClick(): void {
    this.stepClick.emit(this.step);
  }
}
