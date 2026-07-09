import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';

export interface HamburgerItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-hamburger-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <div class="hamburger-container">
      <button class="hamburger-btn" (click)="toggle()" [class.active]="open()" aria-label="Toggle navigation">
        <span class="hamburger-line"></span>
        <span class="hamburger-line"></span>
        <span class="hamburger-line"></span>
      </button>
    </div>

    @if (open()) {
      <div class="hamburger-overlay" (click)="close()"></div>
    }

    <nav class="hamburger-panel" [class.open]="open()">
      <div class="panel-header">
        <strong>{{ title }}</strong>
      </div>
      <a
        *ngFor="let item of items"
        [routerLink]="item.path"
        routerLinkActive="panel-active"
        (click)="close()"
        class="panel-item"
      >
        <i [class]="item.icon"></i>
        <span>{{ item.label }}</span>
      </a>
    </nav>
  `,
  styles: [`
    .hamburger-container {
      display: none;
    }
    @media (max-width: 768px) {
      .hamburger-container { display: flex; align-items: center; }
    }
    .hamburger-btn {
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: none;
      border: none;
      cursor: pointer;
      padding: 10px;
      min-width: 44px;
      min-height: 44px;
      align-items: center;
      justify-content: center;
    }
    .hamburger-line {
      display: block;
      width: 20px;
      height: 2px;
      background: #cdd6f4;
      border-radius: 2px;
      transition: all 0.2s ease;
    }
    .hamburger-btn.active .hamburger-line:nth-child(1) {
      transform: rotate(45deg) translate(4px, 4px);
    }
    .hamburger-btn.active .hamburger-line:nth-child(2) {
      opacity: 0;
    }
    .hamburger-btn.active .hamburger-line:nth-child(3) {
      transform: rotate(-45deg) translate(4px, -4px);
    }
    .hamburger-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.5);
      z-index: 999;
    }
    .hamburger-panel {
      position: fixed;
      top: 0;
      left: -280px;
      width: 260px;
      height: 100vh;
      background: #181825;
      border-right: 1px solid #313244;
      z-index: 1000;
      transition: left 0.25s ease;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
    }
    .hamburger-panel.open { left: 0; }
    .panel-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #313244;
      font-size: 0.85rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6c7086;
    }
    .panel-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1.25rem;
      color: #a6adc8;
      text-decoration: none;
      font-size: 0.875rem;
      transition: all 0.15s;
      min-height: 44px;
    }
    .panel-item:hover {
      background: rgba(137, 180, 250, 0.1);
      color: #cdd6f4;
    }
    .panel-active {
      background: rgba(137, 180, 250, 0.15);
      color: #89b4fa;
      font-weight: 600;
    }
    .panel-item i {
      font-size: 1rem;
      width: 1.25rem;
      text-align: center;
    }
  `],
})
export class HamburgerMenuComponent {
  @Input() title = 'Navigation';
  @Input() items: HamburgerItem[] = [];

  open = signal(false);

  toggle(): void {
    this.open.update(v => !v);
  }

  close(): void {
    this.open.set(false);
  }
}
