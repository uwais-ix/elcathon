import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-retry-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button class="retry-btn" (click)="retry.emit()">
      <i class="pi pi-refresh"></i> Retry
    </button>
  `,
  styles: [`
    .retry-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      background: transparent;
      border: 1px solid #89b4fa;
      color: #89b4fa;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .retry-btn:hover {
      background: rgba(137, 180, 250, 0.1);
    }
  `],
})
export class RetryButtonComponent {
  @Output() retry = new EventEmitter<void>();
}
