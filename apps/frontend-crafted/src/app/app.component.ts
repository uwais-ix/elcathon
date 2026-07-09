import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { ApiService } from './services/api.service';
import { map } from 'rxjs/operators';
import { MobileNavComponent } from './shared/mobile/mobile-nav.component';
import { HamburgerMenuComponent, HamburgerItem } from './shared/mobile/hamburger-menu.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe, MobileNavComponent, HamburgerMenuComponent],
  template: `
    <div class="shell">
      <!-- Desktop sidebar -->
      <aside class="sidebar" [class.sidebar-open]="sidebarOpen()">
        <div class="sidebar-brand">
          <span class="sidebar-logo">EC</span>
          <span class="sidebar-title">Elcathon</span>
        </div>
        <nav class="sidebar-nav">
          <a routerLink="/" routerLinkActive="nav-active" [routerLinkActiveOptions]="{exact:true}" class="nav-item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
            Streams
          </a>
          <a routerLink="/admin" routerLinkActive="nav-active" [routerLinkActiveOptions]="{exact:true}" class="nav-item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
            Admin
          </a>
        </nav>
        <div class="sidebar-section-label">Streams</div>
        <div class="sidebar-streams">
          @for (s of streams$ | async; track s.id) {
            <a [routerLink]="'/stream/' + s.key"
               routerLinkActive="nav-active"
               class="nav-item nav-stream">
              <span class="stream-dot" [style.background]="s.status === 'ACTIVE' ? 'var(--color-green)' : 'var(--color-overlay-0)'"></span>
              <span class="stream-name">{{ s.name }}</span>
            </a>
          }
        </div>
      </aside>

      <!-- Mobile overlay -->
      @if (sidebarOpen()) {
        <div class="sidebar-overlay" (click)="sidebarOpen.set(false)"></div>
      }

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button class="mobile-menu-btn" (click)="sidebarOpen.set(!sidebarOpen())" aria-label="Toggle menu">
              <span></span><span></span><span></span>
            </button>
            <h2 class="topbar-title">Elcathon Platform</h2>
          </div>
          <div class="topbar-meta">
            <span class="badge badge-blue">crafted</span>
          </div>
        </header>
        <main class="content">
          <router-outlet />
        </main>

        <!-- Mobile bottom nav -->
        <nav class="bottom-nav">
          <a routerLink="/" routerLinkActive="bottom-active" [routerLinkActiveOptions]="{exact:true}" class="bottom-item">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
            <span>Streams</span>
          </a>
          <a routerLink="/admin" routerLinkActive="bottom-active" [routerLinkActiveOptions]="{exact:true}" class="bottom-item">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
            <span>Admin</span>
          </a>
        </nav>
      </div>
    </div>
  `,
  styles: [`
    .shell {
      display: flex;
      height: 100vh;
      overflow: hidden;
    }
    .sidebar {
      width: var(--sidebar-w);
      background: var(--color-mantle);
      border-right: 1px solid var(--color-surface-2);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      overflow-y: auto;
    }
    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--color-surface-2);
    }
    .sidebar-logo {
      width: 32px;
      height: 32px;
      background: var(--color-blue);
      color: var(--color-crust);
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 0.8125rem;
    }
    .sidebar-title {
      font-weight: 700;
      font-size: 1rem;
    }
    .sidebar-nav {
      padding: 0.75rem 0.75rem 0.25rem;
    }
    .sidebar-section-label {
      padding: 1rem 1.25rem 0.375rem;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--color-overlay-0);
    }
    .sidebar-streams {
      padding: 0.25rem 0.75rem 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: var(--radius-sm);
      color: var(--color-subtext);
      font-size: 0.875rem;
      font-weight: 500;
      transition: all var(--transition-fast);
      cursor: pointer;
      min-height: 36px;
    }
    .nav-item:hover {
      background: var(--color-surface-2);
      color: var(--color-text);
    }
    .nav-active {
      background: var(--color-surface-2);
      color: var(--color-text);
    }
    .nav-stream {
      font-weight: 400;
    }
    .stream-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .stream-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sidebar-overlay {
      display: none;
    }
    .main-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .topbar {
      height: var(--header-h);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 1.5rem;
      border-bottom: 1px solid var(--color-surface-2);
      background: var(--color-base);
      flex-shrink: 0;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .topbar-title {
      font-size: 1rem;
      font-weight: 600;
    }
    .mobile-menu-btn {
      display: none;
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
    .mobile-menu-btn span {
      display: block;
      width: 20px;
      height: 2px;
      background: var(--color-text);
      border-radius: 2px;
    }
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    /* Bottom nav - mobile only */
    .bottom-nav {
      display: none;
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      background: var(--color-mantle);
      border-top: 1px solid var(--color-surface-2);
      z-index: 1000;
      padding: 0.25rem 0;
      padding-bottom: max(0.25rem, env(safe-area-inset-bottom));
    }
    .bottom-item {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 0.375rem 0.25rem;
      color: var(--color-overlay-0);
      text-decoration: none;
      font-size: 0.625rem;
      font-weight: 500;
      transition: color var(--transition-fast);
      min-height: 44px;
      min-width: 44px;
    }
    .bottom-item.active, .bottom-active {
      color: var(--color-blue);
    }

    @media (max-width: 768px) {
      .sidebar {
        position: fixed;
        top: 0;
        left: -280px;
        height: 100vh;
        z-index: 999;
        transition: left 0.25s ease;
        width: 260px;
      }
      .sidebar.sidebar-open { left: 0; }
      .sidebar-overlay {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.5);
        z-index: 998;
      }
      .mobile-menu-btn { display: flex; }
      .bottom-nav { display: flex; }
      .content {
        padding: 1rem;
        padding-bottom: calc(4rem + env(safe-area-inset-bottom));
      }
    }

    @media (max-width: 480px) {
      .content { padding: 0.75rem; }
      .topbar { padding: 0 0.75rem; }
      .topbar-title { font-size: 0.875rem; }
    }
  `],
})
export class AppComponent {
  private api = inject(ApiService);
  streams$ = this.api.getStreams();
  sidebarOpen = signal(false);
}
