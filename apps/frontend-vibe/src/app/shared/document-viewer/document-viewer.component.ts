import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import {
  DocumentViewerConfig, DocumentData, SheetData, ParagraphContent,
  SlideContent, CellContent, AiContext, Suggestion,
} from './document-viewer.models';
import { DocumentViewerService } from './document-viewer.service';
import { SheetViewerComponent } from './sheet-viewer.component';
import { DocViewerComponent } from './doc-viewer.component';
import { SlideViewerComponent } from './slide-viewer.component';
import { AiChatPanelComponent } from './ai-chat-panel.component';
import { ErrorService } from '../error-handling/error.service';

type ViewMode = 'sheet' | 'doc' | 'slide';

@Component({
  selector: 'app-document-viewer',
  standalone: true,
  imports: [
    CommonModule, ButtonModule, TagModule, TooltipModule,
    SheetViewerComponent, DocViewerComponent, SlideViewerComponent, AiChatPanelComponent,
  ],
  template: `
    <div class="document-viewer">
      <div class="viewer-toolbar">
        <button pButton icon="pi pi-arrow-left"
          class="p-button-rounded p-button-text p-button-sm"
          (click)="goBack()" pTooltip="Back" tooltipPosition="bottom"></button>
        <div class="toolbar-divider"></div>
        <span class="doc-type-badge">{{ config?.documentType }}</span>
        <span class="doc-title doc-title-desktop">{{ config?.documentName || 'Document' }}</span>
        <span class="doc-title-mobile">{{ config?.documentName | slice:0:20 }}{{ (config?.documentName?.length ?? 0) > 20 ? '...' : '' }}</span>
        <div class="toolbar-spacer"></div>
        <button pButton icon="pi pi-minus" class="p-button-rounded p-button-text p-button-sm"
          (click)="zoomOut()" [disabled]="zoom <= 50"></button>
        <span class="zoom-label">{{ zoom }}%</span>
        <button pButton icon="pi pi-plus" class="p-button-rounded p-button-text p-button-sm"
          (click)="zoomIn()" [disabled]="zoom >= 200"></button>
        <div class="toolbar-divider"></div>
        <button pButton icon="pi pi-wave-pulse"
          class="p-button-rounded p-button-text p-button-sm ai-toggle-btn"
          [class.active]="aiPanelOpen"
          [pTooltip]="aiPanelOpen ? 'Close AI' : 'Open AI'"
          tooltipPosition="bottom"
          (click)="toggleAiPanel()"></button>
      </div>

      <div class="viewer-body" [class.ai-open]="aiPanelOpen">
        <div class="viewer-content" [style.transform]="'scale(' + zoom / 100 + ')'" [style.transform-origin]="'top center'">
          @if (loading) {
            <div class="viewer-loading"><i class="pi pi-spin pi-spinner"></i><span>Loading document...</span></div>
          } @else if (error) {
            <div class="viewer-error"><i class="pi pi-exclamation-triangle"></i><span>{{ error }}</span>
              <button pButton label="Retry" class="p-button-sm" (click)="loadDocument()"></button></div>
          } @else if (mode === 'sheet') {
            <app-sheet-viewer [sheets]="documentData?.sheets ?? []"
              (cellSelect)="onCellSelect($event)" (cellEdited)="onCellEdited($event)" />
          } @else if (mode === 'doc') {
            <app-doc-viewer [paragraphs]="documentData?.paragraphs ?? []"
              (paragraphSelect)="onParagraphSelect($event)" />
          } @else if (mode === 'slide') {
            <app-slide-viewer [slides]="documentData?.slides ?? []"
              (elementSelect)="onSlideElementSelect($event)" />
          }
        </div>

        <app-ai-chat-panel
          [(visible)]="aiPanelOpen"
          [context]="aiContext"
          (suggestionApplied)="onSuggestionApplied($event)"
          (suggestionRated)="onSuggestionRated($event)"
        />
      </div>
    </div>
  `,
  styles: [`
    .document-viewer { display: flex; flex-direction: column; height: calc(100vh - 3.25rem); }
    .viewer-toolbar {
      display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 1rem;
      background: #181825; border-bottom: 1px solid #313244; flex-shrink: 0;
    }
    .toolbar-divider { width: 1px; height: 24px; background: #313244; }
    .toolbar-spacer { flex: 1; }
    .doc-type-badge {
      background: rgba(137, 180, 250, 0.15); color: #89b4fa;
      padding: 0.125rem 0.5rem; border-radius: 4px; font-size: 0.75rem; font-weight: 600;
      text-transform: uppercase;
    }
    .doc-title { font-size: 0.875rem; font-weight: 500; color: #cdd6f4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 300px; }
    .doc-title-desktop { display: block; }
    .doc-title-mobile { display: none; }
    @media (max-width: 768px) { .doc-title-desktop { display: none; } .doc-title-mobile { display: block; } .zoom-label { display: none; } }
    .zoom-label { font-size: 0.75rem; color: #6c7086; min-width: 2.5rem; text-align: center; }
    .ai-toggle-btn.active { background: rgba(137, 180, 250, 0.2); color: #89b4fa; }
    .viewer-body { flex: 1; display: flex; overflow: hidden; position: relative; }
    .viewer-content {
      flex: 1; overflow: auto; padding: 1.5rem;
      background: #11111b;
    }
    @media (max-width: 768px) {
      .viewer-content { padding: 0.75rem; }
    }
    .viewer-body.ai-open .viewer-content { width: calc(100% - 360px); }
    @media (max-width: 768px) {
      .viewer-body.ai-open .viewer-content { width: 100%; }
    }
    .viewer-loading, .viewer-error {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 300px; gap: 0.75rem;
    }
    .viewer-loading { color: #6c7086; }
    .viewer-loading i { font-size: 2rem; }
    .viewer-error { color: #f38ba8; }
    .viewer-error i { font-size: 2rem; }
  `],
})
export class DocumentViewerComponent implements OnInit, OnDestroy {
  config: DocumentViewerConfig | null = null;
  documentData: DocumentData | null = null;
  loading = true;
  error: string | null = null;
  zoom = 100;
  aiPanelOpen = false;
  aiContext: AiContext | null = null;
  mode: ViewMode = 'sheet';
  lastAction = '';

