import {
  Component, signal, computed, effect, viewChild, input, output,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  BlueprintGraph, BlueprintNode, BlueprintConnection, NodePort,
  NodeType, NODE_TYPE_META, ValidationResult,
} from './blueprint.models';
import { BlueprintService } from './blueprint.service';
import { NodePaletteComponent } from './node-palette.component';
import { PropertiesPanelComponent } from './properties-panel.component';
import { MiniMapComponent } from './mini-map.component';

const NODE_W = 160;
const NODE_H = 60;
export const HEADER_H = 28;
export const PORT_SPACING = 18;

@Component({
  selector: 'app-blueprint-editor',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    NodePaletteComponent, PropertiesPanelComponent, MiniMapComponent,
  ],
  templateUrl: './blueprint-editor.template.html',
  styleUrls: [
    './styles/_blueprint-canvas.scss',
    './styles/_blueprint-node.scss',
    './styles/_blueprint-connections.scss',
    './styles/_blueprint-palette.scss',
  ],
})
export class BlueprintEditorComponent {
  readonly canvasSvg = viewChild<SVGSVGElement>('canvasSvg');
  readonly canvasWrapper = viewChild<HTMLDivElement>('canvasWrapper');
  readonly editorEl = viewChild<HTMLElement>('editorEl');

  readonly blueprintId = input<string | null>(null);
  readonly graphSaved = output<BlueprintGraph>();

  readonly HEADER_H = HEADER_H;
  readonly PORT_SPACING = PORT_SPACING;
  readonly NODE_W = NODE_W;
  readonly NODE_H = NODE_H;

  graph = signal<BlueprintGraph>({
    id: '',
    name: 'Untitled Blueprint',
    nodes: [],
    connections: [],
    metadata: { created: new Date(), updated: new Date(), version: 1 },
  });

  selectedNodeId = signal<string | null>(null);
  selectedConnectionId = signal<string | null>(null);

  offsetX = signal(0);
  offsetY = signal(0);
  scale = signal(1);
  isPanning = signal(false);
  panStart = signal({ x: 0, y: 0 });
  panOffsetStart = signal({ x: 0, y: 0 });

  draggingNodeId = signal<string | null>(null);
  dragStart = signal({ x: 0, y: 0, nodeX: 0, nodeY: 0 });

  drawingConnection = signal<{ sourceNodeId: string; sourcePortId: string; path: string } | null>(null);
  dragOverPortId = signal<string | null>(null);

  contextMenu = signal<{ x: number; y: number; nodeId: string } | null>(null);

  showValidation = signal(false);
  validationResult = signal<ValidationResult | null>(null);

  history = signal<BlueprintGraph[]>([]);
  historyIndex = signal(-1);
  isUndoing = false;

  canvasViewportW = signal(1200);
  canvasViewportH = signal(800);

  selectedNode = computed(() => {
    const id = this.selectedNodeId();
    return id ? this.graph().nodes.find(n => n.id === id) ?? null : null;
  });

  constructor(private service: BlueprintService) {
    effect(() => {
      const id = this.blueprintId();
      if (id) {
        const existing = this.service.getBlueprint(id);
        if (existing) { this.loadGraph(existing); return; }
      }
      const g = this.service.createBlueprint('Untitled Blueprint');
      this.loadGraph(g);
    });
  }

  ngAfterViewInit(): void {
    this.updateViewport();
    this.editorEl()?.focus();
  }

  private updateViewport(): void {
    const el = this.canvasWrapper();
    if (el) {
      this.canvasViewportW.set(el.clientWidth);
      this.canvasViewportH.set(el.clientHeight);
    }
  }

  private loadGraph(graph: BlueprintGraph): void {
    this.graph.set(JSON.parse(JSON.stringify(graph)));
    this.pushHistory();
    setTimeout(() => this.fitToScreen(), 0);
  }

  private pushHistory(): void {
    if (this.isUndoing) return;
    const snapshot = JSON.parse(JSON.stringify(this.graph()));
    this.history.update(h => {
      const idx = this.historyIndex() + 1;
      const trimmed = h.slice(0, idx);
      return [...trimmed, snapshot].slice(-30);
    });
    this.historyIndex.set(this.history().length - 1);
  }

  private emitGraph(): void {
    if (!this.isUndoing) this.pushHistory();
  }

