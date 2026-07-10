import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type OfferTrace = components['schemas']['OfferTrace'];
interface TraceEvent { id: string; at: string; stage: string; title: string; detail: string; status: string }

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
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
            @if (successfulPackage(data); as currentPackage) {
              <section class="panel">
                <h2>Traceability manifest</h2>
                <p class="notice">A complete export package is recorded for revision {{ currentPackage.revisionId }}.</p>
                @for (asset of currentPackage.assets; track asset.id) {
                  <p><strong>{{ asset.kind }}</strong><br /><span class="technical">{{ asset.sha256 || 'No checksum' }}</span></p>
                }
              </section>
            } @else {
              <section class="panel">
                <h2>Traceability manifest</h2>
                <p class="muted">No complete export package is recorded.</p>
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
    const events: TraceEvent[] = [];
    for (const source of trace.sourceVersions) events.push({ id: source.id, at: source.createdAt, stage: 'Source intake', title: `${source.logicalName || source.fileName} v${source.versionNumber}`, detail: source.sha256, status: source.status });
    for (const attempt of trace.generationAttempts) events.push({ id: attempt.id, at: attempt.createdAt, stage: 'Generation', title: `${attempt.mode} generation attempt`, detail: attempt.failureMessage || attempt.inputHash, status: attempt.status });
    for (const revision of trace.revisions) events.push({ id: revision.id, at: revision.createdAt, stage: 'Revision', title: `Revision ${revision.revisionNumber} · ${revision.origin}`, detail: revision.contentHash, status: revision.status });
    for (const feedback of trace.feedback) events.push({ id: feedback.id, at: feedback.createdAt, stage: 'Feedback', title: `${feedback.category} feedback`, detail: feedback.requestedChange, status: feedback.severity });
    for (const decision of trace.revisionDecisions) events.push({ id: decision.id, at: decision.decidedAt, stage: 'Review', title: `${decision.outcome} candidate`, detail: decision.reason, status: decision.outcome });
    for (const gate of trace.gateEvaluations) events.push({ id: gate.id, at: gate.createdAt, stage: 'Governance', title: 'Gate evaluation', detail: gate.resultHash || gate.failureMessage || gate.inputHash, status: gate.status });
    for (const approval of trace.approvalDecisions) events.push({ id: approval.id, at: approval.decidedAt, stage: 'Approval', title: `${approval.outcome} revision`, detail: approval.reason, status: approval.outcome });
    for (const exportAttempt of trace.exportAttempts) events.push({ id: exportAttempt.id, at: exportAttempt.createdAt, stage: 'Export', title: 'Export package', detail: exportAttempt.renderPayloadHash, status: exportAttempt.status });
    return events.sort((a, b) => a.at.localeCompare(b.at));
  }

  eventCount(trace: OfferTrace): number { return this.events(trace).length; }

  successfulPackage(trace: OfferTrace) {
    return [...trace.exportAttempts]
      .filter((attempt) => attempt.status === 'SUCCEEDED' && attempt.assets.every((asset) => asset.status === 'AVAILABLE'))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  }
}
