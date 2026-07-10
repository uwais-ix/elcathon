import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from './theme.service';

@Component({
  selector: 'app-theme-switcher',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="theme-switcher">
      <button class="theme-switcher__toggle" (click)="toggleDropdown()"
              [attr.aria-label]="'Switch theme'">
        <i class="pi" [class.pi-sun]="(currentTheme$ | async)?.type === 'light'"
                     [class.pi-moon]="(currentTheme$ | async)?.type === 'dark'"></i>
      </button>

      <div *ngIf="open" class="theme-switcher__dropdown" (click)="open = false">
        <div class="theme-switcher__header">Choose Theme</div>
        <button *ngFor="let theme of themes"
                class="theme-switcher__option"
                [class.active]="(currentTheme$ | async)?.id === theme.id"
                (click)="selectTheme(theme.id)">
          <span class="theme-swatch" [style.background]="theme.variables['--color-blue']"></span>
          <span class="theme-info">
            <span class="theme-name">{{ theme.name }}</span>
            <span class="theme-type">{{ theme.type }}</span>
          </span>
          <i *ngIf="(currentTheme$ | async)?.id === theme.id" class="pi pi-check"></i>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .theme-switcher {
      position: relative;
    }
    .theme-switcher__toggle {
      background: transparent;
      border: 1px solid var(--app-border, #ccd0da);
      color: var(--app-text, #4c4f69);
      width: 36px;
      height: 36px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.15s;
      font-size: 1rem;
    }
    .theme-switcher__toggle:hover {
      background: rgba(137, 180, 250, 0.1);
    }
    .theme-switcher__dropdown {
      position: absolute;
      top: calc(100% + 4px);
      right: 0;
      z-index: 1000;
      background: var(--app-card-bg, #eff1f5);
      border: 1px solid var(--app-border, #ccd0da);
      border-radius: 8px;
      padding: 0.5rem;
      min-width: 200px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .theme-switcher__header {
      padding: 0.5rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--color-overlay0, #9ca0b0);
    }
    .theme-switcher__option {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      width: 100%;
      padding: 0.625rem 0.75rem;
      border: none;
      background: transparent;
      color: var(--app-text, #4c4f69);
      font-size: 0.875rem;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.15s;
      text-align: left;
    }
    .theme-switcher__option:hover {
      background: var(--color-surface0, #ccd0da);
    }
    .theme-switcher__option.active {
      background: rgba(137, 180, 250, 0.1);
      color: var(--color-blue, #1e66f5);
    }
    .theme-swatch {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .theme-info {
      display: flex;
      flex-direction: column;
    }
    .theme-name {
      font-weight: 500;
    }
    .theme-type {
      font-size: 0.7rem;
      color: var(--color-overlay0, #9ca0b0);
      text-transform: capitalize;
    }
    .pi-check {
      margin-left: auto;
      font-size: 0.8rem;
    }
  `],
})
export class ThemeSwitcherComponent {
  private themeService = inject(ThemeService);
  themes = this.themeService.getThemes();
  currentTheme$ = this.themeService.currentTheme$;
  open = false;

  toggleDropdown(): void {
    this.open = !this.open;
  }

  selectTheme(id: string): void {
    this.themeService.setTheme(id);
  }
}
