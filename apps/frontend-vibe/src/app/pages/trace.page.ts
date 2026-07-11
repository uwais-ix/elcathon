import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { OfferNavigationComponent } from '../shared/offer-navigation.component';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type OfferTrace = components['schemas']['OfferTrace'];
export interface TraceEvent {
  id: string;
  at: string;
  stage: string;
  title: string;
  detail: string;
  status: string;
  link: readonly string[];
  linkLabel: string;
}

export function buildTraceEvents(trace: OfferTrace, offerId: string): TraceEvent[] {
  const events: TraceEvent[] = [];
  for (const source of trace.sourceVersions) events.push({ id: source.id, at: source.createdAt, stage: 'Source intake', title: `${source.logicalName || source.fileName} v${source.versionNumber}`, detail: source.sha256, status: source.status, link: ['/offers', offerId, 'sources'], linkLabel: 'Open sources' });
  for (const attempt of trace.generationAttempts) events.push({ id: attempt.id, at: attempt.createdAt, stage: 'Generation', title: `${attempt.mode} generation attempt`, detail: attempt.failureMessage || attempt.inputHash, status: attempt.status, link: attempt.resultingRevisionId ? ['/offers', offerId, 'revisions', attempt.resultingRevisionId] : ['/offers', offerId, 'workspace'], linkLabel: attempt.resultingRevisionId ? 'Open revision' : 'Open workspace' });
  for (const revision of trace.revisions) events.push({ id: revision.id, at: revision.createdAt, stage: 'Revision', title: `Revision ${revision.revisionNumber} · ${revision.origin}`, detail: revision.contentHash, status: revision.status, link: ['/offers', offerId, 'revisions', revision.id], linkLabel: 'Open revision' });
  for (const feedback of trace.feedback) events.push({ id: feedback.id, at: feedback.createdAt, stage: 'Feedback', title: `${feedback.category} feedback`, detail: feedback.requestedChange, status: feedback.severity, link: ['/offers', offerId, 'revisions', feedback.revisionId], linkLabel: 'Open revision' });
  for (const decision of trace.revisionDecisions) events.push({ id: decision.id, at: decision.decidedAt, stage: 'Review', title: `${decision.outcome} candidate`, detail: decision.reason, status: decision.outcome, link: ['/offers', offerId, 'revisions', decision.candidateRevisionId], linkLabel: 'Open revision' });
  for (const gate of trace.gateEvaluations) events.push({ id: gate.id, at: gate.createdAt, stage: 'Governance', title: 'Gate evaluation', detail: gate.resultHash || gate.failureMessage || gate.inputHash, status: gate.status, link: ['/offers', offerId, 'governance'], linkLabel: 'Open governance' });
  for (const approval of trace.approvalDecisions) events.push({ id: approval.id, at: approval.decidedAt, stage: 'Approval', title: `${approval.outcome} revision`, detail: approval.reason, status: approval.outcome, link: ['/offers', offerId, 'governance'], linkLabel: 'Open governance' });
  for (const exportAttempt of trace.exportAttempts) events.push({ id: exportAttempt.id, at: exportAttempt.createdAt, stage: 'Export', title: 'Export package', detail: exportAttempt.renderPayloadHash, status: exportAttempt.status, link: ['/offers', offerId, 'exports'], linkLabel: 'Open exports' });
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer trace</h1>
          <p>Chronological lineage across source, generation, review, governance, and export.</p>
        </div>
        <div class="page-actions">
          @if (auth.hasRole('AUTHOR') || auth.hasRole('REVIEWER')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'workspace']">Workspace</a>
          }
          @if (auth.hasRole('APPROVER')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'exports']">Exports</a>
          }
        </div>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="trace.loading()"
        loadingLabel="Loading complete offer lineage"
        [error]="trace.error()"
        (retry)="load()"
      />

      @if (trace.data(); as data) {
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>{{ data.streamVersion.name }}</h2>
              <p>{{ data.streamVersion.streamKey }} · version {{ data.streamVersion.versionNumber }}</p>
            </div>
            <app-status-badge [value]="data.streamVersion.status" />
          </div>
          <dl class="meta-list">
            <dt>Offer</dt><dd class="technical">{{ data.offerId }}</dd>
            <dt>Active revision</dt>
            <dd>
              @if (data.activeRevisionId) {
                <a class="technical" [routerLink]="['/offers', offerId, 'revisions', data.activeRevisionId]">{{ data.activeRevisionId }}</a>
              } @else { <span class="muted">None</span> }
            </dd>
            <dt>Stream version</dt><dd class="technical">{{ data.streamVersion.id }}</dd>
            <dt>Definition integrity</dt><dd class="technical">{{ data.streamVersion.definitionHash || 'Draft definition' }}</dd>
            <dt>Evidence records</dt><dd>{{ eventCount(data) }}</dd>
          </dl>
        </section>

        <section class="section split">
          <div>
            <div class="section-header"><h2>Chronological lineage</h2></div>
            @if (events(data).length) {
              <ol class="timeline" aria-label="Offer lineage">
                @for (event of events(data); track event.id) {
                  <li>
                    <div>
                      <div class="section-header">
                        <div><strong>{{ event.title }}</strong><p>{{ event.at | date:'medium' }} · {{ event.stage }}</p></div>
                        <app-status-badge [value]="event.status" />
                      </div>
                      <p>{{ event.detail }}</p>
                      <span class="technical">{{ event.id }}</span>
                      <p><a class="button text" [routerLink]="event.link">{{ event.linkLabel }} <i class="pi pi-arrow-right" aria-hidden="true"></i></a></p>
                    </div>
                  </li>
                }
              </ol>
            } @else {
              <section class="empty-state"><h2>Offer created</h2><p>No later source, generation, or decision evidence exists yet.</p></section>
            }
          </div>

          <aside class="stack">
            <section class="panel">
              <h2>Integrity summary</h2>
              <dl class="meta-list">
                <dt>Sources</dt><dd>{{ data.sourceVersions.length }}</dd>
                <dt>Attempts</dt><dd>{{ data.generationAttempts.length }}</dd>
                <dt>Revisions</dt><dd>{{ data.revisions.length }}</dd>
                <dt>Feedback</dt><dd>{{ data.feedback.length }}</dd>
                <dt>Gate evaluations</dt><dd>{{ data.gateEvaluations.length }}</dd>
                <dt>Approval decisions</dt><dd>{{ data.approvalDecisions.length }}</dd>
                <dt>Export attempts</dt><dd>{{ data.exportAttempts.length }}</dd>
              </dl>
            </section>
            @if (data.currentExportAttempt; as currentPackage) {
              <section class="panel">
                <h2>Current traceability manifest</h2>
                <p class="notice">The successful package matches active revision {{ currentPackage.revisionId }}.</p>
                @for (asset of currentPackage.assets; track asset.id) {
                  <p><strong>{{ asset.kind }}</strong><br /><span class="technical">{{ asset.sha256 || 'No checksum' }}</span></p>
                }
              </section>
            } @else {
              <section class="panel">
                <h2>Current traceability manifest</h2>
                <p class="muted">No successful export package matches the active revision. Historical packages remain in the lineage.</p>
              </section>
            }
          </aside>
        </section>
      }
    </div>
  `,
})
export class TracePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly trace = new AsyncResource<OfferTrace>();

  ngOnInit(): void { void this.load(); }

  load(): Promise<OfferTrace | null> {
    return this.trace.load(() =>
      this.api.request(this.api.client.GET('/api/v1/offers/{offerId}/trace', { params: { path: { offerId: this.offerId } } })),
    );
  }

  events(trace: OfferTrace): TraceEvent[] {
    return buildTraceEvents(trace, this.offerId);
  }

  eventCount(trace: OfferTrace): number { return this.events(trace).length; }
}
