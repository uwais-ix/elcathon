import { Component, Input, OnChanges, SimpleChanges, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlowDiagram, FlowConnection, FlowStep } from './flow-viz.models';

interface ConnectorPath {
  connection: FlowConnection;
  path: string;
  midX: number;
  midY: number;
  animPoints: { x: number; y: number }[];
}

@Component({
  selector: 'app-flow-connector',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg class="flow-svg-layer" #svgEl>
      <defs>
        <marker id="flow-arrow-data" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="var(--flow-line-data)" />
        </marker>
        <marker id="flow-arrow-control" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="var(--flow-line-control)" />
        </marker>
        <marker id="flow-arrow-reference" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="var(--flow-line-reference)" />
        </marker>
      </defs>
      <g class="flow-connections">
        <g *ngFor="let cp of connectorPaths" class="flow-connection"
          [class.type-data]="cp.connection.type === 'data' || !cp.connection.type"
          [class.type-control]="cp.connection.type === 'control'"
          [class.type-reference]="cp.connection.type === 'reference'"
          [class.animated]="cp.connection.animated"
        >
          <path class="conn-hitarea" [attr.d]="cp.path" />
          <path class="conn-line" [attr.d]="cp.path"
            [attr.marker-end]="'url(#flow-arrow-' + (cp.connection.type || 'data') + ')'" />
          <text class="conn-label" *ngIf="cp.connection.label"
            [attr.x]="cp.midX" [attr.y]="cp.midY">{{ cp.connection.label }}</text>
        </g>
      </g>
    </svg>
  `,
  styleUrls: ['./styles/_flow-connections.scss'],
})
export class FlowConnectorComponent implements OnChanges, AfterViewInit {
  @Input() diagram!: FlowDiagram;
  @Input() stepPositions!: Map<string, { x: number; y: number; width: number; height: number }>;

  @ViewChild('svgEl', { static: true }) svgEl!: ElementRef<SVGSVGElement>;

  connectorPaths: ConnectorPath[] = [];
  private resizeObserver: ResizeObserver | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['diagram'] || changes['stepPositions']) {
      this.computePaths();
    }
  }

  ngAfterViewInit(): void {
    this.resizeObserver = new ResizeObserver(() => this.computePaths());
    this.resizeObserver.observe(this.svgEl.nativeElement.parentElement!);
  }

  private computePaths(): void {
    if (!this.diagram || !this.stepPositions || this.stepPositions.size === 0) {
      this.connectorPaths = [];
      return;
    }

    const horizontal = this.diagram.layout !== 'vertical';

    this.connectorPaths = this.diagram.connections.map((conn) => {
      const src = this.stepPositions.get(conn.sourceId);
      const tgt = this.stepPositions.get(conn.targetId);
      if (!src || !tgt) return { connection: conn, path: '', midX: 0, midY: 0, animPoints: [] };

      let path: string;
      let midX: number;
      let midY: number;

      if (horizontal) {
        const sx = src.x + src.width;
        const sy = src.y + src.height / 2;
        const tx = tgt.x;
        const ty = tgt.y + tgt.height / 2;
        const dx = (tx - sx) * 0.5;
        const cp1x = sx + dx;
        const cp2x = tx - dx;
        path = `M ${sx} ${sy} C ${cp1x} ${sy}, ${cp2x} ${ty}, ${tx} ${ty}`;
        midX = (sx + tx) / 2;
        midY = (sy + ty) / 2;
      } else {
        const sx = src.x + src.width / 2;
        const sy = src.y + src.height;
        const tx = tgt.x + tgt.width / 2;
        const ty = tgt.y;
        const dy = (ty - sy) * 0.5;
        const cp1y = sy + dy;
        const cp2y = ty - dy;
        path = `M ${sx} ${sy} C ${sx} ${cp1y}, ${tx} ${cp2y}, ${tx} ${ty}`;
        midX = (sx + tx) / 2;
        midY = (sy + ty) / 2;
      }

      return { connection: conn, path, midX, midY, animPoints: [] };
    });
  }
}
