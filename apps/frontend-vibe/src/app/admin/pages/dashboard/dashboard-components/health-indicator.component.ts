import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-health-indicator',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="health-card">
      <h3 class="health-title">System Health</h3>
      <div class="health-list">
        <div *ngFor="let svc of services" class="health-item">
          <span class="health-dot" [class]="svc.status"></span>
          <span class="health-name">{{ svc.name }}</span>
          <span class="health-status" [class]="svc.status">{{ svc.statusText }}</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .health-card {
      background: #e6e9ef;
      border: 1px solid #ccd0da;
      border-radius: 12px;
      padding: 1.25rem;
    }
    .health-title {
      margin: 0 0 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      color: #4c4f69;
    }
    .health-list {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }
    .health-item {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
    .health-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .health-dot.green { background: #40a02b; box-shadow: 0 0 6px rgba(166,227,161,0.5); }
    .health-dot.yellow { background: #df8e1d; box-shadow: 0 0 6px rgba(249,226,175,0.5); }
    .health-dot.red { background: #d20f39; box-shadow: 0 0 6px rgba(243,139,168,0.5); }
    .health-name {
      flex: 1;
      font-size: 0.85rem;
      color: #4c4f69;
    }
    .health-status {
      font-size: 0.75rem;
      font-weight: 600;
    }
    .health-status.green { color: #40a02b; }
    .health-status.yellow { color: #df8e1d; }
    .health-status.red { color: #d20f39; }
  `]
})
export class HealthIndicatorComponent {
  @Input() services: Array<{ name: string; status: string; statusText: string }> = [
    { name: 'API Server', status: 'green', statusText: 'Healthy' },
    { name: 'Database', status: 'green', statusText: 'Connected' },
    { name: 'Document Service', status: 'green', statusText: 'Ready' },
    { name: 'AI Service', status: 'green', statusText: 'Online' },
    { name: 'Object Storage', status: 'green', statusText: 'Available' },
    { name: 'WebSocket', status: 'green', statusText: 'Connected' },
  ];
}
