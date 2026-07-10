import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { Suggestion } from './document-viewer.models';

@Component({
  selector: 'app-suggestion-chip',
  standalone: true,
  imports: [CommonModule, TooltipModule],
  template: `
    <div
      class="suggestion-chip"
      [class.active]="active"
      (click)="onClick()"
      (contextmenu)="onContextMenu($event)"
      [pTooltip]="tooltipText"
      tooltipPosition="left"
    >
      <span class="conf-dot" [class]="confidenceClass"></span>
      @if (active) {
        <span class="chip-label">{{ suggestion?.title }}</span>
      }
    </div>
  `,
  styles: [`
    .suggestion-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.15rem 0.3rem;
      border-radius: 3px;
      background: rgba(137, 180, 250, 0.1);
      border: 1px solid rgba(137, 180, 250, 0.25);
      cursor: pointer;
      transition: all 0.15s;
      font-size: 0.7rem;
      user-select: none;

      &:hover {
        background: rgba(137, 180, 250, 0.2);
      }

      &.active {
        background: rgba(137, 180, 250, 0.2);
        border-color: var(--dv-primary, #1e66f5);
        padding: 0.15rem 0.4rem;
      }
    }

    .conf-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;

      &.high { background: #a6e3a1; }
      &.med { background: #f9e2af; }
      &.low { background: #f38ba8; }
    }

    .chip-label {
      color: var(--dv-text-subtle, #9ca0b0);
      font-size: 0.68rem;
      white-space: nowrap;
    }
  `],
})
export class SuggestionChipComponent {
  @Input() suggestion: Suggestion | null = null;
  @Input() active = false;
  @Output() chipClick = new EventEmitter<Suggestion>();
  @Output() contextMenuClick = new EventEmitter<{ event: MouseEvent; suggestion: Suggestion }>();

  get confidenceClass(): string {
    if (!this.suggestion) return 'med';
    return this.suggestion.confidence >= 0.8 ? 'high' : this.suggestion.confidence >= 0.5 ? 'med' : 'low';
  }

  get tooltipText(): string {
    if (!this.suggestion) return '';
    return `${this.suggestion.title}: ${this.suggestion.description} (${Math.round(this.suggestion.confidence * 100)}% confidence)`;
  }

  onClick(): void {
    if (this.suggestion) {
      this.chipClick.emit(this.suggestion);
    }
  }

  onContextMenu(event: MouseEvent): void {
    if (this.suggestion) {
      this.contextMenuClick.emit({ event, suggestion: this.suggestion });
    }
  }
}
