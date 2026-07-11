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

type OfferDashboard = components['schemas']['OfferDashboard'];
type DashboardStage = components['schemas']['DashboardStage'];

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer overview</h1>
          @if (dashboard.data(); as data) {
            <p>{{ data.offer.reference }} · {{ data.offer.title }}</p>
          } @else {
            <p>Progress, current evidence, and the next legal action.</p>
          }
        </div>
        <a class="button secondary" routerLink="/offers">
          <i class="pi pi-arrow-left" aria-hidden="true"></i>
          All offers
        </a>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="dashboard.loading()"
        loadingLabel="Loading offer overview"
        [error]="dashboard.error()"
        (retry)="load()"
      />

      @if (dashboard.data(); as data) {
        <section class="overview-band">
          <div>
            <span class="eyebrow">Current state</span>
            <div class="state-line">
              <h2>{{ humanize(data.offer.state) }}</h2>
              <app-status-badge [value]="data.offer.state" />
            </div>
            <p>{{ data.offer.streamKey }} · version {{ data.offer.streamVersionNumber }}</p>
          </div>
          @if (data.nextAction && canUse(data.nextAction.allowedRoles)) {
            <div class="next-action">
              <span class="eyebrow">Next action</span>
              <a class="button" [routerLink]="data.nextAction.href">
                {{ data.nextAction.label }}
                <i class="pi pi-arrow-right" aria-hidden="true"></i>
              </a>
            </div>
          }
        </section>

        @if (data.sources.failed > 0) {
          <section class="empty-state compact" aria-labelledby="source-files-failed-title">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <h2 id="source-files-failed-title">Source files need attention</h2>
            <p>{{ data.sources.failed }} required {{ data.sources.failed === 1 ? 'file has' : 'files have' }} failed processing. Replace the affected file before generation.</p>
            @if (auth.hasRole('AUTHOR')) {
              <a class="button secondary" [routerLink]="['/offers', offerId, 'sources']">Review source files</a>
            }
          </section>
        } @else if (data.sources.processing > 0) {
          <section class="empty-state compact" aria-labelledby="source-files-processing-title" role="status">
            <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
            <h2 id="source-files-processing-title">Source files are processing</h2>
            <p>{{ data.sources.processing }} required {{ data.sources.processing === 1 ? 'file is' : 'files are' }} being checked. The overview will show when generation is ready.</p>
          </section>
        } @else if (data.sources.required > 0 && data.sources.ready === 0) {
          <section class="empty-state compact" aria-labelledby="start-source-files-title">
            <i class="pi pi-folder-open" aria-hidden="true"></i>
            <h2 id="start-source-files-title">Start with source files</h2>
            <p>Add the required customer material before generating the first offer revision.</p>
            @if (auth.hasRole('AUTHOR')) {
              <a class="button secondary" [routerLink]="['/offers', offerId, 'sources']">Open source intake</a>
            }
          </section>
        }

        <section class="section">
          <div class="section-header">
            <div><h2>Offer progress</h2><p>Every stage is retained as governed evidence.</p></div>
          </div>
          <ol class="progress-track" aria-label="Offer lifecycle progress">
            @for (stage of data.progress; track stage.key) {
              <li [attr.data-stage-status]="stage.status">
                <span class="progress-marker" aria-hidden="true">
                  <i class="pi" [class.pi-check]="stage.status === 'COMPLETE'" [class.pi-minus]="stage.status !== 'COMPLETE'"></i>
                </span>
                <div>
                  <strong>{{ stage.label }}</strong>
                  <span>{{ stageLabel(stage) }}</span>
                </div>
              </li>
            }
          </ol>
        </section>

        <section class="section summary-grid" aria-label="Offer status summary">
          <article class="summary-item">
            <i class="pi pi-folder" aria-hidden="true"></i>
            <div><span>Sources ready</span><strong>{{ data.sources.ready }} of {{ data.sources.required }} ready</strong></div>
            @if (data.sources.failed) { <small>{{ data.sources.failed }} failed</small> }
          </article>
          <article class="summary-item">
            <i class="pi pi-file-edit" aria-hidden="true"></i>
            <div><span>Revisions</span><strong>{{ data.revisions.total }}</strong></div>
            <small>{{ data.revisions.candidates }} candidates</small>
          </article>
          <article class="summary-item">
            <i class="pi pi-comments" aria-hidden="true"></i>
            <div><span>Feedback</span><strong>{{ data.feedback.total }}</strong></div>
            <small>{{ data.feedback.blocking }} blocking</small>
          </article>
          <article class="summary-item">
            <i class="pi pi-verified" aria-hidden="true"></i>
            <div><span>Checks</span><strong>{{ data.gates.blockingFailures ? 'Blocked' : (data.gates.eligibleForApproval ? 'Ready' : 'Pending') }}</strong></div>
            <small>{{ data.gates.advisoryWarnings }} warnings</small>
          </article>
          <article class="summary-item">
            <i class="pi pi-thumbs-up" aria-hidden="true"></i>
            <div><span>Approval</span><strong>{{ humanize(data.approval.status) }}</strong></div>
          </article>
          <article class="summary-item">
            <i class="pi pi-download" aria-hidden="true"></i>
            <div><span>Package</span><strong>{{ humanize(data.exports.status) }}</strong></div>
            <small>{{ data.exports.availableAssets }} / {{ data.exports.requiredAssets }} available</small>
          </article>
        </section>

        <section class="section activity-layout">
          <div>
            <div class="section-header"><h2>Recent activity</h2></div>
            @if (data.recentActivity.length) {
              <ol class="timeline">
                @for (activity of data.recentActivity; track activity.id) {
                  <li>
                    <div>
                      <strong>{{ humanize(activity.label) }}</strong>
                      <p>{{ activity.occurredAt | date:'medium' }} · {{ humanize(activity.kind) }}</p>
                      @if (activity.actorDisplayName) { <p>By {{ activity.actorDisplayName }}</p> }
                    </div>
                  </li>
                }
              </ol>
            } @else {
              <p class="muted">No activity is recorded after offer creation.</p>
            }
          </div>
          <aside class="next-views">
            <h2>Available views</h2>
            @for (view of data.views; track view.key) {
              @if (view.visible) {
                <a [routerLink]="view.href">
                  <span>{{ view.label }}</span>
                  <i class="pi pi-arrow-right" aria-hidden="true"></i>
                </a>
              }
            }
          </aside>
        </section>
      }
    </div>
  `,
  styles: `
    .overview-band { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; padding: 1.35rem 0 1.6rem; border-bottom: 1px solid var(--border); }
    .eyebrow { display: block; margin-bottom: 0.35rem; color: var(--text-muted); font-size: 0.72rem; font-weight: 800; text-transform: uppercase; }
    .state-line { display: flex; align-items: center; gap: 0.75rem; }
    .overview-band p { margin: 0.35rem 0 0; color: var(--text-muted); }
    .next-action { display: grid; justify-items: end; gap: 0.2rem; }
    .compact { min-height: 0; margin-top: 1.25rem; padding: 1.25rem; }
    .progress-track { display: grid; grid-template-columns: repeat(6, minmax(7rem, 1fr)); margin: 0; padding: 0; list-style: none; overflow-x: auto; }
    .progress-track li { position: relative; display: grid; grid-template-columns: auto 1fr; gap: 0.55rem; min-width: 8.5rem; padding-right: 1rem; }
    .progress-track li::after { position: absolute; top: 0.7rem; right: 0; left: 1.9rem; height: 1px; background: var(--border-strong); content: ''; }
    .progress-track li:last-child::after { display: none; }
    .progress-marker { z-index: 1; display: grid; place-items: center; width: 1.45rem; aspect-ratio: 1; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--surface); color: var(--text-muted); font-size: 0.65rem; }
    [data-stage-status='COMPLETE'] .progress-marker { border-color: var(--success-border); background: var(--success-soft); color: var(--success-text); }
    [data-stage-status='IN_PROGRESS'] .progress-marker { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-text); }
    [data-stage-status='BLOCKED'] .progress-marker { border-color: var(--danger-border); background: var(--danger-soft); color: var(--danger-text); }
    .progress-track strong, .progress-track span { display: block; }
    .progress-track strong { font-size: 0.78rem; }
    .progress-track div > span { margin-top: 0.15rem; color: var(--text-muted); font-size: 0.7rem; }
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0; padding: 0; border: 1px solid var(--border); border-radius: 7px; background: var(--surface); }
    .summary-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.7rem; min-height: 6.5rem; padding: 1rem; border-right: 1px solid var(--border); }
    .summary-item:last-child { border-right: 0; }
    .summary-item > i { margin-top: 0.2rem; color: var(--accent-text); }
    .summary-item span, .summary-item strong, .summary-item small { display: block; }
    .summary-item span, .summary-item small { color: var(--text-muted); }
    .summary-item strong { margin-top: 0.3rem; font-size: 1.15rem; }
    .summary-item small { grid-column: 2; }
    .activity-layout { display: grid; grid-template-columns: minmax(0, 2fr) minmax(15rem, 1fr); gap: 2rem; }
    .next-views { display: grid; align-content: start; gap: 0; }
    .next-views h2 { margin-bottom: 0.5rem; }
    .next-views a { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 2.8rem; padding: 0.55rem 0; border-bottom: 1px solid var(--border); font-weight: 700; text-decoration: none; }
    @media (max-width: 900px) {
      .overview-band, .activity-layout { display: grid; grid-template-columns: 1fr; }
      .next-action { justify-items: start; }
      .summary-item { border-right: 0; border-bottom: 1px solid var(--border); }
      .summary-item:last-child { border-bottom: 0; }
    }
    @media (max-width: 560px) {
      .progress-track { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.65rem; overflow: visible; }
      .progress-track li { min-width: 0; padding: 0.65rem; border: 1px solid var(--border); border-radius: 6px; }
      .progress-track li::after { display: none; }
    }
  `,
})
export class OfferOverviewPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly dashboard = new AsyncResource<OfferDashboard>();

  ngOnInit(): void { void this.load(); }

  load(): Promise<OfferDashboard | null> {
    return this.dashboard.load(() => this.api.request(this.api.client.GET('/api/v1/offers/{offerId}/dashboard', {
      params: { path: { offerId: this.offerId } },
    })));
  }

  canUse(roles: readonly components['schemas']['Role'][]): boolean {
    return roles.some((role) => this.auth.hasRole(role));
  }

  stageLabel(stage: DashboardStage): string {
    return this.humanize(stage.status);
  }

  humanize(value: string): string {
    const lower = value.toLowerCase().replaceAll('_', ' ');
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
}
