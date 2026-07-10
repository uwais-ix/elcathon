import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, timer } from 'rxjs';
import { ErrorService, AppError } from './error.service';

@Component({
  selector: 'app-error-banner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div *ngIf="error" class="error-banner" [class.error-banner--error]="severity === 'error'" [class.error-banner--warn]="severity === 'warn'">
      <div class="error-banner__content">
        <span class="error-banner__icon">
          <i [class]="severity === 'error' ? 'pi pi-times-circle' : 'pi pi-exclamation-triangle'"></i>
        </span>
        <div class="error-banner__text">
          <strong>{{ error.status ? 'Error ' + error.status : 'Error' }}</strong>: {{ error.message }}
          <small *ngIf="error.correlationId">Ref: {{ error.correlationId }}</small>
        </div>
      </div>
      <button class="error-banner__close" (click)="dismiss()">&times;</button>
    </div>
  `,
  styles: [`
    .error-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.75rem 1rem;
      animation: slideDown 0.3s ease;
      font-size: 0.875rem;
    }
    @keyframes slideDown {
      from { transform: translateY(-100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .error-banner--error {
      background: #d20f39;
      color: #eff1f5;
    }
    .error-banner--warn {
      background: #df8e1d;
      color: #eff1f5;
    }
    .error-banner--error small { color: rgba(30,30,46,0.7); }
    .error-banner--warn small { color: rgba(30,30,46,0.7); }
    .error-banner__content {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex: 1;
    }
    .error-banner__icon { font-size: 1.25rem; flex-shrink: 0; }
    .error-banner__text { flex: 1; }
    .error-banner__text strong { font-weight: 700; }
    .error-banner__text small {
      display: block;
      font-size: 0.75rem;
      margin-top: 0.125rem;
    }
    .error-banner__close {
      background: none;
      border: none;
      font-size: 1.5rem;
      cursor: pointer;
      color: inherit;
      padding: 0 0.25rem;
      line-height: 1;
      opacity: 0.7;
      flex-shrink: 0;
    }
    .error-banner__close:hover { opacity: 1; }
  `],
})
export class ErrorBannerComponent implements OnInit, OnDestroy {
  error: AppError | null = null;
  severity: 'error' | 'warn' = 'error';
  private subs: Subscription[] = [];

  constructor(private errorService: ErrorService) {}

  ngOnInit(): void {
    this.subs.push(
      this.errorService.error$.subscribe((err) => {
        this.error = err;
        this.severity = (err?.status && err.status < 500) ? 'warn' : 'error';
        if (err) {
          timer(10000).subscribe(() => this.errorService.clearError());
        }
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  dismiss(): void {
    this.errorService.clearError();
  }
}
