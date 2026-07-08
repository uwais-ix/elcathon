import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphNode } from './graph-viz.models';

@Component({
  selector: 'app-graph-context-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="graph-context-menu" [style.left.px]="x" [style.top.px]="y">
      <button (click)="emit('select')"><i class="pi pi-eye"></i> Select <span class="shortcut">↵</span></button>
      <button (click)="emit('expand')"><i class="pi pi-sitemap"></i> Expand Children</button>
      <button (click)="emit('focus')"><i class="pi pi-search-plus"></i> Focus Here</button>
      <div class="menu-divider"></div>
      <button (click)="emit('feedback')"><i class="pi pi-comment"></i> Give Feedback</button>
      <button (click)="emit('trace')"><i class="pi pi-arrow-right"></i> Trace Path</button>
      <div class="menu-divider"></div>
      <button (click)="emit('inspect')"><i class="pi pi-info-circle"></i> Inspect</button>
      <button (click)="emit('pin')">
        <i class="pi" [class.pi-lock]="node?.fx !== undefined" [class.pi-lock-open]="node?.fx === undefined"></i>
        {{ node?.fx !== undefined ? 'Unpin' : 'Pin in Place' }}
      </button>
    </div>
  `,
  styles: [`
    :host { position: fixed; z-index: 1000; }
  `],
})
export class GraphContextMenuComponent {
  @Input() x = 0;
  @Input() y = 0;
  @Input() node: GraphNode | null = null;
  @Output() action = new EventEmitter<{ action: string; node: GraphNode }>();

  @HostListener('document:click')
  closeOnOutsideClick(): void {
    this.action.emit({ action: 'close', node: this.node! });
  }

  emit(action: string): void {
    if (this.node) this.action.emit({ action, node: this.node });
  }
}
