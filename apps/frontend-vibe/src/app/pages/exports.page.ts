import { DatePipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { OfferNavigationComponent } from '../shared/offer-navigation.component';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type ApprovalDecision = components['schemas']['ApprovalDecision'];
type ExportAttempt = components['schemas']['ExportAttempt'];
type Offer = components['schemas']['Offer'];

interface ExportData { offer: Offer; approvals: ApprovalDecision[]; attempts: ExportAttempt[] }

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer exports</h1>
          @if (resource.data(); as data) { <p>{{ data.offer.reference }} · {{ data.offer.title }}</p> }
        </div>
        <div class="page-actions">
          <a class="button secondary" [routerLink]="['/offers', offerId, 'governance']">Governance</a>
          <a class="button secondary" [routerLink]="['/offers', offerId, 'trace']">Trace</a>
        </div>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading export package history"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>Required package</h2>
              <p>DOCX, XLSX, and traceability manifest from one approved revision.</p>
            </div>
            <app-status-badge [value]="data.offer.state" />
          </div>
          <dl class="meta-list">
            <dt>Active revision</dt><dd class="technical">{{ data.offer.activeRevisionId || 'None' }}</dd>
            <dt>Latest approval</dt><dd>{{ latestApproval(data.approvals)?.outcome || 'None' }}</dd>
            <dt>Export attempts</dt><dd>{{ data.attempts.length }}</dd>
          </dl>
          @if (auth.hasRole('APPROVER')) {
            <button
              type="button"
              class="button"
              [disabled]="!canStart(data) || starting()"
              (click)="startExport(data)"
            >
              @if (starting()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Starting export }
              @else { <i class="pi pi-download" aria-hidden="true"></i> Start final export }
            </button>
          }
          @if (!canStart(data) && !data.attempts.some(isRunning)) {
            <p class="notice warning">A current approved revision is required before export can start.</p>
          }
        </section>

        <section class="section">
          <div class="section-header"><h2>Export attempts</h2></div>
          @if (data.attempts.length) {
            <div class="stack">
              @for (attempt of orderedAttempts(data.attempts); track attempt.id) {
                <article class="panel">
                  <div class="section-header">
                    <div>
                      <h3>Export {{ attempt.id }}</h3>
                      <p>{{ attempt.createdAt | date:'medium' }} · revision {{ attempt.revisionId }}</p>
                    </div>
                    <app-status-badge [value]="attempt.status" />
                  </div>
                  <dl class="meta-list">
                    <dt>Render payload</dt><dd class="technical">{{ attempt.renderPayloadHash }}</dd>
                    <dt>Approval</dt><dd class="technical">{{ attempt.approvalDecisionId }}</dd>
                  </dl>
                  @if (attempt.failureMessage) { <p class="notice danger">{{ attempt.failureMessage }}</p> }

                  <div class="table-wrap">
                    <table [attr.aria-label]="'Assets for export ' + attempt.id">
                      <thead><tr><th scope="col">Deliverable</th><th scope="col">Status</th><th scope="col">File</th><th scope="col">Integrity</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
                      <tbody>
                        @for (asset of attempt.assets; track asset.id) {
                          <tr>
                            <td><strong>{{ asset.kind }}</strong></td>
                            <td><app-status-badge [value]="asset.status" /></td>
                            <td>{{ asset.fileName || 'Pending' }} @if (asset.sizeBytes) { <span class="muted">· {{ asset.sizeBytes }} bytes</span> }</td>
                            <td class="technical truncate" [title]="asset.sha256 || ''">{{ asset.sha256 || 'Not available' }}</td>
                            <td>
                              @if (asset.status === 'AVAILABLE') {
                                <button
                                  type="button"
                                  class="button secondary"
                                  (click)="download(asset.id, asset.fileName || (asset.kind.toLowerCase() + '.bin'))"
                                  [attr.aria-label]="'Download ' + asset.kind"
                                ><i class="pi pi-download" aria-hidden="true"></i> Download</button>
                              } @else if (asset.failureMessage) {
                                <span class="field-error">{{ asset.failureMessage }}</span>
                              }
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </article>
              }
            </div>
          } @else {
            <section class="empty-state" aria-labelledby="no-exports-title">
              <i class="pi pi-download" aria-hidden="true"></i>
              <h2 id="no-exports-title">No export attempts</h2>
              <p>The required package becomes available after approval.</p>
            </section>
          }
        </section>
      }
    </div>
  `,
})
export class ExportsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly resource = new AsyncResource<ExportData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly starting = signal(false);

  ngOnInit(): void { void this.load(); }

  load(): Promise<ExportData | null> {
    return this.resource.load(async () => {
      const offer = await this.api.request(
        this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId: this.offerId } } }),
      );
      if (!offer.activeRevisionId) return { offer, approvals: [], attempts: [] };
      const [approvals, attempts] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/approval-decisions', { params: { path: { revisionId: offer.activeRevisionId } } })),
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/export-attempts', { params: { path: { revisionId: offer.activeRevisionId } } })),
      ]);
      return { offer, approvals, attempts };
    });
  }

  latestApproval(decisions: ApprovalDecision[]): ApprovalDecision | null {
    return [...decisions].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))[0] ?? null;
  }

  canStart(data: ExportData): boolean {
    return Boolean(
      data.offer.activeRevisionId &&
      this.latestApproval(data.approvals)?.outcome === 'APPROVED' &&
      !data.attempts.some(this.isRunning),
    );
  }

  readonly isRunning = (attempt: ExportAttempt): boolean => ['PENDING', 'RUNNING'].includes(attempt.status);

  async startExport(data: ExportData): Promise<void> {
    const approval = this.latestApproval(data.approvals);
    if (!data.offer.activeRevisionId || !approval || !this.canStart(data) || this.starting()) return;
    this.starting.set(true);
    this.actionError.set(null);
    try {
      const accepted = await this.api.request(this.api.client.POST('/api/v1/revisions/{revisionId}/export-attempts', {
        params: { path: { revisionId: data.offer.activeRevisionId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { approvalDecisionId: approval.id, expectedActiveRevisionId: data.offer.activeRevisionId },
      }));
      this.updateAttempt(accepted);
      await this.api.pollUntil(
        () => this.api.request(this.api.client.GET('/api/v1/export-attempts/{exportAttemptId}', {
          params: { path: { exportAttemptId: accepted.id } },
        })),
        (attempt) => ['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(attempt.status),
        (attempt) => this.updateAttempt(attempt),
      );
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.starting.set(false);
    }
  }

  async download(assetId: string, fileName: string): Promise<void> {
    this.actionError.set(null);
    try {
      await this.api.downloadExportAsset(assetId, fileName);
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    }
  }

  orderedAttempts(attempts: ExportAttempt[]): ExportAttempt[] {
    return [...attempts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private updateAttempt(attempt: ExportAttempt): void {
    this.resource.data.update((data) => data ? {
      ...data,
      attempts: [...data.attempts.filter((item) => item.id !== attempt.id), attempt],
    } : data);
  }
}
