import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';
import { StructuredContentComponent } from '../shared/structured-content.component';

type AuditEvent = components['schemas']['AuditEvent'];

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent, StructuredContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Audit evidence</h1><p>Append-only user and system outcomes with correlation identities.</p></div>
        <div class="page-actions"><a class="button secondary" routerLink="/admin/streams">Streams</a><a class="button secondary" routerLink="/admin/users">Users</a></div>
      </header>

      <form class="toolbar section" [formGroup]="filters" (ngSubmit)="load()">
        <div class="field"><label for="audit-offer">Offer ID</label><input id="audit-offer" formControlName="offerId" /></div>
        <div class="field"><label for="audit-entity-type">Entity type</label><input id="audit-entity-type" formControlName="entityType" /></div>
        <div class="field"><label for="audit-entity-id">Entity ID</label><input id="audit-entity-id" formControlName="entityId" /></div>
        <button class="button secondary" type="submit" [disabled]="events.loading()"><i class="pi pi-filter" aria-hidden="true"></i> Apply filters</button>
        <button class="button text" type="button" (click)="clearFilters()">Clear</button>
      </form>

      <app-page-feedback [loading]="events.loading()" loadingLabel="Loading audit events" [error]="events.error()" (retry)="load()" />

      @if (!events.loading() && !events.error()) {
        @if (events.data(); as items) {
          @if (items.length) {
            <div class="stack">
              @for (event of ordered(items); track event.id) {
                <details>
                  <summary>
                    {{ event.action }} · {{ event.entityType }}
                    <app-status-badge [value]="event.outcome" />
                  </summary>
                  <div class="details-content split">
                    <dl class="meta-list">
                      <dt>Occurred</dt><dd>{{ event.occurredAt | date:'medium' }}</dd>
                      <dt>Actor type</dt><dd>{{ event.actorType }}</dd>
                      <dt>Actor</dt><dd class="technical">{{ event.actorId || 'System process' }}</dd>
                      <dt>Initiating actor</dt><dd class="technical">{{ event.initiatingActorId || 'Not applicable' }}</dd>
                      <dt>Entity</dt><dd class="technical">{{ event.entityId }}</dd>
                      <dt>Correlation</dt><dd class="technical">{{ event.correlationId }}</dd>
                      <dt>Reason</dt><dd>{{ event.reason || event.reasonCode || 'None' }}</dd>
                      <dt>Event integrity</dt><dd class="technical">{{ event.eventHash }}</dd>
                    </dl>
                    <app-structured-content [value]="event.evidence" />
                  </div>
                </details>
              }
            </div>
          } @else {
            <section class="empty-state" aria-labelledby="no-audit-events-title"><i class="pi pi-search" aria-hidden="true"></i><h2 id="no-audit-events-title">No audit events match</h2><p>The current filters returned no evidence.</p></section>
          }
        }
      }
    </div>
  `,
})
export class AdminAuditPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly events = new AsyncResource<AuditEvent[]>();
  readonly filters = new FormGroup({
    offerId: new FormControl('', { nonNullable: true }),
    entityType: new FormControl('', { nonNullable: true }),
    entityId: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<AuditEvent[] | null> {
    const value = this.filters.getRawValue();
    return this.events.load(() => this.api.request(this.api.client.GET('/api/v1/audit-events', {
      params: { query: { offerId: value.offerId || undefined, entityType: value.entityType || undefined, entityId: value.entityId || undefined } },
    })));
  }

  clearFilters(): void { this.filters.reset({ offerId: '', entityType: '', entityId: '' }); void this.load(); }
  ordered(events: AuditEvent[]): AuditEvent[] { return [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)); }
}
