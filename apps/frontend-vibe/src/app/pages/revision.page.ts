import { DatePipe, JsonPipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type Feedback = components['schemas']['Feedback'];
type Revision = components['schemas']['Revision'];

interface RevisionData { revision: Revision; feedback: Feedback[] }

@Component({
  standalone: true,
  imports: [DatePipe, JsonPipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer revision</h1>
          @if (resource.data(); as data) {
            <p>Revision {{ data.revision.revisionNumber }} · {{ data.revision.origin }}</p>
          }
        </div>
        <div class="page-actions">
          @if (auth.hasRole('AUTHOR') || auth.hasRole('REVIEWER')) {
            <a class="button secondary" [routerLink]="['/offers', offerId, 'workspace']">Workspace</a>
          }
          <a class="button secondary" [routerLink]="['/offers', offerId, 'trace']">Trace</a>
        </div>
      </header>

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading immutable revision"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>Revision {{ data.revision.revisionNumber }}</h2>
              <p>{{ data.revision.createdAt | date:'medium' }} · schema {{ data.revision.schemaVersion }}</p>
            </div>
            <app-status-badge [value]="data.revision.status" />
          </div>
          <dl class="meta-list">
            <dt>Revision ID</dt><dd class="technical">{{ data.revision.id }}</dd>
            <dt>Parent</dt><dd class="technical">{{ data.revision.parentRevisionId || 'Root revision' }}</dd>
            <dt>Content hash</dt><dd class="technical">{{ data.revision.contentHash }}</dd>
            <dt>Unsupported units</dt><dd>{{ data.revision.unsupportedCount }}</dd>
          </dl>
          @if (data.revision.parentRevisionId && data.revision.status === 'CANDIDATE') {
            <a
              class="button secondary"
              [routerLink]="['/offers', offerId, 'compare', data.revision.parentRevisionId, data.revision.id]"
            >Compare with base</a>
          }
        </section>

        <section class="section">
          <div class="section-header"><h2>Content and source support</h2></div>
          @if (data.revision.contentUnits.length) {
            <div class="stack">
              @for (unit of data.revision.contentUnits; track unit.id) {
                <article class="panel" [attr.aria-labelledby]="'unit-' + unit.id">
                  <div class="section-header">
                    <div>
                      <h3 [id]="'unit-' + unit.id">{{ unit.stableKey }}</h3>
                      <span class="technical">{{ unit.unitType }} · {{ unit.id }}</span>
                    </div>
                    <app-status-badge [value]="unit.supportStatus" />
                  </div>
                  <pre class="json">{{ unit.content | json }}</pre>

                  @if (unit.citations.length) {
                    <h3>Citations</h3>
                    @for (citation of unit.citations; track citation.id) {
                      <details [id]="'citation-' + citation.id">
                        <summary>{{ citation.supportType }} · {{ citation.excerpt }}</summary>
                        <div class="details-content">
                          <dl class="meta-list">
                            <dt>Source version</dt><dd class="technical">{{ citation.sourceVersionId }}</dd>
                            <dt>Source integrity</dt><dd class="technical">{{ citation.sourceSha256 }}</dd>
                            <dt>Location</dt><dd><pre class="json">{{ citation.locator | json }}</pre></dd>
                            <dt>Excerpt</dt><dd>{{ citation.excerpt }}</dd>
                          </dl>
                          <a
                            class="button text"
                            [routerLink]="['/offers', offerId, 'workspace']"
                            [fragment]="'unit-' + unit.id"
                          >Back to content unit {{ unit.stableKey }}</a>
                        </div>
                      </details>
                    }
                  } @else {
                    <p class="notice warning">No citations are attached to this content unit.</p>
                  }
                </article>
              }
            </div>
          } @else {
            <section class="empty-state">
              <h2>No content units</h2>
              <p>This retained revision has no structured content units or citations.</p>
            </section>
          }
        </section>

        <section class="section split">
          <div>
            <div class="section-header"><h2>Feedback</h2></div>
            @if (data.feedback.length) {
              <div class="stack">
                @for (item of data.feedback; track item.id) {
                  <article class="panel">
                    <div class="section-header">
                      <h3>{{ item.category }}</h3>
                      <app-status-badge [value]="item.severity" />
                    </div>
                    <p>{{ item.requestedChange }}</p>
                    <p class="muted"><strong>Expected:</strong> {{ item.expectedOutcome }}</p>
                    <span class="technical">{{ item.createdAt | date:'medium' }} · {{ item.id }}</span>
                  </article>
                }
              </div>
            } @else {
              <section class="empty-state">
                <h2>No feedback</h2>
                <p>No feedback targets this revision.</p>
              </section>
            }
          </div>

          @if (auth.hasRole('AUTHOR')) {
            <form class="panel stack" [formGroup]="manualForm" (ngSubmit)="createManualRevision(data.revision)">
              <h2>Create manual revision</h2>
              <div class="field">
                <label for="manual-reason">Revision reason</label>
                <textarea id="manual-reason" formControlName="reason"></textarea>
              </div>
              <div class="field">
                <label for="manual-content">Normalized content (JSON)</label>
                <textarea id="manual-content" formControlName="normalizedContent"></textarea>
              </div>
              @if (jsonError()) { <p class="field-error">{{ jsonError() }}</p> }
              <button class="button" type="submit" [disabled]="manualForm.invalid || saving()">
                @if (saving()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Saving }
                @else { <i class="pi pi-save" aria-hidden="true"></i> Create revision }
              </button>
            </form>
          }
        </section>
      }
    </div>
  `,
})
export class RevisionPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly revisionId = this.route.snapshot.paramMap.get('revisionId') ?? '';
  readonly resource = new AsyncResource<RevisionData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly jsonError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly manualForm = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: Validators.required }),
    normalizedContent: new FormControl('{}', { nonNullable: true, validators: Validators.required }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<RevisionData | null> {
    return this.resource.load(async () => {
      const [revision, feedback] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}', { params: { path: { revisionId: this.revisionId } } })),
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/feedback', { params: { path: { revisionId: this.revisionId } } })),
      ]);
      this.manualForm.controls.normalizedContent.setValue(JSON.stringify(revision.normalizedContent, null, 2));
      return { revision, feedback };
    });
  }

  async createManualRevision(base: Revision): Promise<void> {
    this.manualForm.markAllAsTouched();
    if (this.manualForm.invalid || this.saving()) return;
    this.jsonError.set(null);
    let normalizedContent: Record<string, never>;
    try {
      const parsed: unknown = JSON.parse(this.manualForm.controls.normalizedContent.value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Content must be a JSON object.');
      normalizedContent = parsed as Record<string, never>;
    } catch (error) {
      this.jsonError.set(error instanceof Error ? error.message : 'Enter valid JSON.');
      return;
    }
    this.saving.set(true);
    this.actionError.set(null);
    try {
      const revision = await this.api.request(
        this.api.client.POST('/api/v1/revisions/{revisionId}/manual-revisions', {
          params: { path: { revisionId: base.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: {
            reason: this.manualForm.controls.reason.value,
            normalizedContent,
            expectedActiveRevisionId: base.id,
          },
        }),
      );
      await this.router.navigate(['/offers', this.offerId, 'revisions', revision.id]);
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.saving.set(false);
    }
  }
}
