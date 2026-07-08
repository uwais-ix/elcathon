import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import {
  DocumentViewerConfig,
  DocumentData,
  SheetData,
  ParagraphContent,
  SlideContent,
  CellContent,
  AiContext,
  Suggestion,
} from './document-viewer.models';
import { DocumentViewerService } from './document-viewer.service';
import { SheetViewerComponent } from './sheet-viewer.component';
import { DocViewerComponent } from './doc-viewer.component';
import { SlideViewerComponent } from './slide-viewer.component';
import { AiChatPanelComponent } from './ai-chat-panel.component';

type ViewMode = 'sheet' | 'doc' | 'slide';

@Component({
  selector: 'app-document-viewer',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    TagModule,
    TooltipModule,
    SheetViewerComponent,
    DocViewerComponent,
    SlideViewerComponent,
    AiChatPanelComponent,
  ],
  template: `
    <div class="document-viewer">
      <div class="viewer-toolbar">
        <button
          pButton
          icon="pi pi-arrow-left"
          class="p-button-rounded p-button-text p-button-sm"
          (click)="goBack()"
          pTooltip="Back"
          tooltipPosition="bottom"
        ></button>

        <div class="toolbar-divider"></div>

        <span class="doc-type-badge">{{ config?.documentType }}</span>
        <span class="doc-title">{{ config?.documentName || 'Document' }}</span>

        <div class="toolbar-spacer"></div>

        <button
          pButton
          icon="pi pi-minus"
          class="p-button-rounded p-button-text p-button-sm"
          (click)="zoomOut()"
          [disabled]="zoom <= 50"
        ></button>
        <span class="zoom-label">{{ zoom }}%</span>
        <button
          pButton
          icon="pi pi-plus"
          class="p-button-rounded p-button-text p-button-sm"
          (click)="zoomIn()"
          [disabled]="zoom >= 200"
        ></button>

        <div class="toolbar-divider"></div>

        <button
          pButton
          icon="pi pi-wave-pulse"
          class="p-button-rounded p-button-text p-button-sm ai-toggle-btn"
          [class.active]="aiPanelOpen"
          [pTooltip]="aiPanelOpen ? 'Close AI Assistant' : 'Open AI Assistant'"
          tooltipPosition="bottom"
          (click)="toggleAiPanel()"
        ></button>
      </div>

      <div class="viewer-body">
        <div class="viewer-content" [style.transform]="'scale(' + zoom / 100 + ')'" [style.transform-origin]="'top center'">
          @if (loading) {
            <div class="viewer-loading">
              <i class="pi pi-spin pi-spinner"></i>
              <span>Loading document...</span>
            </div>
          } @else if (error) {
            <div class="viewer-error">
              <i class="pi pi-exclamation-triangle"></i>
              <span>{{ error }}</span>
              <button pButton label="Retry" class="p-button-sm" (click)="loadDocument()"></button>
            </div>
          } @else if (mode === 'sheet') {
            <app-sheet-viewer
              [sheets]="documentData?.sheets ?? []"
              (cellSelect)="onCellSelect($event)"
              (cellEdited)="onCellEdited($event)"
            />
          } @else if (mode === 'doc') {
            <app-doc-viewer
              [paragraphs]="documentData?.paragraphs ?? []"
              (paragraphSelect)="onParagraphSelect($event)"
            />
          } @else if (mode === 'slide') {
            <app-slide-viewer
              [slides]="documentData?.slides ?? []"
              (elementSelect)="onSlideElementSelect($event)"
            />
          }
        </div>

        <app-ai-chat-panel
          [(visible)]="aiPanelOpen"
          [context]="aiContext"
          (suggestionApplied)="onSuggestionApplied($event)"
          (suggestionRated)="onSuggestionRated($event)"
        />
      </div>

      <div class="viewer-feedback">
        <span>AI-powered document viewer</span>
        <div class="feedback-spacer"></div>
        @if (lastAction) {
          <span class="last-action">{{ lastAction }}</span>
        }
      </div>
    </div>
  `,
  styles: [`
    .viewer-loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 300px;
      gap: 0.75rem;
      color: #6c7086;

      i {
        font-size: 2rem;
      }

      span {
        font-size: 0.9rem;
      }
    }

    .viewer-error {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 300px;
      gap: 0.75rem;
      color: #f38ba8;

      i {
        font-size: 2rem;
      }

      span {
        font-size: 0.9rem;
      }
    }

    .last-action {
      font-size: 0.78rem;
      color: #6c7086;
      font-style: italic;
    }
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
  ) {}

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        const type = (this.route.snapshot.queryParamMap.get('type') || 'xlsx') as 'xlsx' | 'docx' | 'pptx';
        const name = this.route.snapshot.queryParamMap.get('name') || `Document ${id}`;
        const runId = this.route.snapshot.queryParamMap.get('runId') || undefined;

        this.config = {
          documentId: id,
          documentType: type,
          documentName: name,
          downloadUrl: '',
          runId,
        };

        this.loadDocument();
      }
    });

    this.subs.push(
      this.viewerService.aiPanelOpen$.subscribe((open) => {
        this.aiPanelOpen = open;
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    this.routeSub?.unsubscribe();
  }

  loadDocument(): void {
    if (!this.config) return;
    this.loading = true;
    this.error = null;

    this.viewerService.getDocumentData(this.config).subscribe({
      next: (data) => {
        this.documentData = data;
        this.mode = this.resolveMode(data);
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load document. Please try again.';
        this.loading = false;
      },
    });
  }

  private resolveMode(data: DocumentData): ViewMode {
    if (data.sheets && data.sheets.length > 0) return 'sheet';
    if (data.slides && data.slides.length > 0) return 'slide';
    return 'doc';
  }

  zoomIn(): void {
    this.zoom = Math.min(200, this.zoom + 10);
  }

  zoomOut(): void {
    this.zoom = Math.max(50, this.zoom - 10);
  }

  toggleAiPanel(): void {
    this.viewerService.toggleAiPanel(!this.aiPanelOpen);
  }

  goBack(): void {
    if (this.config?.runId) {
      this.router.navigate(['/runs', this.config.runId]);
    } else {
      this.router.navigate(['/']);
    }
  }

  onCellSelect(cell: CellContent): void {
    const col = String.fromCharCode(65 + cell.col);
    this.aiContext = {
      type: 'cell',
      label: `Cell ${col}${cell.row + 1} (${cell.value})`,
      content: cell.value,
      location: { row: cell.row, col: cell.col },
    };
    this.lastAction = `Selected cell ${col}${cell.row + 1}`;
    this.viewerService.toggleAiPanel(true);
  }

  onCellEdited(event: { cell: CellContent; newValue: string }): void {
    const col = String.fromCharCode(65 + event.cell.col);
    this.lastAction = `Edited cell ${col}${event.cell.row + 1}: "${event.newValue}"`;
  }

  onParagraphSelect(para: ParagraphContent): void {
    this.aiContext = {
      type: 'paragraph',
      label: `Paragraph ${para.id} (${para.text.substring(0, 40)}...)`,
      content: para.text,
      location: { id: para.id },
    };
    this.lastAction = `Selected paragraph ${para.id}`;
    this.viewerService.toggleAiPanel(true);
  }

  onSlideElementSelect(element: any): void {
    this.aiContext = {
      type: 'element',
      label: `Slide element: ${element.content.substring(0, 40)}`,
      content: element.content,
    };
    this.lastAction = `Selected slide element`;
    this.viewerService.toggleAiPanel(true);
  }

  onSuggestionApplied(suggestion: Suggestion): void {
    this.lastAction = `Applied suggestion: ${suggestion.title}`;
    this.viewerService.trackSuggestion(suggestion).subscribe();
  }

  onSuggestionRated(event: { suggestion: Suggestion; rating: number }): void {
    this.lastAction = `Rated suggestion "${event.suggestion.title}": ${event.rating === 1 ? 'thumbs up' : 'thumbs down'}`;
  }
}
