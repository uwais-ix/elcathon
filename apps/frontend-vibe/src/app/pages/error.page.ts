import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { ApiService } from '../core/api.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <section class="panel error-page" role="alert">
        <div class="error-icon" aria-hidden="true"><i class="pi" [class.pi-lock]="code === 'ACCESS_DENIED'" [class.pi-exclamation-triangle]="code !== 'ACCESS_DENIED'"></i></div>
        <div>
          <h1>{{ title }}</h1>
          <p>{{ message }}</p>
          @if (correlationId) { <p class="technical">Correlation {{ correlationId }}</p> }
          @if (recoveryFailed()) { <p class="notice danger">Recovery probe failed. The service remains unavailable.</p> }
          @if (recovered()) { <p class="notice">Service access is available again.</p> }
          <div class="page-actions">
            <a class="button secondary" routerLink="/streams">Return to streams</a>
            <button type="button" class="button" [disabled]="recovering()" (click)="recover()">
              @if (recovering()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Checking access }
              @else { <i class="pi pi-refresh" aria-hidden="true"></i> Check access }
            </button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .error-page { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1.25rem; max-width: 48rem; margin: 4rem auto; }
    .error-icon { display: grid; place-items: center; width: 3rem; aspect-ratio: 1; border-radius: 6px; background: var(--danger-soft); color: var(--danger-text); font-size: 1.25rem; }
    p { color: var(--text-muted); }
    @media (max-width: 560px) { .error-page { grid-template-columns: 1fr; margin-top: 1rem; } }
  `,
})
export class ErrorPage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly code = this.route.snapshot.queryParamMap.get('code') ?? history.state?.code ?? 'NO_ERROR_CONTEXT';
  readonly correlationId = this.route.snapshot.queryParamMap.get('correlationId') ?? history.state?.correlationId ?? null;
  readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/streams';
  readonly recovering = signal(false);
  readonly recovered = signal(false);
  readonly recoveryFailed = signal(false);

  get title(): string {
    if (this.code === 'ACCESS_DENIED') return 'Access denied';
    if (this.code === 'NO_ERROR_CONTEXT') return 'No active error';
    return 'Service unavailable';
  }
  get message(): string {
    if (this.code === 'ACCESS_DENIED') return 'Your current role cannot access this page or action.';
    if (this.code === 'NO_ERROR_CONTEXT') return 'There is no retained navigation or bootstrap failure to display.';
    return history.state?.message ?? 'The application could not complete the requested navigation or bootstrap operation.';
  }

  async recover(): Promise<void> {
    if (this.recovering()) return;
    this.recovering.set(true);
    this.recovered.set(false);
    this.recoveryFailed.set(false);
    try {
      await this.api.request(this.api.client.GET('/api/v1/session'));
      this.recovered.set(true);
      if (this.code !== 'NO_ERROR_CONTEXT') await this.router.navigateByUrl(this.returnUrl);
    } catch {
      this.recoveryFailed.set(true);
    } finally {
      this.recovering.set(false);
    }
  }
}
