import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { AuthStore } from '../core/auth.store';

type Role = components['schemas']['Role'];

interface OfferView {
  label: string;
  segment: string;
  icon: string;
  roles?: readonly Role[];
}

const OFFER_VIEWS: readonly OfferView[] = [
  { label: 'Overview', segment: 'overview', icon: 'pi-home' },
  { label: 'Offer', segment: 'workspace', icon: 'pi-file-edit', roles: ['AUTHOR', 'REVIEWER'] },
  { label: 'Sources', segment: 'sources', icon: 'pi-folder-open', roles: ['AUTHOR'] },
  { label: 'Review & checks', segment: 'governance', icon: 'pi-verified', roles: ['REVIEWER', 'APPROVER'] },
  { label: 'Exports', segment: 'exports', icon: 'pi-download', roles: ['APPROVER'] },
  { label: 'Trace', segment: 'trace', icon: 'pi-history' },
] as const;

@Component({
  selector: 'app-offer-navigation',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="offer-navigation" aria-label="Offer views">
      @for (view of visibleViews(); track view.segment) {
        <a
          [routerLink]="['/offers', offerId(), view.segment]"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: view.segment === 'overview' }"
        >
          <i class="pi {{ view.icon }}" aria-hidden="true"></i>
          <span>{{ view.label }}</span>
        </a>
      }
    </nav>
  `,
  styles: `
    :host { display: block; margin: -0.35rem 0 1.35rem; }
    .offer-navigation {
      display: flex;
      gap: 0.2rem;
      max-width: 100%;
      overflow-x: auto;
      padding: 0.2rem;
      border-bottom: 1px solid var(--border);
      scrollbar-width: thin;
    }
    a {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 0.45rem;
      min-height: 2.6rem;
      padding: 0.55rem 0.75rem;
      border-bottom: 2px solid transparent;
      color: var(--text-muted);
      font-size: 0.82rem;
      font-weight: 700;
      text-decoration: none;
    }
    a:hover { background: var(--surface-raised); color: var(--text); }
    a.active { border-bottom-color: var(--accent); color: var(--accent-text); }
    @media (max-width: 560px) {
      a { min-height: 2.8rem; }
    }
  `,
})
export class OfferNavigationComponent {
  private readonly auth = inject(AuthStore);
  readonly offerId = input.required<string>();
  readonly visibleViews = computed(() => OFFER_VIEWS.filter((view) =>
    !view.roles || view.roles.some((role) => this.auth.hasRole(role)),
  ));
}
