import { Component, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';

export interface MobileTab {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-mobile-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="mobile-nav">
      <a
        *ngFor="let tab of tabs"
        [routerLink]="tab.path"
        routerLinkActive="active"
        [routerLinkActiveOptions]="{ exact: true }"
        class="mobile-nav__item"
      >
        <i [class]="tab.icon"></i>
        <span>{{ tab.label }}</span>
      </a>
    </nav>
  `,
  styles: [`
    .mobile-nav {
      display: none;
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      background: #e6e9ef;
      border-top: 1px solid #ccd0da;
      z-index: 1000;
      padding: 0.375rem 0;
      padding-bottom: max(0.375rem, env(safe-area-inset-bottom));
    }
    @media (max-width: 768px) {
      .mobile-nav { display: flex; }
    }
    .mobile-nav__item {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.125rem;
      padding: 0.375rem 0.25rem;
      color: #9ca0b0;
      text-decoration: none;
      font-size: 0.65rem;
      font-weight: 500;
      transition: color 0.15s;
      min-height: 44px;
      min-width: 44px;
    }
    .mobile-nav__item i {
      font-size: 1.125rem;
    }
    .mobile-nav__item.active {
      color: #1e66f5;
    }
    .mobile-nav__item:hover {
      color: #4c4f69;
    }
  `],
})
export class MobileNavComponent {
  @Input() tabs: MobileTab[] = [];
}
