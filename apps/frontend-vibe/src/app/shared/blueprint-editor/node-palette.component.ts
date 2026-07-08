import { Component, EventEmitter, Output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NodeType, NODE_TYPE_META, CATEGORIES } from './blueprint.models';

@Component({
  selector: 'app-node-palette',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="node-palette">
      <div class="palette-header">
        <h4>Node Palette</h4>
      </div>
      <div class="palette-search">
        <input
          type="text"
          placeholder="Search nodes..."
          [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)"
        />
      </div>
      <div class="palette-categories">
        @for (cat of filteredCategories(); track cat) {
          <div class="palette-category">
            <div class="category-title">{{ cat }}</div>
            @for (node of nodesByCategory()[cat] || []; track node.type) {
              <div
                class="palette-node-item"
                draggable="true"
                (dragstart)="onDragStart($event, node.type)"
              >
                <span class="node-color-dot" [style.background]="node.color"></span>
                <span class="node-item-icon">{{ node.icon }}</span>
                <div class="node-item-info">
                  <div class="node-item-label">{{ node.label }}</div>
                  <div class="node-item-desc">{{ node.description }}</div>
                </div>
              </div>
            }
          </div>
        }
      </div>
      @if (recent().length > 0) {
        <div class="palette-recent">
          <div class="recent-title">Recently Used</div>
          @for (type of recent(); track type) {
            <div
              class="palette-node-item"
              draggable="true"
              (dragstart)="onDragStart($event, type)"
            >
              <span class="node-color-dot" [style.background]="NODE_TYPE_META[type].color"></span>
              <span class="node-item-icon">{{ NODE_TYPE_META[type].icon }}</span>
              <div class="node-item-info">
                <div class="node-item-label">{{ NODE_TYPE_META[type].label }}</div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`:host { display: contents; }`],
})
export class NodePaletteComponent {
  @Output() nodeDrop = new EventEmitter<{ type: NodeType; x: number; y: number }>();

  NODE_TYPE_META = NODE_TYPE_META;
  searchQuery = signal('');
  recent = signal<NodeType[]>([]);

  nodesByCategory = computed(() => {
    const entries = Object.entries(NODE_TYPE_META) as [NodeType, typeof NODE_TYPE_META[NodeType]][];
    const groups: Record<string, { type: NodeType; color: string; icon: string; label: string; description: string }[]> = {};
    for (const [type, meta] of entries) {
      if (this.searchQuery()) {
        const q = this.searchQuery().toLowerCase();
        if (!meta.label.toLowerCase().includes(q) && !meta.description.toLowerCase().includes(q)) continue;
      }
      groups[meta.category] = groups[meta.category] || [];
      groups[meta.category].push({ type, ...meta });
    }
    return groups;
  });

  filteredCategories = computed(() =>
    CATEGORIES.filter(c => this.nodesByCategory()[c]?.length > 0)
  );

  onDragStart(event: DragEvent, type: NodeType): void {
    event.dataTransfer?.setData('application/node-type', type);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  addRecent(type: NodeType): void {
    this.recent.update(r => {
      const filtered = r.filter(t => t !== type);
      return [type, ...filtered].slice(0, 5);
    });
  }
}
