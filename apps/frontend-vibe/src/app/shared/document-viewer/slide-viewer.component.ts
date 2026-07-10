import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { SlideContent, SlideElement } from './document-viewer.models';

interface TableData {
  headers: string[];
  rows: string[][];
}

@Component({
  selector: 'app-slide-viewer',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  template: `
    <div class="slide-viewer">
      <div class="slide-main">
        <div class="slide-nav">
          <button
            pButton
            icon="pi pi-chevron-left"
            class="p-button-rounded p-button-text"
            [disabled]="currentIndex === 0"
            (click)="prevSlide()"
          ></button>
          <span class="slide-counter">
            {{ currentIndex + 1 }} / {{ slides.length }}
          </span>
          <button
            pButton
            icon="pi pi-chevron-right"
            class="p-button-rounded p-button-text"
            [disabled]="currentIndex === slides.length - 1"
            (click)="nextSlide()"
          ></button>
        </div>

        <div class="slide-stage">
          <div class="slide-canvas">
            @if (currentSlide.title) {
              <div class="slide-title">{{ currentSlide.title }}</div>
            }
            @for (element of currentSlide.elements; track $index) {
              @if (element.type === 'text') {
                <div
                  class="slide-element slide-text"
                  [class.slide-selected]="selectedElement === element"
                  (click)="selectElement(element, $event)"
                >
                  {{ element.content }}
                </div>
              }
              @if (element.type === 'table') {
                <div class="slide-element slide-table-wrapper">
                  @let tableData = parseTable(element.content);
                  @if (tableData.headers.length > 0) {
                    <table class="slide-table">
                      <thead>
                        <tr>
                          @for (h of tableData.headers; track h) {
                            <th>{{ h }}</th>
                          }
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of tableData.rows; track $index) {
                          <tr>
                            @for (cell of row; track $index) {
                              <td>{{ cell }}</td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  }
                </div>
              }
              @if (element.type === 'image' || element.type === 'shape') {
                <div class="slide-element slide-placeholder">
                  <i class="pi" [class.pi-image]="element.type === 'image'" [class.pi-shield]="element.type === 'shape'"></i>
                  <span>{{ element.content }}</span>
                </div>
              }
            }
          </div>
        </div>
      </div>

      <div class="slide-thumbnails">
        @for (slide of slides; track slide.id; let i = $index) {
          <div
            class="slide-thumb"
            [class.active]="i === currentIndex"
            (click)="goToSlide(i)"
          >
            <div class="thumb-number">{{ i + 1 }}</div>
            <div class="thumb-title">{{ slide.title || 'Slide ' + (i + 1) }}</div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .slide-viewer {
      display: flex;
      height: 100%;
      gap: 1rem;
    }

    .slide-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .slide-nav {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 0.5rem;
      flex-shrink: 0;

      .slide-counter {
        font-size: 0.85rem;
        color: #9ca0b0;
        font-weight: 500;
        min-width: 60px;
        text-align: center;
      }
    }

    .slide-stage {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: auto;
      padding: 1rem;
    }

    .slide-canvas {
      width: 100%;
      max-width: 720px;
      min-height: 400px;
      background: #e6e9ef;
      border: 1px solid #ccd0da;
      border-radius: 8px;
      padding: 2rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .slide-title {
      font-size: 1.4rem;
      font-weight: 700;
      color: #4c4f69;
      margin-bottom: 0.75rem;
      padding-bottom: 0.5rem;
      border-bottom: 2px solid #ccd0da;
    }

    .slide-text {
      font-size: 0.95rem;
      color: #4c4f69;
      line-height: 1.5;
      padding: 0.375rem 0.5rem;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.12s;

      &:hover {
        background: rgba(137, 180, 250, 0.04);
      }

      &.slide-selected {
        background: rgba(137, 180, 250, 0.1);
        outline: 1px solid #1e66f5;
        outline-offset: -1px;
      }
    }

    .slide-placeholder {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 1rem;
      background: #eff1f5;
      border: 1px dashed #ccd0da;
      border-radius: 6px;
      color: #9ca0b0;
      font-size: 0.85rem;

      i {
        font-size: 1.25rem;
      }
    }

    .slide-table-wrapper {
      overflow-x: auto;
    }

    .slide-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.8rem;

      th, td {
        border: 1px solid #ccd0da;
        padding: 0.35rem 0.5rem;
        text-align: left;
      }

      th {
        background: #bcc0cc;
        color: #4c4f69;
        font-weight: 600;
      }

      td {
        color: #9ca0b0;
      }
    }

    .slide-thumbnails {
      width: 160px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      overflow-y: auto;
      padding: 0.25rem;
    }

    .slide-thumb {
      padding: 0.5rem;
      background: #e6e9ef;
      border: 1px solid #ccd0da;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.12s;

      &:hover {
        background: #eff1f5;
      }

      &.active {
        border-color: #1e66f5;
        background: rgba(137, 180, 250, 0.08);
      }

      .thumb-number {
        font-size: 0.7rem;
        color: #9ca0b0;
        font-weight: 600;
        margin-bottom: 0.15rem;
      }

      .thumb-title {
        font-size: 0.78rem;
        color: #4c4f69;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  `],
})
export class SlideViewerComponent {
  @Input() slides: SlideContent[] = [];
  @Input() highlightedElementId: string | null = null;
  @Output() elementSelect = new EventEmitter<SlideElement>();
  @Output() slideChange = new EventEmitter<number>();

  currentIndex = 0;
  selectedElement: SlideElement | null = null;

  get currentSlide(): SlideContent {
    return this.slides[this.currentIndex] || { id: 0, elements: [] };
  }

  nextSlide(): void {
    if (this.currentIndex < this.slides.length - 1) {
      this.currentIndex++;
      this.selectedElement = null;
      this.slideChange.emit(this.currentIndex);
    }
  }

  prevSlide(): void {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.selectedElement = null;
      this.slideChange.emit(this.currentIndex);
    }
  }

  goToSlide(index: number): void {
    this.currentIndex = index;
    this.selectedElement = null;
    this.slideChange.emit(index);
  }

  selectElement(element: SlideElement, _event: MouseEvent): void {
    this.selectedElement = element;
    this.elementSelect.emit(element);
  }

  parseTable(content: string): TableData {
    try {
      return JSON.parse(content) as TableData;
    } catch {
      return { headers: [], rows: [] };
    }
  }
}
