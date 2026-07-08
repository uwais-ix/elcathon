import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlueprintNode } from './blueprint.models';

@Component({
  selector: 'app-mini-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="mini-map" (click)="onClick($event)">
      <svg [attr.width]="MAP_W" [attr.height]="MAP_H" class="mini-map-svg">
        @for (node of nodes(); track node.id) {
          <rect
            [attr.x]="toMapX(node.x)"
            [attr.y]="toMapY(node.y)"
            width="8" height="5"
            [attr.fill]="node.color || '#585b70'"
            rx="1.5" ry="1.5"
            class="mini-node"
            [class.selected]="node.id === selectedNodeId()"
          />
        }
        <rect
          [attr.x]="viewBoxX()"
          [attr.y]="viewBoxY()"
          [attr.width]="viewBoxW()"
          [attr.height]="viewBoxH()"
          class="mini-viewport"
          fill="none"
          stroke="#89b4fa"
          stroke-width="1.5"
          rx="2" ry="2"
        />
      </svg>
    </div>
  `,
  styles: [`
    .mini-map {
      position: absolute;
      bottom: 12px;
      right: 12px;
      z-index: 50;
      background: #181825;
      border: 1px solid #313244;
      border-radius: 8px;
      padding: 6px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .mini-map-svg { display: block; }
    .mini-node { opacity: 0.7; transition: opacity 0.15s; }
    .mini-node.selected { opacity: 1; stroke: #fff; stroke-width: 1; }
  `],
})
export class MiniMapComponent {
  readonly nodes = input.required<BlueprintNode[]>();
  readonly selectedNodeId = input<string | null>(null);
  readonly viewportX = input(0);
  readonly viewportY = input(0);
  readonly viewportW = input(1200);
  readonly viewportH = input(800);
  readonly offsetX = input(0);
  readonly offsetY = input(0);
  readonly scale = input(1);

  readonly panTo = output<{ x: number; y: number }>();

  MAP_W = 180;
  MAP_H = 120;

  private bounds = computed(() => {
    const ns = this.nodes();
    if (ns.length === 0) return { minX: 0, minY: 0, maxX: 1000, maxY: 800 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of ns) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + 160); maxY = Math.max(maxY, n.y + 60);
    }
    return { minX, minY, maxX, maxY };
  });

  private sx = computed(() => {
    const b = this.bounds();
    return (this.MAP_W - 10) / ((b.maxX - b.minX) || 1000);
  });

  private sy = computed(() => {
    const b = this.bounds();
    return (this.MAP_H - 10) / ((b.maxY - b.minY) || 800);
  });

  toMapX(x: number): number {
    return 3 + (x - this.bounds().minX + this.offsetX()) * this.sx();
  }

  toMapY(y: number): number {
    return 3 + (y - this.bounds().minY + this.offsetY()) * this.sy();
  }

  viewBoxX = computed(() => 3 + (-this.offsetX() + this.viewportX()) * this.sx());
  viewBoxY = computed(() => 3 + (-this.offsetY() + this.viewportY()) * this.sy());
  viewBoxW = computed(() => this.viewportW() / this.scale() * this.sx());
  viewBoxH = computed(() => this.viewportH() / this.scale() * this.sy());

  onClick(event: MouseEvent): void {
    const svg = (event.currentTarget as HTMLElement).querySelector('svg')!;
    const rect = svg.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const s = this.scale();
    const x = (mx / this.sx() + this.bounds().minX) * s - this.viewportW() / 2;
    const y = (my / this.sy() + this.bounds().minY) * s - this.viewportH() / 2;
    this.panTo.emit({ x, y });
  }
}
