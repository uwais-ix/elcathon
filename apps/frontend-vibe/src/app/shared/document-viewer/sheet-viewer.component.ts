import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SheetData, CellContent, CellStyle, EvaluateFormulaResponse } from './document-viewer.models';
import { DocumentViewerService } from './document-viewer.service';
import { DocumentViewerConfigService } from './config/document-viewer-config.service';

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
                    [class.cell-formula]="hasFormula(cell)"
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
                      <span>{{ displayValue(cell) }}</span>
                      @if (hasFormula(cell) && formulaEnabled) {
                        <button
                          class="calc-btn"
                          pTooltip="Evaluate formula"
                          tooltipPosition="top"
                          (click)="evaluateCellFormula(cell, $event)"
                        >
                          <i class="pi pi-calculator"></i>
                        </button>
                      }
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

        @if (calculatedResult !== null) {
          <div class="calc-result">
            <span class="calc-label">Calculated:</span>
            <span class="calc-value">{{ calculatedResult }}</span>
            <button pButton icon="pi pi-times" class="p-button-rounded p-button-text p-button-xs" (click)="calculatedResult = null"></button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; height: 100%; }
    .sheet-viewer { display: flex; flex-direction: column; height: 100%; }
    .sheet-tabs {
      display: flex; gap: 0.125rem; padding: 0 0.5rem;
      background: #dce0e8; border-bottom: 1px solid #ccd0da;
      flex-shrink: 0; overflow-x: auto;
    }
    .sheet-tab {
      padding: 0.4rem 0.75rem; font-size: 0.8rem; color: #9ca0b0;
      cursor: pointer; border-bottom: 2px solid transparent;
      white-space: nowrap; transition: all 0.15s; user-select: none;
    }
    .sheet-tab:hover { color: #9ca0b0; background: rgba(137, 180, 250, 0.05); }
    .sheet-tab.active { color: #1e66f5; border-bottom-color: #1e66f5; }
    .sheet-grid-wrapper { flex: 1; overflow: auto; padding: 0.5rem; }
    .sheet-grid {
      border-collapse: collapse; font-size: 0.8125rem; min-width: 100%;
    }
    .sheet-grid th, .sheet-grid td {
      border: 1px solid #ccd0da; padding: 0.3rem 0.5rem;
      text-align: left; white-space: nowrap; min-width: 80px;
      max-width: 300px; overflow: hidden; text-overflow: ellipsis; position: relative;
    }
    .sheet-grid th {
      background: #e6e9ef; color: #9ca0b0; font-weight: 600;
      font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.3px;
      position: sticky; top: 0; z-index: 2;
    }
    .sheet-grid .row-header {
      background: #e6e9ef; color: #9ca0b0; font-weight: 600;
      font-size: 0.75rem; text-align: center; min-width: 32px; width: 32px;
      position: sticky; left: 0; z-index: 1;
    }
    .sheet-grid td.cell-highlighted { background: rgba(137, 180, 250, 0.12); outline: 2px solid #1e66f5; outline-offset: -2px; }
    .sheet-grid td.cell-selected { background: rgba(137, 180, 250, 0.2); outline: 2px solid #1e66f5; outline-offset: -2px; }
    .sheet-grid td.cell-formula { background: rgba(250, 179, 135, 0.06); }
    .sheet-grid td:hover { background: rgba(137, 180, 250, 0.06); }
    .sheet-grid .cell-editing { padding: 0; }
    .sheet-grid .cell-editing input {
      width: 100%; height: 100%; border: none; outline: none;
      background: #dce0e8; color: #4c4f69; font-size: inherit;
      font-family: inherit; padding: 0.3rem 0.5rem;
    }
    .calc-btn {
      position: absolute; top: 1px; right: 1px; width: 16px; height: 16px;
      padding: 0; border: none; border-radius: 2px;
      background: rgba(137, 180, 250, 0.2); color: #1e66f5;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-size: 0.6rem; opacity: 0; transition: opacity 0.15s;
    }
    td:hover .calc-btn { opacity: 1; }
    .calc-btn:hover { background: rgba(137, 180, 250, 0.35); }
    .suggestion-dot {
      position: absolute; top: 1px; right: 1px; width: 6px; height: 6px;
      border-radius: 50%; background: #1e66f5; opacity: 0.7; cursor: pointer;
    }
    .calc-result {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.5rem 0.75rem; margin-top: 0.5rem;
      background: rgba(166, 227, 161, 0.1); border: 1px solid rgba(166, 227, 161, 0.3);
      border-radius: 6px; font-size: 0.8125rem;
    }
    .calc-label { color: #40a02b; font-weight: 600; }
    .calc-value { color: #4c4f69; font-family: monospace; }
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
  calculatedResult: string | null = null;
  formulaEnabled = false;

  constructor(
    private viewerService: DocumentViewerService,
    configService: DocumentViewerConfigService,
  ) {
    configService.config$.subscribe(c => {
      this.formulaEnabled = c.formulaEvaluationEnabled;
    });
  }

  get currentSheet(): SheetData | undefined {
    return this.sheets[this.activeSheet];
  }

  get columns(): string[] {
    const maxCols = this.currentSheet
      ? Math.max(...this.currentSheet.rows.map((r) => r.length), 0) : 0;
    return Array.from({ length: maxCols }, (_, i) => String.fromCharCode(65 + i));
  }

  selectSheet(index: number): void {
    this.activeSheet = index;
    this.selectedCell = null;
    this.editingCell = null;
    this.calculatedResult = null;
  }

  selectCell(row: number, col: number, _event: MouseEvent): void {
    const cell = this.currentSheet?.rows[row]?.[col];
    if (cell) {
      this.selectedCell = cell;
      this.cellSelect.emit(cell);
      if (this.hasFormula(cell) && this.formulaEnabled) {
        this.evaluateCellFormula(cell, _event);
      }
    }
  }

  hasFormula(cell: CellContent): boolean {
    return !!cell.formula;
  }

  displayValue(cell: CellContent): string {
    if (cell.formula) return cell.formula;
    return cell.value;
  }

  evaluateCellFormula(cell: CellContent, event: MouseEvent): void {
    event?.stopPropagation();
    const config = this.viewerService['configSubject']?.value;
    if (!config || !cell.formula) return;

    const cellValues: Record<string, string> = {};
    if (this.currentSheet) {
      for (const row of this.currentSheet.rows) {
        for (const c of row) {
          const ref = String.fromCharCode(65 + c.col) + (c.row + 1);
          cellValues[ref] = c.value;
        }
      }
    }

    this.viewerService.evaluateFormula(config.documentId, {
      formula: cell.formula,
      cellValues,
    }).subscribe({
      next: (resp: EvaluateFormulaResponse) => {
        if (resp.error) {
          this.calculatedResult = `Error: ${resp.error}`;
        } else {
          this.calculatedResult = String(resp.result);
        }
      },
      error: () => {
        this.calculatedResult = 'Calculation failed';
      },
    });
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
