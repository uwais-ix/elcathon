import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ParagraphContent } from './document-viewer.models';

@Component({
  selector: 'app-doc-viewer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="doc-viewer">
      @for (para of paragraphs; track para.id; let i = $index) {
        <div
          class="doc-paragraph"
          [class.doc-heading-1]="para.style === 'heading' && para.level === 1"
          [class.doc-heading-2]="para.style === 'heading' && para.level === 2"
          [class.doc-heading-3]="para.style === 'heading' && para.level === 3"
          [class.doc-subtitle]="para.style === 'subtitle'"
          [class.doc-empty]="!para.text.trim()"
          [class.doc-selected]="selectedPara?.id === para.id"
          [class.doc-has-comment]="para.comments && para.comments.length > 0"
          (click)="selectParagraph(para, $event)"
        >
          @if (para.text) {
            <p>{{ para.text }}</p>
          } @else {
            <br />
          }

          @if (para.comments && para.comments.length > 0) {
            <div class="doc-comments">
              @for (comment of para.comments; track comment) {
                <div class="doc-comment">
                  <i class="pi pi-comment"></i>
                  <span>{{ comment }}</span>
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .doc-viewer {
      max-width: 800px;
      margin: 0 auto;
      padding: 1rem 0;
    }

    .doc-paragraph {
      padding: 0.25rem 0.5rem;
      margin: 0.125rem 0;
      border-radius: 4px;
      border-left: 3px solid transparent;
      cursor: pointer;
      transition: all 0.12s;

      &:hover {
        background: rgba(137, 180, 250, 0.04);
      }

      &.doc-selected {
        background: rgba(137, 180, 250, 0.1);
        border-left-color: #89b4fa;
      }

      &.doc-has-comment {
        border-left-color: #f9e2af;
      }

      p {
        margin: 0;
        line-height: 1.65;
        color: #cdd6f4;
      }

      &.doc-heading-1 p {
        font-size: 1.5rem;
        font-weight: 700;
        color: #cdd6f4;
        margin: 1.25rem 0 0.5rem;
      }

      &.doc-heading-2 p {
        font-size: 1.2rem;
        font-weight: 600;
        color: #cdd6f4;
        margin: 1rem 0 0.375rem;
      }

      &.doc-heading-3 p {
        font-size: 1.05rem;
        font-weight: 600;
        color: #a6adc8;
        margin: 0.75rem 0 0.25rem;
      }

      &.doc-subtitle p {
        font-size: 0.95rem;
        color: #6c7086;
        font-style: italic;
      }

      &.doc-empty {
        padding: 0.125rem 0.5rem;
      }
    }

    .doc-comments {
      margin-top: 0.375rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .doc-comment {
      display: flex;
      align-items: flex-start;
      gap: 0.375rem;
      padding: 0.375rem 0.5rem;
      background: rgba(249, 226, 175, 0.06);
      border: 1px solid rgba(249, 226, 175, 0.15);
      border-radius: 4px;
      font-size: 0.78rem;
      color: #f9e2af;

      i {
        font-size: 0.7rem;
        margin-top: 0.15rem;
        flex-shrink: 0;
      }

      span {
        line-height: 1.4;
      }
    }
  `],
})
export class DocViewerComponent {
  @Input() paragraphs: ParagraphContent[] = [];
  @Input() highlightedParaId: string | null = null;
  @Output() paragraphSelect = new EventEmitter<ParagraphContent>();
  @Output() paragraphContextMenu = new EventEmitter<{ para: ParagraphContent; event: MouseEvent }>();

  selectedPara: ParagraphContent | null = null;

  selectParagraph(para: ParagraphContent, event: MouseEvent): void {
    this.selectedPara = para;
    this.paragraphSelect.emit(para);
  }
}
