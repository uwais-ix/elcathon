import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { ApiFailure } from '../core/api.service';

@Component({
  selector: 'app-page-feedback',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div class="feedback loading" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <span>{{ loadingLabel() }}</span>
      </div>
    }
    @if (error(); as problem) {
      <section class="feedback error" role="alert">
        <div>
          <strong>{{ problem.message }}</strong>
          @if (problem.recovery) { <p>{{ problem.recovery }}</p> }
          @if (problem.correlationId) {
            <p class="technical">Correlation {{ problem.correlationId }}</p>
          }
          @if (problem.violations.length) {
            <ul>
              @for (violation of problem.violations; track violation.field) {
                <li><strong>{{ violation.field }}:</strong> {{ violation.message }}</li>
              }
            </ul>
          }
        </div>
        <button type="button" class="button secondary" (click)="retry.emit()">
          <i class="pi pi-refresh" aria-hidden="true"></i>
          Retry
        </button>
      </section>
    }
  `,
  styles: `
    .feedback { min-height: 4rem; border: 1px solid var(--border); border-radius: 6px; }
    .loading { display: flex; align-items: center; gap: 0.75rem; padding: 1rem; color: var(--text-muted); }
    .error { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; padding: 1rem; border-color: var(--danger-border); background: var(--danger-soft); }
    p { margin: 0.35rem 0 0; }
    ul { margin: 0.5rem 0 0; padding-left: 1.2rem; }
    .technical { font-family: var(--font-mono); font-size: 0.78rem; color: var(--text-muted); }
    .spinner { width: 1.1rem; aspect-ratio: 1; border: 2px solid var(--border-strong); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class PageFeedbackComponent {
  readonly loading = input(false);
  readonly loadingLabel = input('Loading');
  readonly error = input<ApiFailure | null>(null);
  readonly retry = output<void>();
}
