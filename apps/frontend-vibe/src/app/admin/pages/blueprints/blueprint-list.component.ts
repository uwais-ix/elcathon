import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BlueprintService } from '../../../shared/blueprint-editor/blueprint.service';
import { BlueprintGraph } from '../../../shared/blueprint-editor/blueprint.models';

@Component({
  selector: 'app-blueprint-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2>Blueprints</h2>
          <p class="text-muted">Visual graph-based calculation and logic editors</p>
        </div>
        <button class="btn-primary" (click)="createNew()">
          + New Blueprint
        </button>
      </div>

      @if (searchQuery()) {
        <div class="search-bar">
          <input
            type="text"
            placeholder="Search blueprints..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            class="search-input"
          />
        </div>
      }

      @if (filteredBlueprints().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">⊡</div>
          <h3>No blueprints yet</h3>
          <p>Create your first visual blueprint to define business logic and calculations.</p>
          <button class="btn-primary" (click)="createNew()">Create Blueprint</button>
        </div>
      } @else {
        <div class="blueprint-grid">
          @for (bp of filteredBlueprints(); track bp.id) {
            <div class="blueprint-card" (click)="openEditor(bp.id)">
              <div class="card-preview">
                <svg class="preview-svg" viewBox="0 0 200 120">
                  @for (node of bp.nodes.slice(0, 5); track node.id; let i = $index) {
                    <rect
                      [attr.x]="10 + (i % 3) * 60"
                      [attr.y]="15 + Math.floor(i / 3) * 45"
                      width="50" height="30"
                      [attr.fill]="node.color || '#8c8fa1'"
                      rx="4" ry="4"
                      opacity="0.7"
                    />
                  }
                  @if (bp.nodes.length > 5) {
                    <text x="180" y="110" fill="#9ca0b0" font-size="8" text-anchor="end">
                      +{{ bp.nodes.length - 5 }} more
                    </text>
                  }
                </svg>
              </div>
              <div class="card-body">
                <h4>{{ bp.name }}</h4>
                <div class="card-meta">
                  <span>{{ bp.nodes.length }} nodes</span>
                  <span>{{ bp.connections.length }} connections</span>
                </div>
                <div class="card-date">
                  Updated {{ bp.metadata.updated | date:'mediumDate' }}
                </div>
              </div>
              <button class="card-delete" (click)="deleteBlueprint($event, bp.id)" title="Delete">
                <i class="pi pi-trash"></i>
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .page { padding: 1.5rem 2rem; max-width: 1200px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 2rem; }
    .page-header h2 { margin: 0 0 0.25rem; font-size: 1.5rem; font-weight: 700; color: #4c4f69; }
    .text-muted { color: #9ca0b0; font-size: 0.875rem; margin: 0; }
    .btn-primary {
      background: #1e66f5; color: #eff1f5; border: none; padding: 0.6rem 1.2rem;
      border-radius: 6px; font-weight: 600; font-size: 0.85rem; cursor: pointer;
      transition: background 0.15s;
    }
    .btn-primary:hover { background: #74c7ec; }
    .search-bar { margin-bottom: 1rem; }
    .search-input {
      width: 100%; max-width: 400px; padding: 0.5rem 0.75rem;
      background: #eff1f5; border: 1px solid #ccd0da; border-radius: 6px;
      color: #4c4f69; font-size: 0.85rem; outline: none; box-sizing: border-box;
    }
    .search-input:focus { border-color: #1e66f5; }
    .empty-state {
      text-align: center; padding: 4rem 2rem; color: #9ca0b0;
    }
    .empty-icon { font-size: 3rem; margin-bottom: 1rem; }
    .empty-state h3 { color: #9ca0b0; margin: 0 0 0.5rem; }
    .empty-state p { max-width: 400px; margin: 0 auto 1.5rem; font-size: 0.9rem; }
    .blueprint-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }
    .blueprint-card {
      background: #eff1f5; border: 1px solid #ccd0da; border-radius: 10px;
      overflow: hidden; cursor: pointer; transition: all 0.15s; position: relative;
    }
    .blueprint-card:hover { border-color: #1e66f5; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); }
    .card-preview {
      height: 100px; background: #e6e9ef; border-bottom: 1px solid #ccd0da;
      display: flex; align-items: center; justify-content: center;
    }
    .preview-svg { width: 100%; height: 100%; }
    .card-body { padding: 0.75rem 1rem; }
    .card-body h4 { margin: 0 0 0.4rem; font-size: 0.95rem; font-weight: 600; color: #4c4f69; }
    .card-meta { display: flex; gap: 1rem; font-size: 0.75rem; color: #9ca0b0; }
    .card-date { font-size: 0.7rem; color: #8c8fa1; margin-top: 0.3rem; }
    .card-delete {
      position: absolute; top: 0.5rem; right: 0.5rem;
      background: rgba(243,139,168,0.1); border: none; color: #d20f39;
      width: 28px; height: 28px; border-radius: 6px; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      opacity: 0; transition: opacity 0.15s;
    }
    .blueprint-card:hover .card-delete { opacity: 1; }
    .card-delete:hover { background: rgba(243,139,168,0.2); }
  `],
})
export class AdminBlueprintListComponent {
  searchQuery = signal('');
  Math = Math;

  blueprints = signal<BlueprintGraph[]>([]);

  filteredBlueprints = computed(() => {
    const q = this.searchQuery().toLowerCase();
    return this.blueprints().filter(bp => !q || bp.name.toLowerCase().includes(q));
  });

  constructor(
    private service: BlueprintService,
    private router: Router,
  ) {
    this.service.blueprints$().subscribe(list => this.blueprints.set(list));
  }

  createNew(): void {
    const graph = this.service.createBlueprint('New Blueprint');
    this.router.navigate(['/admin', 'blueprints', graph.id]);
  }

  openEditor(id: string): void {
    this.router.navigate(['/admin', 'blueprints', id]);
  }

  deleteBlueprint(event: Event, id: string): void {
    event.stopPropagation();
    if (confirm('Delete this blueprint permanently?')) {
      this.service.deleteBlueprint(id);
    }
  }
}
