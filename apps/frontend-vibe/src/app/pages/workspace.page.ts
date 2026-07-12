import { DatePipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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

type Feedback = components['schemas']['Feedback'];
type GenerationAttempt = components['schemas']['GenerationAttempt'];
type Offer = components['schemas']['Offer'];
type Revision = components['schemas']['Revision'];
type RevisionSummary = components['schemas']['RevisionSummary'];

interface WorkspaceData {
  offer: Offer;
  attempts: GenerationAttempt[];
  revisions: RevisionSummary[];
  activeRevision: Revision | null;
}

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent, StructuredContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer workspace</h1>
          @if (workspace.data(); as data) {
            <p>{{ data.offer.reference }} · {{ data.offer.title }}</p>
          }
        </div>
        <div class="page-actions">
          @if (auth.hasRole('AUTHOR')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'sources']">Sources</a>
          }
          @if (auth.hasRole('REVIEWER') || auth.hasRole('APPROVER')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'governance']">Governance</a>
          }
          <a class="button secondary" [routerLink]="['/offers', offerId, 'trace']">Trace</a>
        </div>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="workspace.loading()"
        loadingLabel="Loading offer workspace"
        [error]="workspace.error() || actionError()"
        (retry)="load()"
      />

      @if (workspace.data(); as data) {
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>{{ data.offer.title }}</h2>
              <p>{{ data.offer.streamKey }} · version {{ data.offer.streamVersionNumber }}</p>
            </div>
            <app-status-badge [value]="data.offer.state" />
          </div>

          <form class="toolbar" [formGroup]="generationForm" (ngSubmit)="startGeneration()">
            <fieldset>
              <legend>Execution mode</legend>
              <div class="segmented">
                <label><input type="radio" formControlName="mode" value="REPLAY" />Replay</label>
                <label><input type="radio" formControlName="mode" value="LIVE" />Live</label>
              </div>
            </fieldset>
            @if (auth.hasRole('AUTHOR')) {
              <button
                type="submit"
                class="button"
                [disabled]="runningAction() || !generationForm.controls.mode.value || !['READY_TO_GENERATE', 'IN_REVIEW', 'GATES_PENDING', 'CHANGES_REQUESTED'].includes(data.offer.state)"
              >
                @if (runningAction() === 'generation') {
                  <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Starting
                } @else {
                  <i class="pi pi-sparkles" aria-hidden="true"></i> Generate revision
                }
              </button>
            }
          </form>

          @if (['DRAFT', 'SOURCES_PROCESSING'].includes(data.offer.state)) {
            <p class="notice warning">Generation is blocked until every required source finishes processing.</p>
          }
        </section>

        <div class="split section">
          <section>
            <div class="section-header">
              <div>
                <h2>Active web offer</h2>
                <p>Current promoted revision. Historical revisions remain unchanged.</p>
              </div>
              @if (data.activeRevision) {
                <a
                  class="button secondary"
                  [routerLink]="['/offers', offerId, 'revisions', data.activeRevision.id]"
                >Open revision</a>
              }
            </div>
            @if (data.activeRevision; as revision) {
              @if (revision.schemaVersion >= 2) {
                <app-structured-content class="web-offer" [value]="revision.normalizedContent" />
                @if (revision.contentUnits.length) {
                  <details class="evidence-details">
                    <summary>Content support evidence</summary>
                    <div class="details-content stack">
                      @for (unit of revision.contentUnits; track unit.id) {
                        <div [id]="'unit-' + unit.id" class="support-evidence">
                          <div>
                            <strong>{{ humanize(unit.stableKey) }}</strong>
                            <app-status-badge [value]="unit.supportStatus" />
                          </div>
                          @if (unit.citations.length) {
                            @for (citation of unit.citations; track citation.id; let citationNumber = $index) {
                              <a
                                [routerLink]="['/offers', offerId, 'revisions', revision.id]"
                                [fragment]="'citation-' + citation.id"
                              >Citation {{ citationNumber + 1 }}</a>
                            }
                          } @else {
                            <span class="muted">No citation attached</span>
                          }
                        </div>
                      }
                    </div>
                  </details>
                }
              } @else {
                <div class="stack">
                  @for (unit of revision.contentUnits; track unit.id) {
                    <article
                      class="panel"
                      [id]="'unit-' + unit.id"
                      [attr.aria-labelledby]="'unit-heading-' + unit.id"
                    >
                      <div class="section-header">
                        <div>
                          <h3 [id]="'unit-heading-' + unit.id">{{ humanize(unit.stableKey) }}</h3>
                          <span class="technical">{{ unit.unitType }}</span>
                        </div>
                        <app-status-badge [value]="unit.supportStatus" />
                      </div>
                      <app-structured-content [value]="unit.content" />
                      @if (unit.citations.length) {
                        <div class="page-actions">
                          @for (citation of unit.citations; track citation.id; let citationNumber = $index) {
                            <a
                              class="button text"
                              [routerLink]="['/offers', offerId, 'revisions', revision.id]"
                              [fragment]="'citation-' + citation.id"
                            >View citation {{ citationNumber + 1 }} evidence for {{ humanize(unit.stableKey) }}</a>
                          }
                        </div>
                      }
                    </article>
                  }
                </div>
              }
            } @else {
              <section class="empty-state" aria-labelledby="no-active-revision-title">
                <i class="pi pi-file-edit" aria-hidden="true"></i>
                <h2 id="no-active-revision-title">No active revision</h2>
                <p>Select an execution mode and start generation when sources are ready.</p>
              </section>
            }
          </section>

          <aside class="stack">
            <section class="panel">
              <div class="section-header"><h2>Revision history</h2></div>
              @if (data.revisions.length) {
                <ol class="timeline">
                  @for (revision of orderedRevisions(data.revisions); track revision.id) {
                    <li>
                      <div>
                        <a [routerLink]="['/offers', offerId, 'revisions', revision.id]">
                          Revision {{ revision.revisionNumber }}
                        </a>
                        <p>{{ revision.origin }} · {{ revision.status }} · {{ revision.createdAt | date:'medium' }}</p>
                        @if (revision.parentRevisionId && revision.status === 'CANDIDATE') {
                          <a
                            [routerLink]="['/offers', offerId, 'compare', revision.parentRevisionId, revision.id]"
                          >Compare candidate</a>
                        }
                      </div>
                    </li>
                  }
                </ol>
              } @else {
                <p class="muted">No revisions recorded.</p>
              }
            </section>

            <section class="panel">
              <div class="section-header"><h2>Generation attempts</h2></div>
              @if (data.attempts.length) {
                <div class="stack">
                  @for (attempt of orderedAttempts(data.attempts); track attempt.id) {
                    <details [open]="attempt.status === 'FAILED'">
                      <summary>
                        {{ attempt.mode }} · {{ attempt.createdAt | date:'short' }}
                        <app-status-badge [value]="attempt.status" />
                      </summary>
                      <div class="details-content">
                        <dl class="meta-list">
                          <dt>Attempt</dt><dd class="technical">{{ attempt.id }}</dd>
                          <dt>Policy</dt><dd class="technical">{{ attempt.generationPolicyVersionId }}</dd>
                          @if (attempt.retrievalSnapshot; as snapshot) {
                            <dt>Retrieval snapshot</dt><dd class="technical">{{ attempt.retrievalSnapshotId }}</dd>
                            <dt>Retrieval integrity</dt><dd class="technical">{{ snapshot.snapshotHash }}</dd>
                            <dt>Embedding model</dt><dd class="technical">{{ snapshot.embeddingModelKey }}</dd>
                            <dt>Retrieval method</dt><dd>{{ snapshot.configuration.algorithmKey }} · {{ snapshot.configuration.distanceMetric }}</dd>
                            <dt>Retrieval query</dt><dd class="technical">{{ snapshot.queryHash }}</dd>
                            <dt>Retrieval inputs</dt><dd class="technical">{{ snapshot.inputHash }}</dd>
                          } @else {
                            <dt>Retrieval snapshot</dt><dd>Not recorded for this legacy attempt</dd>
                          }
                          <dt>Prompt</dt><dd class="technical">{{ attempt.promptVersionId || 'Not recorded' }}</dd>
                          <dt>Skill</dt><dd class="technical">{{ attempt.skillVersionId || 'Not recorded' }}</dd>
                          <dt>Replay package</dt><dd class="technical">{{ attempt.replayPackageVersionId || 'Not applicable' }}</dd>
                          <dt>Provider</dt><dd>{{ attempt.generationRuntime.provider || attempt.provider || 'Replay package' }}</dd>
                          <dt>Model</dt><dd>{{ attempt.generationRuntime.model || attempt.model || 'Not applicable' }}</dd>
                          @if (attempt.generationRuntime.configurationHash) {
                            <dt>Runtime configuration</dt><dd class="technical">{{ attempt.generationRuntime.configurationHash }}</dd>
                          }
                          <dt>Input hash</dt><dd class="technical">{{ attempt.inputHash }}</dd>
                          <dt>Output hash</dt><dd class="technical">{{ attempt.outputHash || 'Not available' }}</dd>
                          <dt>Prompt tokens</dt><dd>{{ attempt.promptTokens ?? 'Not applicable' }}</dd>
                          <dt>Completion tokens</dt><dd>{{ attempt.completionTokens ?? 'Not applicable' }}</dd>
                          <dt>Initiated by</dt><dd class="technical">{{ attempt.initiatedBy }}</dd>
                          <dt>Resulting revision</dt><dd class="technical">{{ attempt.resultingRevisionId || 'None' }}</dd>
                          <dt>Started</dt><dd>{{ attempt.createdAt | date:'medium' }}</dd>
                          <dt>Completed</dt><dd>{{ attempt.completedAt ? (attempt.completedAt | date:'medium') : 'Not completed' }}</dd>
                          @if (attempt.retrievalSnapshot; as snapshot) {
                            <dt>Selected evidence</dt>
                            <dd>
                              <ol>
                                @for (item of snapshot.items; track item.id) {
                                  <li>
                                    <strong>Rank {{ item.rank }} · similarity {{ item.similarity }}</strong>
                                    <div class="technical">{{ item.sourceVersionId }} · chunk {{ item.sourceChunkId }}</div>
                                    <p>{{ item.excerpt }}</p>
                                  </li>
                                }
                              </ol>
                            </dd>
                          }
                        </dl>
                        @if (attempt.failureMessage) { <p class="notice danger">{{ attempt.failureMessage }}</p> }
                      </div>
                    </details>
                  }
                </div>
              } @else {
                <p class="muted">No generation attempts recorded.</p>
              }
            </section>
          </aside>
        </div>

        @if (auth.hasRole('REVIEWER') && data.activeRevision) {
          <section class="section">
            <div class="section-header">
              <div>
                <h2>Request an AI revision</h2>
                <p>Feedback creates a new attempt and candidate; the active revision is not overwritten.</p>
              </div>
            </div>
            <form class="panel stack" [formGroup]="feedbackForm" (ngSubmit)="submitFeedback(data.activeRevision.id)">
              <div class="grid">
                <div class="field">
                  <label for="feedback-category">Category</label>
                  <select id="feedback-category" formControlName="category">
                    @for (category of feedbackCategories; track category) { <option [value]="category">{{ category }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label for="feedback-severity">Severity</label>
                  <select id="feedback-severity" formControlName="severity">
                    @for (severity of feedbackSeverities; track severity) { <option [value]="severity">{{ severity }}</option> }
                  </select>
                </div>
                <div class="field">
                  <label for="feedback-unit">Content unit</label>
                  <select id="feedback-unit" formControlName="contentUnitId">
                    <option value="">Entire revision</option>
                    @for (unit of data.activeRevision.contentUnits; track unit.id) {
                      <option [value]="unit.id">{{ unit.stableKey }}</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label for="requested-change">Requested change</label>
                <textarea id="requested-change" formControlName="requestedChange"></textarea>
              </div>
              <div class="field">
                <label for="expected-outcome">Expected outcome</label>
                <textarea id="expected-outcome" formControlName="expectedOutcome"></textarea>
              </div>
              <button class="button" type="submit" [disabled]="feedbackForm.invalid || runningAction() !== null">
                @if (runningAction() === 'feedback') {
                  <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Starting candidate
                } @else {
                  <i class="pi pi-comments" aria-hidden="true"></i> Submit feedback and regenerate
                }
              </button>
            </form>
          </section>
        }
      }
    </div>
  `,
})
export class WorkspacePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly workspace = new AsyncResource<WorkspaceData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly runningAction = signal<'generation' | 'feedback' | null>(null);
  readonly generationForm = new FormGroup({
    mode: new FormControl<'LIVE' | 'REPLAY' | ''>('', { nonNullable: true, validators: Validators.required }),
  });
  readonly feedbackForm = new FormGroup({
    category: new FormControl<Feedback['category']>('ACCURACY', { nonNullable: true }),
    severity: new FormControl<Feedback['severity']>('MEDIUM', { nonNullable: true }),
    contentUnitId: new FormControl('', { nonNullable: true }),
    requestedChange: new FormControl('', { nonNullable: true, validators: Validators.required }),
    expectedOutcome: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  readonly feedbackCategories: readonly Feedback['category'][] = [
    'ACCURACY', 'COMPLETENESS', 'COMPLIANCE', 'STYLE', 'PRICING', 'CITATION', 'OTHER',
  ];
  readonly feedbackSeverities: readonly Feedback['severity'][] = ['LOW', 'MEDIUM', 'HIGH', 'BLOCKING'];

  humanize(value: string): string {
    const label = value.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  ngOnInit(): void {
    void this.load();
  }

  load(): Promise<WorkspaceData | null> {
    return this.workspace.load(async () => {
      const [offer, attempts, revisions] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId: this.offerId } } })),
        this.api.request(this.api.client.GET('/api/v1/offers/{offerId}/generation-attempts', { params: { path: { offerId: this.offerId } } })),
        this.api.request(this.api.client.GET('/api/v1/offers/{offerId}/revisions', { params: { path: { offerId: this.offerId } } })),
      ]);
      const activeRevision = offer.activeRevisionId
        ? await this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}', { params: { path: { revisionId: offer.activeRevisionId } } }))
        : null;
      return { offer, attempts, revisions, activeRevision };
    });
  }

  async startGeneration(feedbackIds: string[] = []): Promise<void> {
    const data = this.workspace.data();
    const mode = this.generationForm.controls.mode.value;
    if (!data || !mode || this.runningAction()) return;
    this.runningAction.set('generation');
    this.actionError.set(null);
    try {
      const accepted = await this.api.request(
        this.api.client.POST('/api/v1/offers/{offerId}/generation-attempts', {
          params: { path: { offerId: this.offerId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: {
            mode,
            baseRevisionId: feedbackIds.length > 0 ? data.offer.activeRevisionId : null,
            feedbackIds,
          },
        }),
      );
      this.updateAttempt(accepted);
      await this.api.pollUntil(
        () => this.api.request(this.api.client.GET('/api/v1/generation-attempts/{attemptId}', {
          params: { path: { attemptId: accepted.id } },
        })),
        (attempt) => ['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(attempt.status),
        (attempt) => this.updateAttempt(attempt),
      );
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async submitFeedback(revisionId: string): Promise<void> {
    this.feedbackForm.markAllAsTouched();
    if (this.feedbackForm.invalid || this.runningAction()) return;
    this.runningAction.set('feedback');
    this.actionError.set(null);
    try {
      const value = this.feedbackForm.getRawValue();
      const feedback = await this.api.request(
        this.api.client.POST('/api/v1/revisions/{revisionId}/feedback', {
          params: { path: { revisionId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: {
            category: value.category,
            severity: value.severity,
            requestedChange: value.requestedChange,
            expectedOutcome: value.expectedOutcome,
            contentUnitId: value.contentUnitId || undefined,
          },
        }),
      );
      this.runningAction.set(null);
      await this.startGeneration([feedback.id]);
      this.feedbackForm.reset({ category: 'ACCURACY', severity: 'MEDIUM', contentUnitId: '', requestedChange: '', expectedOutcome: '' });
    } catch (error) {
      this.actionError.set(error as ApiFailure);
      this.runningAction.set(null);
    }
  }

  orderedRevisions(revisions: RevisionSummary[]): RevisionSummary[] {
    return [...revisions].sort((a, b) => b.revisionNumber - a.revisionNumber);
  }

  orderedAttempts(attempts: GenerationAttempt[]): GenerationAttempt[] {
    return [...attempts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private updateAttempt(attempt: GenerationAttempt): void {
    this.workspace.data.update((data) => data ? {
      ...data,
      attempts: [...data.attempts.filter((item) => item.id !== attempt.id), attempt],
    } : data);
  }
}
