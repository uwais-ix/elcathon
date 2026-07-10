import {
  Component, Input, Output, EventEmitter, ElementRef,
  ViewChild, AfterViewInit, OnDestroy, OnChanges, SimpleChanges,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlowDiagram, FlowStep, FlowConnection, FlowViewport } from './flow-viz.models';
import { FlowStepComponent } from './flow-step.component';
import { FlowConnectorComponent } from './flow-connector.component';
import { FlowMetricsComponent } from './flow-metrics.component';

@Component({
  selector: 'app-flow-viz',
  standalone: true,
  imports: [CommonModule, FlowStepComponent, FlowConnectorComponent, FlowMetricsComponent],
  template: `
    <div class="flow-viz-wrapper" #wrapper>
      <div class="flow-viz-header" *ngIf="diagram">
        <div class="flow-viz-title-group">
          <h3 class="flow-viz-title">{{ diagram.name }}</h3>
          <span class="flow-viz-desc" *ngIf="diagram.description">{{ diagram.description }}</span>
        </div>
        <div class="flow-viz-controls">
          <button class="flow-btn" (click)="fitToScreen()" title="Fit to screen">
            <i class="pi pi-arrows-alt"></i>
          </button>
          <button class="flow-btn" (click)="zoomIn()" title="Zoom in">
            <i class="pi pi-plus"></i>
          </button>
          <button class="flow-btn" (click)="zoomOut()" title="Zoom out">
            <i class="pi pi-minus"></i>
          </button>
          <button class="flow-btn" (click)="resetView()" title="Reset view">
            <i class="pi pi-refresh"></i>
          </button>
        </div>
      </div>

      <app-flow-metrics *ngIf="showMetrics && diagram" [diagram]="diagram"></app-flow-metrics>

      <div class="flow-canvas" #canvasRef
        (mousedown)="onMouseDown($event)"
        (mousemove)="onMouseMove($event)"
        (mouseup)="onMouseUp($event)"
        (mouseleave)="onMouseUp($event)"
        (wheel)="onWheel($event)"
      >
        <div class="flow-canvas-inner" #canvasInner [style.transform]="transformStr">
          <div class="flow-steps-layer" #stepsLayer>
            <div class="flow-step-wrapper" *ngFor="let step of diagram.steps; trackBy: trackStep"
              #stepElements
              [style.position]="'absolute'"
              [style.left.px]="getStepX(step)"
              [style.top.px]="getStepY(step)"
            >
              <app-flow-step
                [step]="step"
                [selected]="selectedStepId === step.id"
                [expanded]="expandedStepId === step.id"
                (stepClick)="onStepClick(step)"
              ></app-flow-step>
            </div>
          </div>

          <app-flow-connector
            *ngIf="diagram"
            [diagram]="diagram"
            [stepPositions]="stepBounds"
          ></app-flow-connector>
        </div>

        <div class="flow-minimap" *ngIf="showMiniMap && diagram">
          <div class="minimap-header">
            <span class="minimap-title">Overview</span>
            <button class="minimap-close" (click)="showMiniMap = false">&times;</button>
          </div>
          <div class="minimap-canvas" #miniMapCanvas (click)="onMiniMapClick($event)">
            <div class="minimap-viewport" [style]="miniMapViewportStyle"></div>
            <div class="minimap-dot" *ngFor="let step of diagram.steps"
              [style.left.%]="getMiniMapX(step)"
              [style.top.%]="getMiniMapY(step)"
              [style.background]="statusColor(step.status)"
            ></div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .flow-viz-wrapper {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--flow-bg, #dce0e8);
      border-radius: 8px;
      overflow: hidden;
    }
    .flow-viz-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: 1rem 1.25rem 0.5rem;
      gap: 1rem;
    }
    .flow-viz-title-group { flex: 1; min-width: 0; }
    .flow-viz-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: var(--flow-text, #4c4f69);
    }
    .flow-viz-desc {
      display: block;
      font-size: 0.78rem;
      color: var(--flow-text-dim, #9ca0b0);
      margin-top: 2px;
      line-height: 1.4;
    }
    .flow-viz-controls {
      display: flex;
      gap: 0.35rem;
      flex-shrink: 0;
    }
    .flow-btn {
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--flow-card-bg, #e6e9ef);
      border: 1px solid var(--flow-card-border, #ccd0da);
      border-radius: 6px;
      color: var(--flow-text-dim, #9ca0b0);
      cursor: pointer;
      font-size: 0.75rem;
      transition: all 0.15s ease;
    }
    .flow-btn:hover {
      border-color: var(--flow-selection, #1e66f5);
      color: var(--flow-selection, #1e66f5);
      background: rgba(137, 180, 250, 0.1);
    }
    .flow-canvas {
      flex: 1;
      position: relative;
      overflow: hidden;
      background: var(--flow-canvas-bg, #eff1f5);
      cursor: grab;
    }
    .flow-canvas:active { cursor: grabbing; }
    .flow-canvas-inner {
      position: absolute;
      transform-origin: 0 0;
    }
    .flow-steps-layer {
      position: relative;
      min-width: 1px;
      min-height: 1px;
    }
    .flow-step-wrapper {
      transition: left 0.2s ease, top 0.2s ease;
    }
    .flow-minimap {
      position: absolute;
      bottom: 1rem;
      right: 1rem;
      width: 180px;
      height: 120px;
      background: var(--flow-card-bg, #e6e9ef);
      border: 1px solid var(--flow-card-border, #ccd0da);
      border-radius: 8px;
      overflow: hidden;
      z-index: 10;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .minimap-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.3rem 0.5rem;
      border-bottom: 1px solid var(--flow-card-border, #ccd0da);
    }
    .minimap-title { font-size: 0.65rem; color: var(--flow-text-dim, #9ca0b0); font-weight: 600; }
    .minimap-close {
      background: none;
      border: none;
      color: var(--flow-text-dim, #9ca0b0);
      cursor: pointer;
      font-size: 0.8rem;
      padding: 0;
      line-height: 1;
    }
    .minimap-close:hover { color: var(--flow-text, #4c4f69); }
    .minimap-canvas {
      position: relative;
      width: 100%;
      height: calc(100% - 1.4rem);
      cursor: pointer;
    }
    .minimap-viewport {
      position: absolute;
      border: 1px solid var(--flow-selection, #1e66f5);
      background: rgba(137, 180, 250, 0.08);
      border-radius: 2px;
      pointer-events: none;
    }
    .minimap-dot {
      position: absolute;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
    }
  `],
})
export class FlowVizComponent implements AfterViewInit, OnDestroy, OnChanges {
  @Input() diagram!: FlowDiagram;
  @Input() showMetrics = true;
  @Input() showMiniMap = true;

