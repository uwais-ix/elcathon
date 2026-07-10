import { Component, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HamburgerMenuComponent, HamburgerItem } from '../shared/mobile/hamburger-menu.component';
import { trackById } from '../shared/performance/track-by';

interface NavItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, HamburgerMenuComponent],
  template: `
    <div class="admin-layout">
      <!-- Desktop sidebar -->
      <aside class="admin-sidebar">
        <div class="sidebar-header">
          <h3>Admin</h3>
        </div>
        <nav class="sidebar-nav">
          <a
            *ngFor="let item of navItems; trackBy: trackByIndex"
            [routerLink]="item.route"
            routerLinkActive="nav-active"
            [routerLinkActiveOptions]="{ exact: false }"
            class="nav-item"
          >
            <i [class]="item.icon"></i>
            <span>{{ item.label }}</span>
          </a>
        </nav>
        <div class="sidebar-footer">
          <a routerLink="/" class="nav-item">
            <i class="pi pi-arrow-left"></i>
            <span>Back to App</span>
          </a>
        </div>
      </aside>

      <!-- Mobile hamburger + content -->
      <div class="admin-main">
        <div class="admin-mobile-header">
          <app-hamburger-menu title="Admin" [items]="mobileNavItems" />
          <h3>Admin</h3>
        </div>
        <main class="admin-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .admin-layout {
      display: flex;
      min-height: calc(100vh - 3.25rem);
    }
    .admin-sidebar {
      width: 220px;
      background: #e6e9ef;
      border-right: 1px solid #ccd0da;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .sidebar-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #ccd0da;
    }
    .sidebar-header h3 {
      margin: 0;
      font-size: 0.85rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #9ca0b0;
    }
    .sidebar-nav {
      flex: 1;
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .sidebar-footer {
      padding: 0.5rem;
      border-top: 1px solid #ccd0da;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.6rem 0.75rem;
      border-radius: 6px;
      color: #9ca0b0;
      text-decoration: none;
      font-size: 0.875rem;
      transition: all 0.15s ease;
    }
    .nav-item:hover {
      background: rgba(137, 180, 250, 0.1);
      color: #4c4f69;
    }
    .nav-active {
      background: rgba(137, 180, 250, 0.15);
      color: #1e66f5;
      font-weight: 600;
    }
    .nav-item i {
      font-size: 1rem;
      width: 1.25rem;
      text-align: center;
    }
    .admin-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .admin-mobile-header {
      display: none;
      align-items: center;
      gap: 0.5rem;
      padding: 0 0.75rem;
      height: 48px;
      border-bottom: 1px solid #ccd0da;
      background: #e6e9ef;
    }
    .admin-mobile-header h3 {
      margin: 0;
      font-size: 0.85rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #9ca0b0;
    }
    @media (max-width: 768px) {
      .admin-sidebar { display: none; }
      .admin-mobile-header { display: flex; }
    }
    .admin-content {
      flex: 1;
      padding: 1.5rem 2rem;
      overflow-y: auto;
    }
    @media (max-width: 768px) {
      .admin-content { padding: 1rem; }
    }
    @media (max-width: 480px) {
      .admin-content { padding: 0.75rem; }
    }
  `],
})
export class AdminLayoutComponent {
  protected trackByIndex = (i: number) => i;

  navItems: NavItem[] = [
    { label: 'Dashboard', route: 'dashboard', icon: 'pi pi-chart-pie' },
    { label: 'Analytics', route: 'analytics', icon: 'pi pi-chart-bar' },
    { label: 'Users', route: 'users', icon: 'pi pi-users' },
    { label: 'Domains', route: 'domains', icon: 'pi pi-globe' },
    { label: 'Streams', route: 'streams', icon: 'pi pi-sitemap' },
    { label: 'Audit Log', route: 'audit', icon: 'pi pi-history' },
    { label: 'Feedback', route: 'feedback', icon: 'pi pi-comments' },
    { label: 'Training', route: 'training', icon: 'pi pi-database' },
    { label: 'Blueprints', route: 'blueprints', icon: 'pi pi-sitemap' },
    { label: 'Graphs', route: 'graph', icon: 'pi pi-share-alt' },
    { label: 'Flows', route: 'flows', icon: 'pi pi-project-diagram' },
    { label: 'Doc Config', route: 'document-config', icon: 'pi pi-file-edit' },
  ];

  mobileNavItems: HamburgerItem[] = this.navItems.map(n => ({
    path: n.route,
    label: n.label,
    icon: n.icon,
  }));
}
