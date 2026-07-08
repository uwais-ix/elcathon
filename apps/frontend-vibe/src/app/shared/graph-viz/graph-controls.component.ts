import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GraphData } from './graph-viz.models';

@Component({
  selector: 'app-graph-controls',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="graph-controls-overlay" (click)="$event.stopPropagation()">
      <div class="controls-group horizontal">
        <button class="btn-icon" (click)="fitToScreen.emit()" title="Fit to screen"><i class="pi pi-arrow-up-left-and-arrow-down-right"></i></button>
        <button class="btn-icon" (click)="zoomIn.emit()" title="Zoom in"><i class="pi pi-plus"></i></button>
        <button class="btn-icon" (click)="zoomOut.emit()" title="Zoom out"><i class="pi pi-minus"></i></button>
      </div>

      <div class="controls-group" *ngIf="showLayoutPicker">
        <label>Layout</label>
        <select [(ngModel)]="selectedLayout" (ngModelChange)="layoutChange.emit($event)">
          <option value="force">Force</option>
          <option value="hierarchical">Hierarchical</option>
          <option value="radial">Radial</option>
          <option value="grid">Grid</option>
        </select>
      </div>

      <div class="controls-group" *ngIf="showColorBy">
        <label>Color By</label>
        <select [(ngModel)]="selectedColorBy" (ngModelChange)="colorByChange.emit($event)">
          <option value="type">Type</option>
          <option value="group">Group</option>
        </select>
      </div>

      <div class="controls-group">
        <button [class.active]="showLabels" (click)="toggleLabels.emit()">
          <i class="pi pi-tag"></i> Labels {{ showLabels ? 'ON' : 'OFF' }}
        </button>
        <button [class.active]="showAnimations" (click)="toggleAnimations.emit()">
          <i class="pi pi-play"></i> Animations {{ showAnimations ? 'ON' : 'OFF' }}
        </button>
        <button (click)="exportSvg.emit()"><i class="pi pi-download"></i> Export SVG</button>
        <button (click)="fullscreen.emit()"><i class="pi pi-window-maximize"></i> Fullscreen</button>
      </div>
    </div>
  `,
  styles: [`
    .horizontal { flex-direction: row !important; align-items: center; }
  `],
})
export class GraphControlsComponent {
  @Input() showLayoutPicker = true;
  @Input() showColorBy = false;
  @Input() showLabels = true;
  @Input() showAnimations = true;
  @Input() selectedLayout = 'force';
  @Input() selectedColorBy = 'type';

  @Output() fitToScreen = new EventEmitter<void>();
  @Output() zoomIn = new EventEmitter<void>();
  @Output() zoomOut = new EventEmitter<void>();
  @Output() layoutChange = new EventEmitter<string>();
  @Output() colorByChange = new EventEmitter<string>();
  @Output() toggleLabels = new EventEmitter<void>();
  @Output() toggleAnimations = new EventEmitter<void>();
  @Output() exportSvg = new EventEmitter<void>();
  @Output() fullscreen = new EventEmitter<void>();
}
