import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type Offer = components['schemas']['Offer'];
type OfferState = components['schemas']['OfferState'];

const OFFER_STATES: readonly OfferState[] = [
  'DRAFT', 'SOURCES_PROCESSING', 'READY_TO_GENERATE', 'GENERATING', 'IN_REVIEW',
  'GATES_PENDING', 'AWAITING_APPROVAL', 'CHANGES_REQUESTED', 'APPROVED', 'EXPORTING', 'COMPLETE',
];

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offers</h1>
          <p>Offers visible to the current actor, with pinned stream versions and current state.</p>
        </div>
        @if (auth.hasRole('AUTHOR')) {
          <a class="button" routerLink="/offers/new">
            <i class="pi pi-plus" aria-hidden="true"></i>
            Create offer
          </a>
        }
      </header>

      <div class="toolbar section">
        <div class="field">
          <label for="offer-state">State</label>
          <select id="offer-state" [(ngModel)]="stateFilter" (ngModelChange)="load()">
            <option value="">All states</option>
            @for (state of states; track state) { <option [value]="state">{{ state }}</option> }
          </select>
        </div>
      </div>

      <app-page-feedback
        [loading]="offers.loading()"
        loadingLabel="Loading offers"
        [error]="offers.error()"
        (retry)="load()"
      />

      @if (!offers.loading() && !offers.error()) {
        @if (offers.data(); as items) {
          @if (items.length) {
            <div class="table-wrap">
              <table aria-label="Offers">
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Offer</th>
                    <th scope="col">Pinned stream</th>
                    <th scope="col">State</th>
                    <th scope="col">Active revision</th>
                    <th scope="col"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (offer of items; track offer.id) {
                    <tr>
                      <td class="technical">{{ offer.reference }}</td>
                      <td><strong>{{ offer.title }}</strong></td>
                      <td>{{ offer.streamKey }} v{{ offer.streamVersionNumber }}</td>
                      <td><app-status-badge [value]="offer.state" /></td>
                      <td class="technical">{{ offer.activeRevisionId || 'None' }}</td>
                      <td>
                        <a
                          class="button secondary"
                          [routerLink]="['/offers', offer.id, resumeSegment(offer)]"
                          [attr.aria-label]="'Resume ' + offer.reference"
                        >Resume</a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <section class="empty-state" aria-labelledby="no-offers-title">
              <i class="pi pi-folder-open" aria-hidden="true"></i>
              <h2 id="no-offers-title">No offers found</h2>
              <p>{{ stateFilter ? 'No visible offer matches this state.' : 'No offers are visible to this actor.' }}</p>
              @if (auth.hasRole('AUTHOR') && !stateFilter) {
                <a class="button" routerLink="/offers/new">Create offer</a>
              }
            </section>
          }
        }
      }
    </div>
  `,
})
export class OffersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthStore);
  readonly offers = new AsyncResource<Offer[]>();
  readonly states = OFFER_STATES;
  stateFilter: OfferState | '' = '';

  ngOnInit(): void {
    void this.load();
  }

  load(): Promise<Offer[] | null> {
    return this.offers.load(() =>
      this.api.request(
        this.api.client.GET('/api/v1/offers', {
          params: { query: { state: this.stateFilter || undefined } },
        }),
      ),
    );
  }

  resumeSegment(offer: Offer): 'sources' | 'workspace' | 'governance' | 'exports' {
    if (['DRAFT', 'SOURCES_PROCESSING'].includes(offer.state) && this.auth.hasRole('AUTHOR')) return 'sources';
    if (['APPROVED', 'EXPORTING', 'COMPLETE'].includes(offer.state) && this.auth.hasRole('APPROVER')) return 'exports';
    if (['GATES_PENDING', 'AWAITING_APPROVAL', 'CHANGES_REQUESTED'].includes(offer.state) && (this.auth.hasRole('REVIEWER') || this.auth.hasRole('APPROVER'))) return 'governance';
    return 'workspace';
  }
}