  @Output() stepClick = new EventEmitter<FlowStep>();
  @Output() viewportChange = new EventEmitter<FlowViewport>();

  @ViewChild('canvasRef') canvasRef!: ElementRef<HTMLElement>;
  @ViewChild('canvasInner') canvasInner!: ElementRef<HTMLElement>;
  @ViewChild('stepElements', { read: ElementRef }) stepElements: any;

  selectedStepId: string | null = null;
  expandedStepId: string | null = null;

  viewport: FlowViewport = { x: 0, y: 0, scale: 1 };
  isPanning = false;
  lastMousePos = { x: 0, y: 0 };

  stepBounds = new Map<string, { x: number; y: number; width: number; height: number }>();
  private resizeObserver: ResizeObserver | null = null;
  private animFrameId: number | null = null;
  private stepPosCache = new Map<string, { x: number; y: number }>();

  readonly STEP_WIDTH = 200;
  readonly STEP_HEIGHT = 64;
  readonly GAP_H = 280;
  readonly GAP_V = 100;

  get transformStr(): string {
    return `translate(${this.viewport.x}px, ${this.viewport.y}px) scale(${this.viewport.scale})`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['diagram']) {
      this.selectedStepId = null;
      this.expandedStepId = null;
      this.computeStepPositions();
      this.scheduleBoundsUpdate();
    }
  }

  ngAfterViewInit(): void {
    this.scheduleBoundsUpdate();
    this.resizeObserver = new ResizeObserver(() => this.scheduleBoundsUpdate());
    this.resizeObserver.observe(this.canvasRef.nativeElement);
    this.startRAF();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.animFrameId !== null) cancelAnimationFrame(this.animFrameId);
  }

  private startRAF(): void {
    const tick = () => {
      this.updateBounds();
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  private scheduleBoundsUpdate(): void {
    setTimeout(() => this.updateBounds(), 50);
  }

  private updateBounds(): void {
    if (!this.diagram) return;
    const wrappers = (this.canvasRef?.nativeElement?.querySelectorAll('.flow-step-wrapper') as NodeListOf<HTMLElement>) || [];
    const map = new Map<string, { x: number; y: number; width: number; height: number }>();
    let i = 0;
    for (const step of this.diagram.steps) {
      const el = wrappers[i];
      if (el) {
        const left = parseFloat(el.style.left) || this.getStepX(step);
        const top = parseFloat(el.style.top) || this.getStepY(step);
        map.set(step.id, { x: left, y: top, width: el.offsetWidth || this.STEP_WIDTH, height: el.offsetHeight || this.STEP_HEIGHT });
      } else {
        map.set(step.id, { x: this.getStepX(step), y: this.getStepY(step), width: this.STEP_WIDTH, height: this.STEP_HEIGHT });
      }
      i++;
    }
    this.stepBounds = map;
  }

  private computeStepPositions(): void {
    if (!this.diagram) return;
    const horizontal = this.diagram.layout !== 'vertical';
    this.stepPosCache.clear();

    this.diagram.steps.forEach((step, i) => {
      const x = horizontal ? i * (this.STEP_WIDTH + this.GAP_H) + 40 : 40;
      const y = horizontal ? 60 : i * (this.STEP_HEIGHT + this.GAP_H) + 40;
      this.stepPosCache.set(step.id, { x, y });
    });
  }

  getStepX(step: FlowStep): number {
    return this.stepPosCache.get(step.id)?.x ?? 0;
  }

  getStepY(step: FlowStep): number {
    return this.stepPosCache.get(step.id)?.y ?? 0;
  }

  getMiniMapX(step: FlowStep): number {
    const totalW = this.diagram.steps.length * (this.STEP_WIDTH + this.GAP_H);
    return ((this.getStepX(step) + this.STEP_WIDTH / 2) / Math.max(totalW, 1)) * 100;
  }

  getMiniMapY(step: FlowStep): number {
    const totalH = Math.max(this.diagram.steps.length * (this.STEP_HEIGHT + this.GAP_H), 100);
    return ((this.getStepY(step) + this.STEP_HEIGHT / 2) / totalH) * 100;
  }

  get miniMapViewportStyle(): { left: string; top: string; width: string; height: string } {
    return {
      left: `${(-this.viewport.x / (this.viewport.scale * 10)) + 5}%`,
      top: `${(-this.viewport.y / (this.viewport.scale * 10)) + 5}%`,
      width: `${100 / this.viewport.scale / 5}%`,
      height: `${60 / this.viewport.scale / 5}%`,
    };
  }

  onStepClick(step: FlowStep): void {
    this.selectedStepId = step.id;
    this.expandedStepId = this.expandedStepId === step.id ? null : step.id;
    this.stepClick.emit(step);
  }

  onMouseDown(event: MouseEvent): void {
    if (event.button === 0) {
      this.isPanning = true;
      this.lastMousePos = { x: event.clientX, y: event.clientY };
    }
  }

  onMouseMove(event: MouseEvent): void {
    if (this.isPanning) {
      const dx = event.clientX - this.lastMousePos.x;
      const dy = event.clientY - this.lastMousePos.y;
      this.viewport = { ...this.viewport, x: this.viewport.x + dx, y: this.viewport.y + dy };
      this.lastMousePos = { x: event.clientX, y: event.clientY };
    }
  }

  onMouseUp(_event: MouseEvent): void {
    this.isPanning = false;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.9 : 1.1;
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const newScale = Math.max(0.2, Math.min(4, this.viewport.scale * delta));
    this.viewport = {
      x: mx - (mx - this.viewport.x) * (newScale / this.viewport.scale),
      y: my - (my - this.viewport.y) * (newScale / this.viewport.scale),
      scale: newScale,
    };
  }

  zoomIn(): void {
    this.viewport = { ...this.viewport, scale: Math.min(4, this.viewport.scale * 1.3) };
  }

  zoomOut(): void {
    this.viewport = { ...this.viewport, scale: Math.max(0.2, this.viewport.scale * 0.7) };
  }

  fitToScreen(): void {
    if (!this.diagram || !this.canvasRef) return;
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const count = this.diagram.steps.length;
    const totalW = count * (this.STEP_WIDTH + this.GAP_H) - this.GAP_H + 80;
    const totalH = this.STEP_HEIGHT + 120;
    const scale = Math.min(rect.width / totalW, rect.height / totalH, 1.5);
    this.viewport = {
      x: (rect.width - totalW * scale) / 2,
      y: (rect.height - totalH * scale) / 2,
      scale,
    };
  }

  resetView(): void {
    this.viewport = { x: 0, y: 0, scale: 1 };
    this.fitToScreen();
  }

  onMiniMapClick(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const pctX = (event.clientX - rect.left) / rect.width;
    const pctY = (event.clientY - rect.top) / rect.height;
    const canvasRect = this.canvasRef.nativeElement.getBoundingClientRect();
    this.viewport = {
      x: -pctX * canvasRect.width + canvasRect.width / 2,
      y: -pctY * canvasRect.height + canvasRect.height / 2,
      scale: this.viewport.scale,
    };
  }

  statusColor(status: string): string {
    const colors: Record<string, string> = {
      pending: '#8c8fa1', running: '#1e66f5', completed: '#40a02b',
      failed: '#d20f39', skipped: '#8c8fa1', warning: '#df8e1d',
      approved: '#40a02b', rejected: '#d20f39',
    };
    return colors[status] || '#8c8fa1';
  }

  trackStep(_: number, step: FlowStep): string {
    return step.id;
  }
}