  undo(): void {
    if (this.historyIndex() <= 0) return;
    this.isUndoing = true;
    const newIdx = this.historyIndex() - 1;
    this.graph.set(JSON.parse(JSON.stringify(this.history()[newIdx])));
    this.historyIndex.set(newIdx);
    setTimeout(() => { this.isUndoing = false; }, 0);
  }

  redo(): void {
    if (this.historyIndex() >= this.history().length - 1) return;
    this.isUndoing = true;
    const newIdx = this.historyIndex() + 1;
    this.graph.set(JSON.parse(JSON.stringify(this.history()[newIdx])));
    this.historyIndex.set(newIdx);
    setTimeout(() => { this.isUndoing = false; }, 0);
  }

  zoomIn(): void { this.scale.update(s => Math.min(s * 1.2, 3)); }
  zoomOut(): void { this.scale.update(s => Math.max(s / 1.2, 0.15)); }
  zoomReset(): void { this.scale.set(1); this.offsetX.set(0); this.offsetY.set(0); }

  fitToScreen(): void {
    const nodes = this.graph().nodes;
    if (nodes.length === 0) { this.zoomReset(); return; }
    const minX = Math.min(...nodes.map(n => n.x));
    const minY = Math.min(...nodes.map(n => n.y));
    const maxX = Math.max(...nodes.map(n => n.x + NODE_W));
    const maxY = Math.max(...nodes.map(n => n.y + NODE_H));
    const gW = maxX - minX;
    const gH = maxY - minY;
    const vW = this.canvasViewportW();
    const vH = this.canvasViewportH();
    const s = Math.min(vW / (gW + 80), vH / (gH + 80), 2);
    this.scale.set(s);
    this.offsetX.set((vW - gW * s) / 2 - minX * s);
    this.offsetY.set((vH - gH * s) / 2 - minY * s);
  }

  centerOnNode(nodeId: string): void {
    const node = this.graph().nodes.find(n => n.id === nodeId);
    if (!node) return;
    const vW = this.canvasViewportW();
    const vH = this.canvasViewportH();
    this.offsetX.set(-node.x * this.scale() + vW / 2 - (NODE_W * this.scale()) / 2);
    this.offsetY.set(-node.y * this.scale() + vH / 2 - (NODE_H * this.scale()) / 2);
  }

  autoLayout(): void {
    const g = { ...this.graph() };
    this.service.autoLayout(g);
    this.graph.set(g);
    this.emitGraph();
  }

  save(): void {
    const g = this.graph();
    g.metadata.updated = new Date();
    this.service.saveBlueprint(g);
    this.graphSaved.emit(g);
  }

  validate(): void {
    const result = this.service.validateGraph(this.graph());
    this.validationResult.set(result);
    this.showValidation.set(true);
  }

