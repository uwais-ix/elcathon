import { Component, signal, effect, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, map } from 'rxjs';

@Component({
  selector: 'app-responsive-test',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="debug-panel">
      <h3>Responsive Debug</h3>
      <div class="debug-row">
        <span class="label">Viewport</span>
        <span class="value mono">{{ width }}px × {{ height }}px</span>
      </div>
      <div class="debug-row">
        <span class="label">Breakpoint</span>
        <span class="value badge" [class]="breakpointClass">{{ breakpoint }}</span>
      </div>
      <div class="debug-row">
        <span class="label">Touch targets</span>
        <span class="value" [style.color]="allTouchTargetsValid ? '#a6e3a1' : '#f38ba8'">
          {{ allTouchTargetsValid ? '✅ All ≥44px' : '⚠️ Some <44px' }}
        </span>
      </div>
    </div>
  `,
  styles: [`
    .debug-panel {
      position: fixed;
      bottom: 1rem;
      right: 1rem;
      background: #181825;
      border: 1px solid #313244;
      border-radius: 8px;
      padding: 0.75rem 1rem;
      z-index: 9999;
      font-size: 0.75rem;
      min-width: 180px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.4);
    }
    .debug-panel h3 {
      margin: 0 0 0.5rem;
      font-size: 0.7rem;
      color: #6c7086;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .debug-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      padding: 0.125rem 0;
    }
    .label { color: #6c7086; }
    .value { color: #cdd6f4; font-weight: 500; }
    .badge {
      display: inline-flex;
      padding: 0.0625rem 0.375rem;
      border-radius: 4px;
      font-size: 0.65rem;
      font-weight: 600;
      text-transform: uppercase;
    }
  `,
  ],
})
export class ResponsiveTestComponent {
  private destroyRef = inject(DestroyRef);

  width = window.innerWidth;
  height = window.innerHeight;

  constructor() {
    fromEvent(window, 'resize').pipe(
      map(() => ({ w: window.innerWidth, h: window.innerHeight })),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ w, h }) => {
      this.width = w;
      this.height = h;
    });
  }

  get breakpoint(): string {
    if (this.width <= 480) return 'mobile';
    if (this.width <= 768) return 'tablet';
    if (this.width <= 1024) return 'desktop';
    return 'wide';
  }

  get breakpointClass(): string {
    const map: Record<string, string> = {
      mobile: 'badge-yellow',
      tablet: 'badge-blue',
      desktop: 'badge-green',
      wide: 'badge-green',
    };
    return map[this.breakpoint] || '';
  }

  get allTouchTargetsValid(): boolean {
    const buttons = document.querySelectorAll('button, a, .nav-item, .mobile-nav__item');
    return Array.from(buttons).every(el => {
      const rect = el.getBoundingClientRect();
      return rect.width >= 44 || rect.height >= 44;
    });
  }
}
