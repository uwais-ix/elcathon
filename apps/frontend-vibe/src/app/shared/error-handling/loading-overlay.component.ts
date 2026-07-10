import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, timer } from 'rxjs';
import { ErrorService } from './error.service';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (loading) {
      <div class="loading-overlay">
        <div class="loading-spinner"></div>
        <p class="loading-text">Loading...</p>
      </div>
    }
  `,
  styles: [`
    .loading-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 9998;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: rgba(239, 241, 245, 0.7);
      backdrop-filter: blur(2px);
      animation: fadeIn 0.2s ease;
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .loading-spinner {
      width: 40px;
      height: 40px;
      border: 3px solid #ccd0da;
      border-top-color: #1e66f5;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .loading-text {
      margin-top: 1rem;
      color: #9ca0b0;
      font-size: 0.875rem;
    }
  `],
})
export class LoadingOverlayComponent implements OnInit, OnDestroy {
  loading = false;
  private subs: Subscription[] = [];

  constructor(private errorService: ErrorService) {}

  ngOnInit(): void {
    this.subs.push(
      this.errorService.loading$.subscribe((l) => {
        this.loading = l;
        if (l) {
          // Safety timeout: auto-hide loading after 15 seconds
          timer(15000).subscribe(() => {
            if (this.loading) {
              this.loading = false;
              this.errorService.requestFinished();
            }
          });
        }
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }
}
