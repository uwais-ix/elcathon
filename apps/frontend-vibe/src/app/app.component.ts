import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MobileNavComponent } from './shared/mobile/mobile-nav.component';
import { HamburgerMenuComponent } from './shared/mobile/hamburger-menu.component';
import { ResponsiveTestComponent } from './shared/responsive/responsive-test.component';
import { environment } from '../environments/environment';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink, RouterLinkActive,
    MobileNavComponent,
    HamburgerMenuComponent,
    ...(environment.production ? [] : [ResponsiveTestComponent]),
  ],
  template: `
    <div class="app-layout app-dark">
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
      background-color: #181825;
      border-bottom: 1px solid #313244;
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
      color: #cdd6f4;
    }
    .app-subtitle {
      color: #6c7086;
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
      color: #a6adc8;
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
      color: #cdd6f4;
    }
    .desktop-nav a.nav-active {
      background: rgba(137, 180, 250, 0.15);
      color: #89b4fa;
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
  `],
})
export class AppComponent {
  protected environment = environment;

  navItems = [
    { path: '/', label: 'Streams', icon: 'pi pi-sitemap' },
    { path: '/admin', label: 'Admin', icon: 'pi pi-cog' },
  ];

  mobileTabs = [
    { path: '/', label: 'Streams', icon: 'pi pi-sitemap' },
    { path: '/admin', label: 'Admin', icon: 'pi pi-cog' },
  ];
}
