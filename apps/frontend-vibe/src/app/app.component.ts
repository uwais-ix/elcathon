import { Component, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { MobileNavComponent } from './shared/mobile/mobile-nav.component';
import { HamburgerMenuComponent } from './shared/mobile/hamburger-menu.component';
import { ResponsiveTestComponent } from './shared/responsive/responsive-test.component';
import { environment } from '../environments/environment';
import { ErrorBannerComponent } from './shared/error-handling/error-banner.component';
import { LoadingOverlayComponent } from './shared/error-handling/loading-overlay.component';
import { ConnectionStatusService } from './shared/error-handling/connection-status.service';
import { ThemeSwitcherComponent } from './shared/theme/theme-switcher.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink, RouterLinkActive,
    MobileNavComponent,
    HamburgerMenuComponent,
    ErrorBannerComponent,
    LoadingOverlayComponent,
    ThemeSwitcherComponent,
    ...(environment.production ? [] : [ResponsiveTestComponent]),
  ],
  template: `
    <div class="app-layout app-dark">
      <app-error-banner />
      <app-loading-overlay />
      <div *ngIf="!online" class="offline-banner">
        You are offline. Some features may be unavailable.
      </div>
        <header class="app-header">
        <app-hamburger-menu
          title="Elcathon"
          [items]="navItems"
        />
        <h1>Elcathon</h1>
        <span class="app-subtitle">Offer Engine</span>
        <nav class="desktop-nav">
          <a routerLink="/" routerLinkActive="nav-active" [routerLinkActiveOptions]="{exact:true}">Streams</a>
          <a routerLink="/admin" routerLinkActive="nav-active">Admin</a>
        </nav>
        <app-theme-switcher />
      </header>
      <main class="app-content">
        <router-outlet />
      </main>
      <app-mobile-nav [tabs]="mobileTabs" />
      @if (!environment.production) {
        <app-responsive-test />
      }
    </div>
  `,
  styles: [`
    .app-layout {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    .app-header {
      background-color: var(--app-header-bg, #181825);
      border-bottom: 1px solid var(--app-border, #313244);
      padding: 0 1rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      height: 52px;
      flex-shrink: 0;
      position: sticky;
      top: 0;
      z-index: 100;
    }
    .app-header h1 {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--app-text, #cdd6f4);
    }
    .app-subtitle {
      color: var(--color-overlay0, #6c7086);
      font-size: 0.75rem;
      margin-left: auto;
    }
    .desktop-nav {
      display: flex;
      gap: 0.25rem;
    }
    .desktop-nav a {
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
      color: var(--color-subtext, #a6adc8);
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 500;
      transition: all 0.15s;
      min-height: 36px;
      display: flex;
      align-items: center;
    }
    .desktop-nav a:hover {
      background: rgba(137, 180, 250, 0.1);
      color: var(--app-text, #cdd6f4);
    }
    .desktop-nav a.nav-active {
      background: rgba(137, 180, 250, 0.15);
      color: var(--color-blue, #89b4fa);
    }
    @media (max-width: 768px) {
      .desktop-nav { display: none; }
      .app-subtitle { display: none; }
    }
    .app-content {
      flex: 1;
      padding: 1.5rem;
      overflow-y: auto;
    }
    @media (max-width: 768px) {
      .app-content { padding: 1rem; padding-bottom: calc(4rem + env(safe-area-inset-bottom)); }
    }
    @media (max-width: 480px) {
      .app-content { padding: 0.75rem; }
    }
    .offline-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 10000;
      padding: 0.5rem 1rem;
      background: repeating-linear-gradient(
        -45deg,
        var(--color-yellow, #f9e2af),
        var(--color-yellow, #f9e2af) 10px,
        var(--color-peach, #fab387) 10px,
        var(--color-peach, #fab387) 20px
      );
      color: var(--color-crust, #1e1e2e);
      text-align: center;
      font-size: 0.8rem;
      font-weight: 600;
      animation: slideDown 0.3s ease;
    }
    @keyframes slideDown {
      from { transform: translateY(-100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
  `],
})
export class AppComponent implements OnInit, OnDestroy {
  protected environment = environment;
  online = true;
  private connSub: Subscription | null = null;

  navItems = [
    { path: '/', label: 'Streams', icon: 'pi pi-sitemap' },
    { path: '/admin', label: 'Admin', icon: 'pi pi-cog' },
  ];

  mobileTabs = [
    { path: '/', label: 'Streams', icon: 'pi pi-sitemap' },
    { path: '/admin', label: 'Admin', icon: 'pi pi-cog' },
  ];

  constructor(private connectionStatus: ConnectionStatusService) {}

  ngOnInit(): void {
    this.connSub = this.connectionStatus.online$.subscribe((o) => (this.online = o));
  }

  ngOnDestroy(): void {
    this.connSub?.unsubscribe();
  }
}
