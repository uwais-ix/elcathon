import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SheetData, CellContent, CellStyle } from './document-viewer.models';

@Component({
  selector: 'app-sheet-viewer',
  standalone: true,
  imports: [CommonModule, FormsModule, TooltipModule, ButtonModule, InputTextModule],
  template: `
    <div class="sheet-viewer">
      <div class="sheet-tabs">
        @for (sheet of sheets; track sheet.name; let i = $index) {
          <div
            class="sheet-tab"
            [class.active]="i === activeSheet"
            (click)="selectSheet(i)"
          >
            {{ sheet.name }}
          </div>
        }
      </div>

      <div class="sheet-grid-wrapper">
        <table class="sheet-grid">
          <thead>
            <tr>
              <th class="row-header"></th>
              @for (col of columns; track col) {
                <th>{{ col }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of currentSheet?.rows; track $index; let r = $index) {
              <tr>
                <td class="row-header">{{ r + 1 }}</td>
                @for (cell of row; track $index; let c = $index) {
                  <td
                    [class.cell-highlighted]="isHighlighted(r, c)"
                    [class.cell-selected]="isSelected(r, c)"
                    [class.cell-editing]="editingCell?.row === r && editingCell?.col === c"
                    [ngStyle]="getCellStyles(cell.style)"
                    (click)="selectCell(r, c, $event)"
                    (dblclick)="startEdit(r, c)"
                    [pTooltip]="getCellTooltip(cell)"
                    tooltipPosition="top"
                  >
                    @if (editingCell?.row === r && editingCell?.col === c) {
                      <input
                        pInputText
                        type="text"
                        [(ngModel)]="editValue"
                        (blur)="finishEdit()"
                        (keydown.enter)="finishEdit()"
                        (keydown.escape)="cancelEdit()"
                        autofocus
                      />
                    } @else {
                      <span>{{ cell.value }}</span>
                      @if (cellHasSuggestion(r, c)) {
                        <span class="suggestion-dot"></span>
                      }
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; height: 100%; }

    .sheet-viewer {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .sheet-tabs {
      display: flex;
      gap: 0.125rem;
      padding: 0 0.5rem;
      background: #11111b;
      border-bottom: 1px solid #313244;
      flex-shrink: 0;
      overflow-x: auto;

      .sheet-tab {
        padding: 0.4rem 0.75rem;
        font-size: 0.8rem;
        color: #6c7086;
        cursor: pointer;
        border-bottom: 2px solid transparent;
        white-space: nowrap;
        transition: all 0.15s;
        user-select: none;

        &:hover {
          color: #a6adc8;
          background: rgba(137, 180, 250, 0.05);
        }

        &.active {
          color: #89b4fa;
          border-bottom-color: #89b4fa;
        }
      }
    }

    .sheet-grid-wrapper {
      flex: 1;
      overflow: auto;
      padding: 0.5rem;
    }

    .sheet-grid {
      border-collapse: collapse;
      font-size: 0.8125rem;
      min-width: 100%;

      th, td {
        border: 1px solid #313244;
        padding: 0.3rem 0.5rem;
        text-align: left;
        white-space: nowrap;
        min-width: 80px;
        max-width: 300px;
        overflow: hidden;
        text-overflow: ellipsis;
        position: relative;
      }

      th {
        background: #181825;
        color: #6c7086;
        font-weight: 600;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        position: sticky;
        top: 0;
        z-index: 2;
      }

      .row-header {
        background: #181825;
        color: #6c7086;
        font-weight: 600;
        font-size: 0.75rem;
        text-align: center;
        min-width: 32px;
        width: 32px;
        position: sticky;
        left: 0;
        z-index: 1;
      }

      td {
        &.cell-highlighted {
          background: rgba(137, 180, 250, 0.12);
          outline: 2px solid #89b4fa;
          outline-offset: -2px;
        }

        &.cell-selected {
          background: rgba(137, 180, 250, 0.2);
          outline: 2px solid #89b4fa;
          outline-offset: -2px;
        }

        &:hover {
          background: rgba(137, 180, 250, 0.06);
        }
      }

      .cell-editing {
        padding: 0;

        input {
          width: 100%;
          height: 100%;
          border: none;
          outline: none;
          background: #11111b;
          color: #cdd6f4;
          font-size: inherit;
          font-family: inherit;
          padding: 0.3rem 0.5rem;
        }
      }
    }

    .suggestion-dot {
      position: absolute;
      top: 1px;
      right: 1px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #89b4fa;
      opacity: 0.7;
      cursor: pointer;
    }
  `],
})
export class SheetViewerComponent {
  @Input() sheets: SheetData[] = [];
  @Input() highlightedCells: { row: number; col: number }[] = [];
  @Output() cellSelect = new EventEmitter<CellContent>();
  @Output() cellEdited = new EventEmitter<{ cell: CellContent; newValue: string }>();

  activeSheet = 0;
  selectedCell: CellContent | null = null;
  editingCell: { row: number; col: number } | null = null;
  editValue = '';

  get currentSheet(): SheetData | undefined {
    return this.sheets[this.activeSheet];
  }

  get columns(): string[] {
    const maxCols = this.currentSheet
      ? Math.max(...this.currentSheet.rows.map((r) => r.length), 0)
      : 0;
    return Array.from({ length: maxCols }, (_, i) => String.fromCharCode(65 + i));
  }

  selectSheet(index: number): void {
    this.activeSheet = index;
    this.selectedCell = null;
    this.editingCell = null;
  }

  selectCell(row: number, col: number, _event: MouseEvent): void {
    const cell = this.currentSheet?.rows[row]?.[col];
    if (cell) {
      this.selectedCell = cell;
      this.cellSelect.emit(cell);
    }
  }

  isHighlighted(row: number, col: number): boolean {
    return this.highlightedCells.some((h) => h.row === row && h.col === col);
  }

  isSelected(row: number, col: number): boolean {
    return this.selectedCell?.row === row && this.selectedCell?.col === col;
  }

  startEdit(row: number, col: number): void {
    const cell = this.currentSheet?.rows[row]?.[col];
    if (cell) {
      this.editingCell = { row, col };
      this.editValue = cell.value;
    }
  }

  finishEdit(): void {
    if (this.editingCell) {
      const cell = this.currentSheet?.rows[this.editingCell.row]?.[this.editingCell.col];
      if (cell && this.editValue !== cell.value) {
        this.cellEdited.emit({ cell, newValue: this.editValue });
      }
    }
    this.editingCell = null;
    this.editValue = '';
  }

  cancelEdit(): void {
    this.editingCell = null;
    this.editValue = '';
  }

  cellHasSuggestion(row: number, col: number): boolean {
    const cell = this.currentSheet?.rows[row]?.[col];
    return !!cell?.value && cell.value.length > 0;
  }

  getCellTooltip(cell: CellContent): string {
    const parts: string[] = [];
    if (cell.formula) parts.push(`Formula: ${cell.formula}`);
    if (cell.style?.comment) parts.push(`Comment: ${cell.style.comment}`);
    return parts.join(' | ');
  }

  getCellStyles(style: CellStyle | undefined): Record<string, string> {
    if (!style) return {};
    const s: Record<string, string> = {};
    if (style.bold) s['fontWeight'] = '700';
    if (style.italic) s['fontStyle'] = 'italic';
    if (style.color) s['color'] = style.color;
    if (style.bgColor) s['backgroundColor'] = style.bgColor;
    if (style.fontSize) s['fontSize'] = style.fontSize + 'px';
    return s;
  }
}