  private subs: Subscription[] = [];
  private routeSub: Subscription | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private viewerService: DocumentViewerService,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        const type = (this.route.snapshot.queryParamMap.get('type') || 'xlsx') as 'xlsx' | 'docx' | 'pptx';
        const name = this.route.snapshot.queryParamMap.get('name') || `Document ${id}`;
        const runId = this.route.snapshot.queryParamMap.get('runId') || undefined;
        this.config = { documentId: id, documentType: type, documentName: name, downloadUrl: '', runId };
        this.loadDocument();
      }
    });
    this.subs.push(
      this.viewerService.aiPanelOpen$.subscribe((open) => { this.aiPanelOpen = open; }),
    );
  }

  ngOnDestroy(): void { this.subs.forEach((s) => s.unsubscribe()); this.routeSub?.unsubscribe(); }

  loadDocument(): void {
    if (!this.config) return;
    this.loading = true; this.error = null;
    this.viewerService.getDocumentData(this.config).subscribe({
      next: (data) => { this.documentData = data; this.mode = this.resolveMode(data); this.loading = false; },
      error: (err) => { this.error = 'Failed to load document.'; this.loading = false; this.errorService.showError('Failed to load document', err.status); },
    });
  }

  private resolveMode(data: DocumentData): ViewMode {
    if (data.sheets && data.sheets.length > 0) return 'sheet';
    if (data.slides && data.slides.length > 0) return 'slide';
    return 'doc';
  }

  zoomIn(): void { this.zoom = Math.min(200, this.zoom + 10); }
  zoomOut(): void { this.zoom = Math.max(50, this.zoom - 10); }
  toggleAiPanel(): void { this.viewerService.toggleAiPanel(!this.aiPanelOpen); }

  goBack(): void {
    if (this.config?.runId) this.router.navigate(['/runs', this.config.runId]);
    else this.router.navigate(['/']);
  }

  onCellSelect(cell: CellContent): void {
    const col = String.fromCharCode(65 + cell.col);
    this.aiContext = { type: 'cell', label: `Cell ${col}${cell.row + 1}`, content: cell.value, location: { row: cell.row, col: cell.col } };
    this.lastAction = `Selected cell ${col}${cell.row + 1}`;
    this.viewerService.toggleAiPanel(true);
  }

  onCellEdited(event: { cell: CellContent; newValue: string }): void {
    this.lastAction = `Edited cell: "${event.newValue}"`;
  }

  onParagraphSelect(para: ParagraphContent): void {
    this.aiContext = { type: 'paragraph', label: `Paragraph ${para.id}`, content: para.text, location: { id: para.id } };
    this.lastAction = `Selected paragraph ${para.id}`;
    this.viewerService.toggleAiPanel(true);
  }

  onSlideElementSelect(element: any): void {
    this.aiContext = { type: 'element', label: `Slide element`, content: element.content };
    this.lastAction = `Selected slide element`;
    this.viewerService.toggleAiPanel(true);
  }

  onSuggestionApplied(suggestion: Suggestion): void {
    this.lastAction = `Applied: ${suggestion.title}`;
    this.viewerService.trackSuggestion(suggestion).subscribe();
  }

  onSuggestionRated(event: { suggestion: Suggestion; rating: number }): void {
    this.lastAction = `Rated "${event.suggestion.title}"`;
  }
}
