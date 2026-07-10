import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { RetryButtonComponent } from '../../shared/error-handling/retry-button.component';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [CommonModule, RetryButtonComponent],
  template: `
    <div class="error-page">
      <i class="pi pi-exclamation-circle error-page__icon"></i>
      <h1>Something went wrong</h1>
      <p class="error-page__message">{{ errorMessage }}</p>
      <p *ngIf="correlationId" class="error-page__ref">Reference: {{ correlationId }}</p>
      <div class="error-page__actions">
        <button class="btn btn--primary" (click)="goHome()">Go Home</button>
        <app-retry-button (retry)="retry()" />
      </div>
    </div>
  `,
  styles: [`
    .error-page {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      min-height: 60vh;
      padding: 2rem;
    }
    .error-page__icon {
      font-size: 4rem;
      color: #d20f39;
      margin-bottom: 1rem;
    }
    .error-page h1 {
      margin: 0 0 0.5rem;
      font-size: 1.5rem;
      font-weight: 700;
      color: #4c4f69;
    }
    .error-page__message {
      margin: 0 0 0.5rem;
      color: #9ca0b0;
      font-size: 1rem;
      max-width: 400px;
    }
    .error-page__ref {
      margin: 0 0 1.5rem;
      font-size: 0.8rem;
      color: #9ca0b0;
      font-family: monospace;
    }
    .error-page__actions {
      display: flex;
      gap: 0.75rem;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.6rem 1.2rem;
      border-radius: 6px;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.15s;
    }
    .btn--primary {
      background: #1e66f5;
      color: #eff1f5;
    }
    .btn--primary:hover {
      background: #74c7ec;
    }
  `],
})
export class ErrorPageComponent {
  @Input() errorMessage = 'An unexpected error occurred. Please try again.';
  @Input() correlationId: string | undefined;
  @Input() retry = (() => window.location.reload()) as () => void;

  constructor(private router: Router) {}

  goHome(): void {
    this.router.navigate(['/']);
  }
}
