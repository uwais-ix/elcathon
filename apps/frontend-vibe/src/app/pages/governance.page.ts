import { DatePipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { OfferNavigationComponent } from '../shared/offer-navigation.component';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';
import { StructuredContentComponent } from '../shared/structured-content.component';

type ApprovalDecision = components['schemas']['ApprovalDecision'];
type GateEvaluationAttempt = components['schemas']['GateEvaluationAttempt'];
type GateResult = components['schemas']['GateResult'];
type Offer = components['schemas']['Offer'];

interface GovernanceData {
  offer: Offer;
  gates: GateEvaluationAttempt[];
  approvals: ApprovalDecision[];
}

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent, StructuredContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer governance</h1>
          @if (resource.data(); as data) { <p>{{ data.offer.reference }} · {{ data.offer.title }}</p> }
        </div>
        <div class="page-actions">
          <a class="button secondary" [routerLink]="['/offers', offerId, 'workspace']">Workspace</a>
          @if (auth.hasRole('APPROVER')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'exports']">Exports</a>
          }
        </div>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading gate and approval evidence"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>Eligibility</h2>
              <p>All decisions remain attached to revision {{ data.offer.activeRevisionId || 'none' }}.</p>
            </div>
            <app-status-badge [value]="data.offer.state" />
          </div>
          @if (!data.offer.activeRevisionId) {
            <p class="notice warning">Promote a revision before evaluating gates.</p>
          } @else if (blockingFailures(data.gates).length) {
            <p class="notice danger">Blocking gate failures must be resolved before approval or export.</p>
          } @else if (!latestSuccessfulGate(data.gates)) {
            <p class="notice warning">A successful gate evaluation is required before approval.</p>
          } @else {
            <p class="notice">The latest gate evaluation has no unresolved blocking failures.</p>
          }
        </section>

        <section class="section">
          <div class="section-header">
            <div>
              <h2>Gate evaluations</h2>
              <p>Revision-specific blocking and advisory outcomes.</p>
            </div>
            @if (auth.hasRole('REVIEWER')) {
              <button
                type="button"
                class="button"
                [disabled]="!data.offer.activeRevisionId || runningAction() !== null"
                (click)="evaluate(data.offer.activeRevisionId)"
              >
                @if (runningAction() === 'gates') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Evaluating }
                @else { <i class="pi pi-shield" aria-hidden="true"></i> Evaluate gates }
              </button>
            }
          </div>

          @if (data.gates.length) {
            <div class="stack">
              @for (attempt of orderedGates(data.gates); track attempt.id) {
                <article class="panel">
                  <div class="section-header">
                    <div>
                      <h3>Evaluation {{ attempt.id }}</h3>
                      <p>{{ attempt.createdAt | date:'medium' }} · input {{ attempt.inputHash }}</p>
                    </div>
                    <app-status-badge [value]="attempt.status" />
                  </div>
                  @if (attempt.failureMessage) { <p class="notice danger">{{ attempt.failureMessage }}</p> }
                  @if (attempt.results.length) {
                    <div class="table-wrap">
                      <table [attr.aria-label]="'Gate results for evaluation ' + attempt.id">
                        <thead>
                          <tr><th scope="col">Gate</th><th scope="col">Severity</th><th scope="col">Outcome</th><th scope="col">Evidence</th><th scope="col">Acknowledgement</th></tr>
                        </thead>
                        <tbody>
                          @for (result of attempt.results; track result.id) {
                            <tr>
                              <td><strong>{{ result.gateDefinitionKey }}</strong><div class="technical">{{ result.resultHash }}</div></td>
                              <td><app-status-badge [value]="result.severity" /></td>
                              <td><app-status-badge [value]="result.outcome" /></td>
                              <td><app-structured-content [value]="result.detail" /></td>
                              <td>
                                @if (result.severity === 'ADVISORY' && result.outcome === 'WARNING' && !result.acknowledged && (auth.hasRole('REVIEWER') || auth.hasRole('APPROVER'))) {
                                  <button
                                    type="button"
                                    class="button secondary"
                                    [disabled]="acknowledgementReason.invalid || runningAction() !== null"
                                    (click)="acknowledge(result)"
                                    [attr.aria-label]="'Acknowledge advisory gate ' + result.gateDefinitionKey"
                                  >Acknowledge</button>
                                } @else {
                                  {{ result.acknowledged ? 'Acknowledged' : 'Not required' }}
                                }
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </article>
              }
            </div>
            @if ((auth.hasRole('REVIEWER') || auth.hasRole('APPROVER')) && hasUnacknowledgedWarning(data.gates)) {
              <div class="field panel">
                <label for="acknowledgement-reason">Advisory acknowledgement reason</label>
                <textarea id="acknowledgement-reason" [formControl]="acknowledgementReason"></textarea>
              </div>
            }
          } @else {
            <section class="empty-state" aria-labelledby="no-gates-title">
              <i class="pi pi-shield" aria-hidden="true"></i>
              <h2 id="no-gates-title">No gate evaluations</h2>
              <p>Evaluate the promoted revision to establish approval eligibility.</p>
            </section>
          }
        </section>

        <section class="section split">
          <div>
            <div class="section-header"><h2>Approval history</h2></div>
            @if (data.approvals.length) {
              <ol class="timeline">
                @for (decision of orderedApprovals(data.approvals); track decision.id) {
                  <li>
                    <div>
                      <strong>{{ decision.outcome }}</strong>
                      <p>{{ decision.decidedAt | date:'medium' }} · {{ decision.reason || 'No reason provided' }}</p>
                      <span class="technical">{{ decision.id }}</span>
                    </div>
                  </li>
                }
              </ol>
            } @else {
              <section class="empty-state"><h2>No approval decisions</h2><p>No decision is attached to this revision.</p></section>
            }
          </div>

          @if (auth.hasRole('APPROVER')) {
            <form class="panel stack" (submit)="$event.preventDefault()">
              <h2>Record approval decision</h2>
              <div class="field">
                <label for="approval-reason">Decision reason</label>
                <textarea id="approval-reason" [formControl]="approvalReason"></textarea>
              </div>
              <div class="page-actions">
                <button
                  type="button"
                  class="button danger"
                  [disabled]="approvalReason.invalid || runningAction() !== null || !latestSuccessfulGate(data.gates)"
                  (click)="approve('REJECTED', data)"
                >Reject revision</button>
                <button
                  type="button"
                  class="button"
                  [disabled]="approvalReason.invalid || runningAction() !== null || !canApprove(data)"
                  (click)="approve('APPROVED', data)"
                >
                  @if (runningAction() === 'approval') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Recording }
                  @else { <i class="pi pi-check" aria-hidden="true"></i> Approve revision }
                </button>
              </div>
            </form>
          }
        </section>
      }
    </div>
  `,
})
export class GovernancePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly resource = new AsyncResource<GovernanceData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly runningAction = signal<'gates' | 'acknowledgement' | 'approval' | null>(null);
  readonly acknowledgementReason = new FormControl('', { nonNullable: true, validators: Validators.required });
  readonly approvalReason = new FormControl('', { nonNullable: true, validators: Validators.required });

  ngOnInit(): void { void this.load(); }

  load(): Promise<GovernanceData | null> {
    return this.resource.load(async () => {
      const offer = await this.api.request(
        this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId: this.offerId } } }),
      );
      if (!offer.activeRevisionId) return { offer, gates: [], approvals: [] };
      const [gates, approvals] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/gate-evaluations', { params: { path: { revisionId: offer.activeRevisionId } } })),
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/approval-decisions', { params: { path: { revisionId: offer.activeRevisionId } } })),
      ]);
      return { offer, gates, approvals };
    });
  }

  async evaluate(revisionId: string | null | undefined): Promise<void> {
    if (!revisionId || this.runningAction()) return;
    await this.runAction('gates', async () => {
      const accepted = await this.api.request(this.api.client.POST('/api/v1/revisions/{revisionId}/gate-evaluations', {
        params: { path: { revisionId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
      }));
      this.updateGate(accepted);
      await this.api.pollUntil(
        () => this.api.request(this.api.client.GET('/api/v1/gate-evaluation-attempts/{gateEvaluationAttemptId}', {
          params: { path: { gateEvaluationAttemptId: accepted.id } },
        })),
        (attempt) => ['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(attempt.status),
        (attempt) => this.updateGate(attempt),
      );
    });
  }

  async acknowledge(result: GateResult): Promise<void> {
    this.acknowledgementReason.markAsTouched();
    if (this.acknowledgementReason.invalid || this.runningAction()) return;
    await this.runAction('acknowledgement', () =>
      this.api.request(this.api.client.POST('/api/v1/gate-results/{gateResultId}/acknowledgements', {
        params: { path: { gateResultId: result.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { reason: this.acknowledgementReason.value },
      })),
    );
    this.acknowledgementReason.reset('');
  }

  async approve(outcome: 'APPROVED' | 'REJECTED', data: GovernanceData): Promise<void> {
    this.approvalReason.markAsTouched();
    const gate = this.latestSuccessfulGate(data.gates);
    if (!data.offer.activeRevisionId || !gate || this.approvalReason.invalid || this.runningAction()) return;
    await this.runAction('approval', () =>
      this.api.request(this.api.client.POST('/api/v1/revisions/{revisionId}/approval-decisions', {
        params: { path: { revisionId: data.offer.activeRevisionId! }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: {
          outcome,
          reason: this.approvalReason.value,
          gateEvaluationAttemptId: gate.id,
          expectedActiveRevisionId: data.offer.activeRevisionId!,
        },
      })),
    );
  }

  canApprove(data: GovernanceData): boolean {
    return Boolean(
      data.offer.activeRevisionId &&
      this.latestSuccessfulGate(data.gates) &&
      this.blockingFailures(data.gates).length === 0 &&
      !this.hasUnacknowledgedWarning(data.gates),
    );
  }

  latestSuccessfulGate(attempts: GateEvaluationAttempt[]): GateEvaluationAttempt | null {
    return this.orderedGates(attempts).find((attempt) => attempt.status === 'SUCCEEDED') ?? null;
  }

  blockingFailures(attempts: GateEvaluationAttempt[]): GateResult[] {
    return this.latestSuccessfulGate(attempts)?.results.filter(
      (result) => result.severity === 'BLOCKING' && result.outcome !== 'PASS',
    ) ?? [];
  }

  hasUnacknowledgedWarning(attempts: GateEvaluationAttempt[]): boolean {
    return Boolean(this.latestSuccessfulGate(attempts)?.results.some(
      (result) => result.severity === 'ADVISORY' && result.outcome === 'WARNING' && !result.acknowledged,
    ));
  }

  orderedGates(attempts: GateEvaluationAttempt[]): GateEvaluationAttempt[] {
    return [...attempts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  orderedApprovals(decisions: ApprovalDecision[]): ApprovalDecision[] {
    return [...decisions].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));
  }

  private async runAction<T>(name: 'gates' | 'acknowledgement' | 'approval', work: () => Promise<T>): Promise<void> {
    this.runningAction.set(name);
    this.actionError.set(null);
    try {
      await work();
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  private updateGate(attempt: GateEvaluationAttempt): void {
    this.resource.data.update((data) => data ? {
      ...data,
      gates: [...data.gates.filter((item) => item.id !== attempt.id), attempt],
    } : data);
  }
}
