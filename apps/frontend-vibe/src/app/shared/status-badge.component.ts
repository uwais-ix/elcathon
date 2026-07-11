import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="status" [attr.data-status]="value()">{{ displayLabel() }}</span>`,
  styles: `
    .status {
      display: inline-flex;
      align-items: center;
      min-height: 1.65rem;
      padding: 0.2rem 0.55rem;
      border: 1px solid var(--border-strong);
      border-radius: 999px;
      background: var(--surface-raised);
      color: var(--text-muted);
      font-size: 0.75rem;
      font-weight: 700;
      line-height: 1;
      white-space: nowrap;
    }
    [data-status='SUCCEEDED'], [data-status='PASS'], [data-status='APPROVED'],
    [data-status='AVAILABLE'], [data-status='PUBLISHED'], [data-status='COMPLETE'],
    [data-status='ACTIVE'], [data-status='SUPPORTED'] {
      border-color: var(--success-border);
      background: var(--success-soft);
      color: var(--success-text);
    }
    [data-status='FAILED'], [data-status='FAIL'], [data-status='ERROR'],
    [data-status='REJECTED'], [data-status='UNSUPPORTED'] {
      border-color: var(--danger-border);
      background: var(--danger-soft);
      color: var(--danger-text);
    }
    [data-status='RUNNING'], [data-status='PROCESSING'], [data-status='GENERATING'],
    [data-status='EXPORTING'], [data-status='WARNING'], [data-status='PARTIAL'] {
      border-color: var(--warning-border);
      background: var(--warning-soft);
      color: var(--warning-text);
    }
  `,
})
export class StatusBadgeComponent {
  readonly value = input.required<string>();
  readonly label = input<string>();

  displayLabel(): string {
    if (this.label()) return this.label()!;
    const value = this.value();
    if (!value.includes('_')) return value;
    const lower = value.toLowerCase().replaceAll('_', ' ');
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
}