  // --- Canvas Interaction ---

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const wrapper = this.canvasWrapper();
    if (!wrapper) return;
    const delta = event.deltaY > 0 ? 0.92 : 1.08;
    const newScale = Math.max(0.15, Math.min(3, this.scale() * delta));
    const rect = wrapper.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    this.offsetX.update(o => mx - (mx - o) * (newScale / this.scale()));
    this.offsetY.update(o => my - (my - o) * (newScale / this.scale()));
    this.scale.set(newScale);
  }

  onCanvasMouseDown(event: MouseEvent): void {
    const target = event.target as Node;
    if (target === this.canvasSvg() || (target as HTMLElement).classList.contains('blueprint-canvas')) {
      this.selectedNodeId.set(null);
      this.selectedConnectionId.set(null);
      this.contextMenu.set(null);
    }
    if (event.button === 1 || (event.button === 0 && event.shiftKey)) {
      this.isPanning.set(true);
      this.panStart.set({ x: event.clientX, y: event.clientY });
      this.panOffsetStart.set({ x: this.offsetX(), y: this.offsetY() });
      event.preventDefault();
    }
  }

  onCanvasMouseMove(event: MouseEvent): void {
    if (this.isPanning()) {
      const dx = event.clientX - this.panStart().x;
      const dy = event.clientY - this.panStart().y;
      this.offsetX.set(this.panOffsetStart().x + dx);
      this.offsetY.set(this.panOffsetStart().y + dy);
    }
    if (this.draggingNodeId()) {
      const dx = (event.clientX - this.dragStart().x) / this.scale();
      const dy = (event.clientY - this.dragStart().y) / this.scale();
      const node = this.graph().nodes.find(n => n.id === this.draggingNodeId());
      if (node) {
        node.x = this.dragStart().nodeX + dx;
        node.y = this.dragStart().nodeY + dy;
        this.graph.set({ ...this.graph() });
      }
    }
    if (this.drawingConnection()) {
      const wrapper = this.canvasWrapper();
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      const mx = (event.clientX - rect.left - this.offsetX()) / this.scale();
      const my = (event.clientY - rect.top - this.offsetY()) / this.scale();
      const dc = this.drawingConnection()!;
      const srcNode = this.graph().nodes.find(n => n.id === dc.sourceNodeId);
      if (srcNode) {
        const outPortIdx = srcNode.outputs.findIndex(p => p.id === dc.sourcePortId);
        if (outPortIdx >= 0) {
          const sx = srcNode.x + NODE_W;
          const sy = srcNode.y + HEADER_H + 16 + outPortIdx * PORT_SPACING;
          const cx1 = sx + Math.abs(mx - sx) / 2;
          const cy1 = sy;
          const cx2 = mx - Math.abs(mx - sx) / 2;
          const cy2 = my;
          const path = `M${sx},${sy} C${cx1},${cy1} ${cx2},${cy2} ${mx},${my}`;
          this.drawingConnection.set({ ...dc, path });
        }
      }
    }
  }

  onCanvasMouseUp(_event?: MouseEvent): void {
    if (this.isPanning()) this.isPanning.set(false);
    if (this.draggingNodeId()) {
      this.draggingNodeId.set(null);
      this.emitGraph();
    }
    if (this.drawingConnection()) {
      this.drawingConnection.set(null);
      this.dragOverPortId.set(null);
    }
  }

  // --- Node Interaction ---

  onNodeMouseDown(event: MouseEvent, node: BlueprintNode): void {
    if (event.button === 0 && !event.shiftKey) {
      this.draggingNodeId.set(node.id);
      this.dragStart.set({ x: event.clientX, y: event.clientY, nodeX: node.x, nodeY: node.y });
      event.stopPropagation();
    }
  }

  selectNode(nodeId: string, event: MouseEvent): void {
    event.stopPropagation();
    this.selectedNodeId.set(nodeId);
    this.selectedConnectionId.set(null);
  }

  onNodeContextMenu(event: MouseEvent, node: BlueprintNode): void {
    event.preventDefault();
    event.stopPropagation();
    this.selectedNodeId.set(node.id);
    this.contextMenu.set({ x: event.offsetX, y: event.offsetY, nodeId: node.id });
  }

  duplicateNode(nodeId: string): void {
    const g = this.graph();
    const clone = this.service.duplicateNode(g, nodeId);
    if (clone) {
      this.graph.set({ ...g, nodes: [...g.nodes] });
      this.selectedNodeId.set(clone.id);
      this.emitGraph();
    }
  }

  deleteNode(nodeId: string): void {
    const g = { ...this.graph(), nodes: [...this.graph().nodes], connections: [...this.graph().connections] };
    this.service.removeNode(g, nodeId);
    this.graph.set(g);
    if (this.selectedNodeId() === nodeId) this.selectedNodeId.set(null);
    this.emitGraph();
  }

  disconnectNode(nodeId: string): void {
    const g = { ...this.graph(), connections: [...this.graph().connections] };
    const toRemove = g.connections.filter(c => c.sourceNodeId === nodeId || c.targetNodeId === nodeId);
    for (const conn of toRemove) {
      this.service.removeConnection(g, conn.id);
    }
    this.graph.set(g);
    this.emitGraph();
  }

  // --- Port Interaction ---

  onPortMouseDown(event: MouseEvent, node: BlueprintNode, port: NodePort, side: 'input' | 'output'): void {
    if (side === 'output') {
      event.stopPropagation();
      this.drawingConnection.set({ sourceNodeId: node.id, sourcePortId: port.id, path: '' });
    }
  }

  onPortMouseUp(event: MouseEvent, node: BlueprintNode, port: NodePort, side: 'input' | 'output'): void {
    const dc = this.drawingConnection();
    if (dc && side === 'input' && dc.sourceNodeId !== node.id) {
      const g = { ...this.graph(), nodes: [...this.graph().nodes], connections: [...this.graph().connections] };
      const conn = this.service.addConnection(
        g,
        { nodeId: dc.sourceNodeId, portId: dc.sourcePortId },
        { nodeId: node.id, portId: port.id }
      );
      if (conn) {
        this.graph.set(g);
        this.emitGraph();
      }
    }
    this.drawingConnection.set(null);
    this.dragOverPortId.set(null);
    event.stopPropagation();
  }

  // --- Connection Interaction ---

  selectConnection(connId: string, event: MouseEvent): void {
    event.stopPropagation();
    this.selectedConnectionId.set(connId);
    this.selectedNodeId.set(null);
  }

  removeConnection(connId: string): void {
    const g = { ...this.graph(), connections: [...this.graph().connections], nodes: [...this.graph().nodes] };
    this.service.removeConnection(g, connId);
    this.graph.set(g);
    this.selectedConnectionId.set(null);
    this.emitGraph();
  }

  // --- Drop from Palette ---

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    const type = event.dataTransfer?.getData('application/node-type') as NodeType;
    if (!type || !NODE_TYPE_META[type]) return;
    const wrapper = this.canvasWrapper();
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const x = (event.clientX - rect.left - this.offsetX()) / this.scale() - NODE_W / 2;
    const y = (event.clientY - rect.top - this.offsetY()) / this.scale() - 30;
    this.onNodeDrop(type, x, y);
  }

  onNodeDrop(type: NodeType, x: number, y: number): void {
    const g = { ...this.graph(), nodes: [...this.graph().nodes], connections: [...this.graph().connections] };
    const node = this.service.addNode(g, type, x, y);
    this.graph.set(g);
    this.selectedNodeId.set(node.id);
    this.emitGraph();
  }

  // --- Properties Panel ---

  onNodeLabelChange(label: string): void {
    const id = this.selectedNodeId();
    if (!id) return;
    const g = { ...this.graph(), nodes: this.graph().nodes.map(n => n.id === id ? { ...n, label } : n) };
    this.graph.set(g);
    this.emitGraph();
  }

  onNodeConfigChange(config: Record<string, unknown>): void {
    const id = this.selectedNodeId();
    if (!id) return;
    const g = {
      ...this.graph(),
      nodes: this.graph().nodes.map(n => n.id === id ? { ...n, config: { ...n.config, ...config } } : n),
    };
    this.graph.set(g);
    this.emitGraph();
  }

  // --- Mini Map ---

  onMiniMapPan(pos: { x: number; y: number }): void {
    this.offsetX.set(-pos.x + this.canvasViewportW() / 2);
    this.offsetY.set(-pos.y + this.canvasViewportH() / 2);
  }

  // --- Keyboard ---

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key.toLowerCase()) {
        case 'z':
          event.shiftKey ? this.redo() : this.undo();
          event.preventDefault();
          break;
        case 's':
          event.preventDefault();
          this.save();
          break;
      }
    }
    const tag = (event.target as HTMLElement).tagName;
    if ((event.key === 'Delete' || event.key === 'Backspace') && tag !== 'INPUT' && tag !== 'TEXTAREA') {
      if (this.selectedConnectionId()) this.removeConnection(this.selectedConnectionId()!);
      else if (this.selectedNodeId()) this.deleteNode(this.selectedNodeId()!);
    }
    if (event.key === 'Escape') {
      this.contextMenu.set(null);
      this.showValidation.set(false);
    }
  }

  // --- Connection path ---

  connectionPath(conn: BlueprintConnection): string | null {
    const srcNode = this.graph().nodes.find(n => n.id === conn.sourceNodeId);
    const tgtNode = this.graph().nodes.find(n => n.id === conn.targetNodeId);
    if (!srcNode || !tgtNode) return null;
    const srcPortIdx = srcNode.outputs.findIndex(p => p.id === conn.sourcePortId);
    const tgtPortIdx = tgtNode.inputs.findIndex(p => p.id === conn.targetPortId);
    if (srcPortIdx < 0 || tgtPortIdx < 0) return null;
    const sx = srcNode.x + NODE_W;
    const sy = srcNode.y + HEADER_H + 16 + srcPortIdx * PORT_SPACING;
    const tx = tgtNode.x;
    const ty = tgtNode.y + HEADER_H + 16 + tgtPortIdx * PORT_SPACING;
    const dx = Math.max(Math.abs(tx - sx) * 0.5, 40);
    return `M${sx},${sy} C${sx + dx},${sy} ${tx - dx},${ty} ${tx},${ty}`;
  }

  onNameChange(name: string): void {
    this.graph.update(g => ({ ...g, name }));
  }

  closeContextMenu(): void {
    this.contextMenu.set(null);
  }
}
