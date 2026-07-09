import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-metrics-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="metrics-card" [class]="colorClass">
      <div class="card-icon">
        <i [class]="icon"></i>
      </div>
      <div class="card-body">
        <div class="card-value" [attr.data-target]="value">{{ displayValue }}</div>
        <div class="card-label">{{ label }}</div>
      </div>
      <div class="card-trend" *ngIf="trend !== undefined">
        <span [class.up]="trend > 0" [class.down]="trend < 0">
          {{ trend > 0 ? '+' : '' }}{{ trend }}%
        </span>
      </div>
    </div>
  `,
  styles: [`
    .metrics-card {
      background: #181825;
      border: 1px solid #313244;
      border-radius: 12px;
      padding: 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .metrics-card:hover {
      border-color: #45475a;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .card-icon {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      flex-shrink: 0;
    }
    .blue .card-icon { background: rgba(137,180,250,0.15); color: #89b4fa; }
    .green .card-icon { background: rgba(166,227,161,0.15); color: #a6e3a1; }
    .peach .card-icon { background: rgba(250,179,135,0.15); color: #fab387; }
    .red .card-icon { background: rgba(243,139,168,0.15); color: #f38ba8; }
    .mauve .card-icon { background: rgba(203,166,247,0.15); color: #cba6f7; }
    .teal .card-icon { background: rgba(148,226,213,0.15); color: #94e2d5; }
    .card-body { flex: 1; min-width: 0; }
    .card-value {
      font-size: 1.75rem;
      font-weight: 700;
      color: #cdd6f4;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    .card-label {
      font-size: 0.8rem;
      color: #6c7086;
      margin-top: 0.15rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .card-trend {
      flex-shrink: 0;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .card-trend .up { color: #a6e3a1; }
    .card-trend .down { color: #f38ba8; }
  `]
})
export class MetricsCardComponent implements OnChanges {
  @Input() value = 0;
  @Input() label = '';
  @Input() icon = 'pi pi-chart-bar';
  @Input() colorClass = 'blue';
  @Input() trend?: number;

  displayValue = '0';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      this.animateValue();
    }
  }

  private animateValue(): void {
    const target = this.value;
    const duration = 800;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.displayValue = Math.round(eased * target).toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }
}
