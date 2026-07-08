import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { ApiService } from './services/api.service';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe],
  template: `
    <div class="shell">
      <aside class="sidebar">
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
      <div class="main-area">
        <header class="topbar">
          <h2 class="topbar-title">Elcathon Platform</h2>
          <div class="topbar-meta">
            <span class="badge badge-blue">crafted</span>
          </div>
        </header>
        <main class="content">
          <router-outlet />
        </main>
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
    .topbar-title {
      font-size: 1rem;
      font-weight: 600;
    }
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }
  `],
})
export class AppComponent {
  private api = inject(ApiService);
  streams$ = this.api.getStreams();
}
