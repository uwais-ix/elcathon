import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ApiService } from './core/api.service';
import { AuthStore, TEST_ACTORS } from './core/auth.store';

const THEME_STORAGE_KEY = 'elcathon-theme';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#main-content">Skip to content</a>
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" routerLink="/streams" aria-label="Elcathon offer operations">
          <span class="brand-mark" aria-hidden="true">E</span>
          <span>
            <strong>Elcathon</strong>
            <small>Offer operations</small>
          </span>
        </a>

        <button
          type="button"
          class="icon-button mobile-menu"
          [attr.aria-expanded]="navigationOpen()"
          aria-controls="primary-navigation"
          title="Toggle navigation"
          aria-label="Toggle navigation"
          (click)="navigationOpen.update((open) => !open)"
        >
          <i class="pi pi-bars" aria-hidden="true"></i>
          <span class="sr-only">Toggle navigation</span>
        </button>

        <nav
          id="primary-navigation"
          aria-label="Primary"
          [class.open]="navigationOpen()"
        >
          <a routerLink="/streams" routerLinkActive="active">Streams</a>
          <a routerLink="/offers" routerLinkActive="active">Offers</a>
          @if (auth.hasRole('ADMIN')) {
            <a routerLink="/admin/streams" routerLinkActive="active">Administration</a>
          }
        </nav>

        <div class="topbar-actions">
          @if (auth.localActorMode()) {
            <div class="actor-field">
              <label for="test-actor">Test actor</label>
              <select
                id="test-actor"
                [ngModel]="auth.testActor()"
                (ngModelChange)="changeActor($event)"
              >
                @for (actor of testActors; track actor.subject) {
                  <option [value]="actor.subject">{{ actor.displayName }}</option>
                }
              </select>
            </div>
          }
          <button
            type="button"
            class="icon-button"
            title="Switch color theme"
            aria-label="Switch color theme"
            (click)="darkTheme.update((dark) => !dark)"
          >
            <i class="pi" [class.pi-moon]="!darkTheme()" [class.pi-sun]="darkTheme()" aria-hidden="true"></i>
            <span class="sr-only">Switch color theme</span>
          </button>
          <div class="identity" aria-label="Current user">
            <strong>{{ auth.displayName() }}</strong>
            <span>{{ auth.roles().join(' · ') || 'No role' }}</span>
          </div>
        </div>
      </header>

      <main id="main-content" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
  styleUrl: './app.component.scss',
})
export class AppComponent {
  readonly auth = inject(AuthStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly testActors = TEST_ACTORS;
  readonly navigationOpen = signal(false);
  readonly darkTheme = signal(localStorage.getItem(THEME_STORAGE_KEY) === 'dark');

  constructor() {
    effect(() => {
      const dark = this.darkTheme();
      document.documentElement.classList.toggle('theme-dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    });
    void this.loadSession();
  }

  changeActor(subject: string): void {
    this.auth.selectActor(subject);
    this.navigationOpen.set(false);
    void this.router.navigateByUrl('/streams').then(() => window.location.reload());
  }

  private async loadSession(): Promise<void> {
    try {
      const session = await this.api.request(this.api.client.GET('/api/v1/session'));
      this.auth.acceptSession(session);
    } catch {
      // The active page exposes authentication or service failures with its own recovery state.
    }
  }
}
