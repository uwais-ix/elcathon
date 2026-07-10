import {
  Component, ElementRef, Input, Output, EventEmitter, ViewChild,
  AfterViewInit, OnDestroy, ChangeDetectionStrategy, OnChanges, SimpleChanges,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GraphLayoutService } from './graph-layout.service';
import { GraphContextMenuComponent } from './graph-context-menu.component';
import { GraphControlsComponent } from './graph-controls.component';
import { GraphInfoPanelComponent } from './graph-info-panel.component';
import {
  GraphData, GraphNode, GraphEdge, GraphSelection, GraphViewport,
  GraphContextMenu, ForceSimulationNode, Point,
} from './graph-viz.models';

@Component({
  selector: 'app-graph-viz',
  standalone: true,
  imports: [
    CommonModule,
    GraphContextMenuComponent,
    GraphControlsComponent,
    GraphInfoPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="graph-viz-wrapper" #wrapper [style.position]="'relative'" [style.width]="'100%'" [style.height]="'100%'">
      <div class="graph-canvas" #canvasRef
        (mousedown)="onMouseDown($event)"
        (mousemove)="onMouseMove($event)"
        (mouseup)="onMouseUp($event)"
        (mouseleave)="onMouseUp($event)"
        (wheel)="onWheel($event)"
        (dblclick)="onDblClick($event)"
        (contextmenu)="onContextMenu($event)"
      >
        <svg #svgRef>
          <defs>
            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="var(--graph-edge-base)" />
            </marker>
            <marker id="arrowhead-selected" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="var(--graph-selection)" />
            </marker>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <g class="graph-grid-layer" *ngIf="showGrid">
            <line *ngFor="let g of gridLines" [attr.x1]="g.x1" [attr.y1]="g.y1" [attr.x2]="g.x2" [attr.y2]="g.y2" />
          </g>
          <g class="graph-transform" #transformRef [attr.transform]="transformStr">
            <g class="graph-edges">
              <g *ngFor="let edge of renderedEdges" class="graph-edge"
                [class.highlighted]="highlightedEdgeId === edge.id"
                [class.dimmed]="!!selectedNodeId && selectedNodeId !== edge.source && selectedNodeId !== edge.target"
                [class.dashed]="edge.dashed"
                [class.animated]="edge.animated && showAnimations"
                [class.type-contains]="edge.type === 'contains'"
                [class.type-creates]="edge.type === 'creates'"
                [class.type-references]="edge.type === 'references'"
                [class.type-flows_to]="edge.type === 'flows_to'"
                [class.type-feedback_on]="edge.type === 'feedback_on'"
                [class.type-depends_on]="edge.type === 'depends_on'"
                [class.type-triggers]="edge.type === 'triggers'"
                [class.type-approved_by]="edge.type === 'approved_by'"
                [class.type-traces_to]="edge.type === 'traces_to'"
                [class.type-generates]="edge.type === 'generates'"
                (mouseenter)="onEdgeHover(edge.id)"
                (mouseleave)="onEdgeBlur()"
                (click)="onEdgeClick(edge)"
              >
                <path class="edge-hitarea" [attr.d]="getEdgePath(edge)" />
                <path class="edge-line" [attr.d]="getEdgePath(edge)" marker-end="url(#arrowhead)" />
                <text class="edge-label" *ngIf="showLabels && edge.label" [attr.x]="getEdgeMidpoint(edge).x" [attr.y]="getEdgeMidpoint(edge).y">
                  {{ edge.label }}
                </text>
              </g>
            </g>
            <g class="graph-nodes">
              <g *ngFor="let node of renderedNodes; trackBy: trackNode"
                class="graph-node"
                [class.selected]="selectedNodeId === node.id"
                [class.dimmed]="!!selectedNodeId && selectedNodeId !== node.id"
                [class.pulsed]="selectedNodeId === node.id"
                [class.type-domain]="node.type === 'domain'"
                [class.type-stream]="node.type === 'stream'"
                [class.type-run]="node.type === 'run'"
                [class.type-artifact]="node.type === 'artifact'"
                [class.type-user]="node.type === 'user'"
                [class.type-feedback]="node.type === 'feedback'"
                [class.type-suggestion]="node.type === 'suggestion'"
                [class.type-gate]="node.type === 'gate'"
                [class.type-template]="node.type === 'template'"
                [class.type-skill]="node.type === 'skill'"
                [class.type-calculation]="node.type === 'calculation'"
                [class.type-export]="node.type === 'export'"
                [class.type-entity]="node.type === 'entity'"
                [class.type-process]="node.type === 'process'"
                [class.type-data]="node.type === 'data'"
                [style.transform]="'translate(' + getNodeX(node) + 'px, ' + getNodeY(node) + 'px)'"
                (mouseenter)="onNodeHover(node)"
                (mouseleave)="onNodeBlur()"
                (click)="onNodeClick(node, $event)"
                (mousedown)="onNodeMouseDown(node, $event)"
              >
                <ng-container [ngSwitch]="node.type">
                  <rect *ngSwitchCase="'domain'" class="node-shape" width="40" height="28" rx="6" ry="6" x="-20" y="-14" />
                  <polygon *ngSwitchCase="'stream'" class="node-shape" points="0,-14 16,0 0,14 -16,0" />
                  <circle *ngSwitchCase="'run'" class="node-shape" r="14" />
                  <polygon *ngSwitchCase="'artifact'" class="node-shape" points="0,-14 14,0 0,14 -14,0" />
                  <circle *ngSwitchCase="'user'" class="node-shape" r="14" />
                  <polygon *ngSwitchCase="'feedback'" class="node-shape" points="0,-14 5,-4 14,-4 7,3 9,13 0,7 -9,13 -7,3 -14,-4 -5,-4" />
                  <polygon *ngSwitchCase="'gate'" class="node-shape" points="0,-14 10,-10 14,0 10,10 0,14 -10,10 -14,0 -10,-10" />
                  <rect *ngSwitchCase="'skill'" class="node-shape" width="36" height="28" rx="8" ry="8" x="-18" y="-14" transform="rotate(8)" />
                  <rect *ngSwitchCase="'calculation'" class="node-shape" width="28" height="28" x="-14" y="-14" />
                  <rect *ngSwitchCase="'template'" class="node-shape" width="32" height="28" rx="4" ry="4" x="-16" y="-14" />
                  <rect *ngSwitchDefault class="node-shape" width="36" height="28" rx="6" ry="6" x="-18" y="-14" />
                </ng-container>
                <text class="node-icon" *ngIf="node.icon" x="0" y="0" font-family="PrimeIcons">{{ node.icon }}</text>
                <text class="node-label" *ngIf="showLabels" y="22">{{ node.label }}</text>
              </g>
            </g>
          </g>
        </svg>
      </div>

      <app-graph-controls
        [showLabels]="showLabels"
        [showAnimations]="showAnimations"
        (fitToScreen)="fitToScreen()"
        (zoomIn)="zoomIn()"
        (zoomOut)="zoomOut()"
        (toggleLabels)="showLabels = !showLabels"
        (toggleAnimations)="showAnimations = !showAnimations"
        (exportSvg)="exportSvg()"
        (fullscreen)="toggleFullscreen()"
        (layoutChange)="onLayoutChange($event)"
      ></app-graph-controls>

      <app-graph-info-panel
        [selection]="selectedItem"
        (close)="clearSelection()"
        (focusNode)="focusNode($event)"
        (feedbackNode)="nodeAction.emit({ action: 'feedback', node: $event })"
      ></app-graph-info-panel>

      <app-graph-context-menu
        *ngIf="contextMenu"
        [x]="contextMenu.x"
        [y]="contextMenu.y"
        [node]="contextMenu.node"
        (action)="onContextAction($event)"
      ></app-graph-context-menu>

      <div class="graph-search-overlay" *ngIf="searchVisible" (click)="$event.stopPropagation()">
        <input #searchInput type="text" placeholder="Search nodes..." (input)="onSearch($event)" (keydown)="onSearchKeydown($event)" />
        <div class="search-results" *ngIf="searchResults.length">
          <div class="search-item" *ngFor="let r of searchResults" (click)="focusNode(r)">
            <span class="search-item-type" [style.background]="getNodeColor(r)"></span>
            {{ r.label }}
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: [
    './styles/_graph-canvas.scss',
    './styles/_graph-node.scss',
    './styles/_graph-edge.scss',
    './styles/_graph-controls.scss',
  ],
})
export class GraphVizComponent implements AfterViewInit, OnDestroy, OnChanges {
  @Input() data: GraphData = { nodes: [], edges: [] };
  @Input() showLabels = true;
  @Input() showAnimations = true;
  @Input() showGrid = true;
  @Input() layoutType: 'force' | 'hierarchical' | 'radial' | 'grid' = 'force';
  @Input() filterText = '';

  @Output() nodeClick = new EventEmitter<GraphNode>();
  @Output() edgeClick = new EventEmitter<GraphEdge>();
  @Output() nodeDoubleClick = new EventEmitter<GraphNode>();
  @Output() nodeAction = new EventEmitter<{ action: string; node: GraphNode }>();
  @Output() viewportChange = new EventEmitter<GraphViewport>();
  @Output() selectionChange = new EventEmitter<GraphSelection | null>();

  @ViewChild('canvasRef') canvasRef!: ElementRef<HTMLElement>;
  @ViewChild('svgRef') svgRef!: ElementRef<SVGSVGElement>;
  @ViewChild('transformRef') transformRef!: ElementRef<SVGGElement>;
  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;

  renderedNodes: GraphNode[] = [];
  renderedEdges: GraphEdge[] = [];
  layoutNodes: ForceSimulationNode[] = [];
  selectedNodeId: string | null = null;
  highlightedEdgeId: string | null = null;
  selectedItem: GraphSelection | null = null;
  contextMenu: GraphContextMenu | null = null;
  searchVisible = false;
  searchResults: GraphNode[] = [];
  gridLines: { x1: number; y1: number; x2: number; y2: number }[] = [];

  viewport: GraphViewport = { x: 0, y: 0, scale: 1 };
  isDragging = false;
  isPanning = false;
  dragNode: string | null = null;
  dragOffset: Point = { x: 0, y: 0 };
  lastMousePos: Point = { x: 0, y: 0 };
  animFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private layoutService: GraphLayoutService,
    private zone: NgZone,
    private el: ElementRef,
  ) {}

  get transformStr(): string {
    return `translate(${this.viewport.x}, ${this.viewport.y}) scale(${this.viewport.scale})`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['layoutType']) {
      this.runLayout();
    }
    if (changes['filterText']) {
      this.applyFilter();
    }
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => this.startSimulation());
    this.setupResizeObserver();
    this.updateGrid();
  }

  ngOnDestroy(): void {
    if (this.animFrameId !== null) cancelAnimationFrame(this.animFrameId);
    this.resizeObserver?.disconnect();
  }

  private setupResizeObserver(): void {
    this.resizeObserver = new ResizeObserver(() => {
      this.updateGrid();
    });
    this.resizeObserver.observe(this.el.nativeElement);
  }

  private runLayout(): void {
    const data = this.filterText ? this.filteredData : this.data;
    const layout = data.metadata?.layout || this.layoutType;
    this.layoutNodes = this.layoutService.computeLayout({ ...data, metadata: { ...data.metadata, layout } });
    this.applyFilter();
  }

  get filteredData(): GraphData {
    const q = this.filterText.toLowerCase();
    if (!q) return this.data;
    const matchingIds = new Set(
      this.data.nodes.filter((n) => n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)).map((n) => n.id)
    );
    return {
      nodes: this.data.nodes.filter((n) => matchingIds.has(n.id)),
      edges: this.data.edges.filter((e) => matchingIds.has(e.source) && matchingIds.has(e.target)),
    };
  }

  private applyFilter(): void {
    const data = this.filterText ? this.filteredData : this.data;
    if (this.layoutNodes.length === 0) {
      this.renderedNodes = data.nodes;
      this.renderedEdges = data.edges;
      return;
    }
    const posMap = new Map(this.layoutNodes.map((n) => [n.id, n]));
    this.renderedNodes = data.nodes.map((n) => {
      const pos = posMap.get(n.id);
      if (pos) { n = { ...n, x: pos.x, y: pos.y }; }
      return n;
    });
    this.renderedEdges = data.edges.filter((e) => posMap.has(e.source) && posMap.has(e.target));
  }

  private startSimulation(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;

    const svg = this.svgRef.nativeElement;
    const step = () => {
      svg.setAttribute('width', String(canvas.clientWidth));
      svg.setAttribute('height', String(canvas.clientHeight));
      this.animFrameId = requestAnimationFrame(step);
    };
    this.animFrameId = requestAnimationFrame(step);
  }

  // Node positions
  getNodeX(node: GraphNode): number {
    const layout = this.layoutNodes.find((n) => n.id === node.id);
    return layout?.x ?? node.x ?? 0;
  }

  getNodeY(node: GraphNode): number {
    const layout = this.layoutNodes.find((n) => n.id === node.id);
    return layout?.y ?? node.y ?? 0;
  }

  // Edge path
  getEdgePath(edge: GraphEdge): string {
    const srcNode = this.layoutNodes.find((n) => n.id === edge.source);
    const tgtNode = this.layoutNodes.find((n) => n.id === edge.target);
    if (!srcNode || !tgtNode) return '';
    const sx = srcNode.x, sy = srcNode.y;
    const tx = tgtNode.x, ty = tgtNode.y;
    const dx = tx - sx, dy = ty - sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const mid = dist * 0.5;
    const cx = sx + dx * 0.5 - dy * 0.1;
    const cy = sy + dy * 0.5 + dx * 0.1;
    return `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`;
  }

  getEdgeMidpoint(edge: GraphEdge): Point {
    const srcNode = this.layoutNodes.find((n) => n.id === edge.source);
    const tgtNode = this.layoutNodes.find((n) => n.id === edge.target);
    if (!srcNode || !tgtNode) return { x: 0, y: 0 };
    const sx = srcNode.x, sy = srcNode.y;
    const tx = tgtNode.x, ty = tgtNode.y;
    const dx = tx - sx, dy = ty - sy;
    return { x: sx + dx * 0.5 - dy * 0.1, y: sy + dy * 0.5 + dx * 0.1 };
  }

  // Interactions
  onMouseDown(event: MouseEvent): void {
    this.lastMousePos = { x: event.clientX, y: event.clientY };
    if (event.button === 0 && !this.dragNode) {
      this.isPanning = true;
    }
    this.contextMenu = null;
  }

  onMouseMove(event: MouseEvent): void {
    if (this.isPanning && !this.dragNode) {
      const dx = event.clientX - this.lastMousePos.x;
      const dy = event.clientY - this.lastMousePos.y;
      this.viewport = { ...this.viewport, x: this.viewport.x + dx, y: this.viewport.y + dy };
      this.lastMousePos = { x: event.clientX, y: event.clientY };
    }
    if (this.dragNode) {
      const rect = this.canvasRef.nativeElement.getBoundingClientRect();
      const mx = (event.clientX - rect.left - this.viewport.x) / this.viewport.scale;
      const my = (event.clientY - rect.top - this.viewport.y) / this.viewport.scale;
      const node = this.layoutNodes.find((n) => n.id === this.dragNode);
      if (node) {
        node.x = mx - this.dragOffset.x;
        node.y = my - this.dragOffset.y;
        node.fx = node.x;
        node.fy = node.y;
        node.pinned = true;
      }
    }
  }

  onMouseUp(_event: MouseEvent): void {
    this.isPanning = false;
    this.dragNode = null;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.9 : 1.1;
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const newScale = Math.max(0.1, Math.min(5, this.viewport.scale * delta));
    this.viewport = {
      x: mx - (mx - this.viewport.x) * (newScale / this.viewport.scale),
      y: my - (my - this.viewport.y) * (newScale / this.viewport.scale),
      scale: newScale,
    };
    this.viewportChange.emit(this.viewport);
  }

  onDblClick(event: MouseEvent): void {
    const node = this.findNodeAtEvent(event);
    if (node) this.nodeDoubleClick.emit(node);
    else this.searchVisible = !this.searchVisible;
  }

  onContextMenu(event: MouseEvent): void {
    event.preventDefault();
    const node = this.findNodeAtEvent(event);
    if (node) {
      this.contextMenu = { x: event.clientX, y: event.clientY, node };
    }
  }

  onNodeClick(node: GraphNode, event: MouseEvent): void {
    if (event.ctrlKey || event.metaKey) return;
    this.selectNode(node);
    this.nodeClick.emit(node);
  }

  onNodeMouseDown(node: GraphNode, event: MouseEvent): void {
    if (event.button === 0) {
      this.dragNode = node.id;
      const rect = this.canvasRef.nativeElement.getBoundingClientRect();
      const mx = (event.clientX - rect.left - this.viewport.x) / this.viewport.scale;
      const my = (event.clientY - rect.top - this.viewport.y) / this.viewport.scale;
      this.dragOffset = { x: mx - this.getNodeX(node), y: my - this.getNodeY(node) };
    }
  }

  onNodeHover(node: GraphNode): void {
    this.highlightedEdgeId = null;
  }

  onNodeBlur(): void {
    if (!this.selectedNodeId) this.highlightedEdgeId = null;
  }

  onEdgeHover(edgeId: string): void {
    this.highlightedEdgeId = edgeId;
  }

  onEdgeBlur(): void {
    this.highlightedEdgeId = null;
  }

  onEdgeClick(edge: GraphEdge): void {
    this.selectedItem = { type: 'edge', id: edge.id, data: edge };
    this.selectionChange.emit(this.selectedItem);
  }

  private findNodeAtEvent(event: MouseEvent): GraphNode | null {
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mx = (event.clientX - rect.left - this.viewport.x) / this.viewport.scale;
    const my = (event.clientY - rect.top - this.viewport.y) / this.viewport.scale;
    for (let i = this.renderedNodes.length - 1; i >= 0; i--) {
      const n = this.renderedNodes[i];
      const nx = this.getNodeX(n), ny = this.getNodeY(n);
      const dx = mx - nx, dy = my - ny;
      if (dx * dx + dy * dy < 400) return n;
    }
    return null;
  }

  private selectNode(node: GraphNode): void {
    this.selectedNodeId = node.id;
    this.selectedItem = { type: 'node', id: node.id, data: node };
    this.selectionChange.emit(this.selectedItem);
  }

  clearSelection(): void {
    this.selectedNodeId = null;
    this.selectedItem = null;
    this.selectionChange.emit(null);
  }

  focusNode(node: GraphNode): void {
    const nx = this.getNodeX(node);
    const ny = this.getNodeY(node);
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    this.viewport = {
      x: rect.width / 2 - nx * this.viewport.scale,
      y: rect.height / 2 - ny * this.viewport.scale,
      scale: this.viewport.scale,
    };
    this.selectNode(node);
  }

  fitToScreen(): void {
    if (this.renderedNodes.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of this.renderedNodes) {
      const x = this.getNodeX(n), y = this.getNodeY(n);
      if (x < minX) minX = x; if (y < minY) minY = y;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    }
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const pad = 60;
    const graphW = maxX - minX + pad * 2;
    const graphH = maxY - minY + pad * 2;
    const scale = Math.min(rect.width / graphW, rect.height / graphH, 2);
    this.viewport = {
      x: (rect.width - (maxX + minX) * scale) / 2,
      y: (rect.height - (maxY + minY) * scale) / 2,
      scale,
    };
    this.viewportChange.emit(this.viewport);
  }

  zoomIn(): void {
    this.viewport = { ...this.viewport, scale: Math.min(5, this.viewport.scale * 1.3) };
  }

  zoomOut(): void {
    this.viewport = { ...this.viewport, scale: Math.max(0.1, this.viewport.scale * 0.7) };
  }

  toggleFullscreen(): void {
    const el = this.canvasRef.nativeElement;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }

  exportSvg(): void {
    const svg = this.svgRef.nativeElement;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const blob = new Blob([svgStr], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'graph-export.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  onLayoutChange(layout: string): void {
    this.layoutType = layout as any;
    this.runLayout();
  }

  onSearch(event: Event): void {
    const q = (event.target as HTMLInputElement).value.toLowerCase();
    if (!q) { this.searchResults = []; return; }
    this.searchResults = this.data.nodes
      .filter((n) => n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
      .slice(0, 10);
  }

  onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.searchVisible = false;
  }

  onContextAction(ev: { action: string; node: GraphNode }): void {
    this.contextMenu = null;
    switch (ev.action) {
      case 'select': this.selectNode(ev.node); break;
      case 'focus': this.focusNode(ev.node); break;
      case 'expand':
      case 'trace':
      case 'feedback':
      case 'inspect':
        this.nodeAction.emit(ev);
        break;
      case 'pin':
        const n = this.layoutNodes.find((ln) => ln.id === ev.node.id);
        if (n) { n.pinned = !n.pinned; if (!n.pinned) { n.fx = undefined; n.fy = undefined; } }
        break;
    }
  }

  private updateGrid(): void {
    const w = this.el.nativeElement.clientWidth || 1200;
    const h = this.el.nativeElement.clientHeight || 800;
    const lines: typeof this.gridLines = [];
    for (let x = 0; x < w; x += 40) lines.push({ x1: x, y1: 0, x2: x, y2: h });
    for (let y = 0; y < h; y += 40) lines.push({ x1: 0, y1: y, x2: w, y2: y });
    this.gridLines = lines;
  }

  getNodeColor(node: GraphNode): string {
    const colors: Record<string, string> = {
      domain: '#1e66f5', stream: '#40a02b', run: '#df8e1d', artifact: '#fe640b',
      user: '#8839ef', feedback: '#ea76cb', suggestion: '#b4befe', gate: '#d20f39',
      template: '#04a5e5', skill: '#179299', calculation: '#df8e1d', export: '#d20f39',
      entity: '#1e66f5', process: '#40a02b', data: '#fe640b',
    };
    return colors[node.type] || '#9ca0b0';
  }

  trackNode(_: number, node: GraphNode): string { return node.id; }
}
