import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure } from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { OfferNavigationComponent } from '../shared/offer-navigation.component';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';
import { StructuredContentComponent } from '../shared/structured-content.component';
import {
  applyManualFieldEdits,
  editableManualFields,
  hasComplexManualFields,
  type ManualFieldValue,
} from './manual-revision-content';

type Feedback = components['schemas']['Feedback'];
type Offer = components['schemas']['Offer'];
type Revision = components['schemas']['Revision'];
type StreamVersion = components['schemas']['StreamVersion'];

interface RevisionData { revision: Revision; feedback: Feedback[]; offer: Offer }

function manualFieldForm(field: ManualFieldValue, label: string) {
  return new FormGroup({
    key: new FormControl(field.key, { nonNullable: true }),
    label: new FormControl(label, { nonNullable: true }),
    kind: new FormControl(field.kind, { nonNullable: true }),
    value: new FormControl(field.value, {
      nonNullable: true,
      validators: field.kind === 'number'
        ? [Validators.required, Validators.pattern(/^-?(?:\d+|\d*\.\d+)$/)]
        : [],
    }),
  });
}

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent, StructuredContentComponent],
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

      <app-offer-navigation [offerId]="offerId" />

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
          <div class="section-header"><h2>Offer content</h2></div>
          @if (data.revision.schemaVersion >= 2) {
            <app-structured-content class="web-offer" [value]="data.revision.normalizedContent" />
          }

          <div class="section-header evidence-heading"><h2>Content and source support</h2></div>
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
                  <app-structured-content [value]="unit.content" />

                  @if (unit.citations.length) {
                    <h3>Citations</h3>
                    @for (citation of unit.citations; track citation.id) {
                      <details [id]="'citation-' + citation.id">
                        <summary>{{ citation.supportType }} · {{ citation.excerpt }}</summary>
                        <div class="details-content">
                          <dl class="meta-list">
                            <dt>Source version</dt><dd class="technical">{{ citation.sourceVersionId }}</dd>
                            <dt>Source integrity</dt><dd class="technical">{{ citation.sourceSha256 }}</dd>
                            <dt>Location</dt><dd><app-structured-content [value]="citation.locator" /></dd>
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

          @if (auth.hasRole('AUTHOR') && data.offer.activeRevisionId === data.revision.id) {
            <form class="panel stack" [formGroup]="manualForm" (ngSubmit)="createManualRevision(data.revision)">
              <h2>Create manual revision</h2>
              <div class="field">
                <label for="manual-reason">Revision reason</label>
                <textarea id="manual-reason" formControlName="reason"></textarea>
              </div>
              <fieldset class="stack">
                <legend>Editable content fields</legend>
                @for (field of manualFields.controls; track field.controls.key.value; let index = $index) {
                  <div class="field">
                    <label [for]="'manual-field-' + index">{{ field.controls.label.value }}</label>
                    @if (field.controls.kind.value === 'boolean') {
                      <select [id]="'manual-field-' + index" [formControl]="field.controls.value">
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    } @else if (field.controls.kind.value === 'number') {
                      <input [id]="'manual-field-' + index" type="number" step="any" [formControl]="field.controls.value" />
                    } @else {
                      <textarea [id]="'manual-field-' + index" [formControl]="field.controls.value"></textarea>
                    }
                    @if (field.controls.value.touched && field.controls.value.invalid) {
                      <p class="field-error">Enter a valid {{ field.controls.kind.value === 'number' ? 'number' : 'value' }}.</p>
                    }
                  </div>
                }
                @if (!manualFields.length) { <p class="muted">This revision has no plain text or numeric fields available for manual editing.</p> }
                @if (calculatedFieldCount()) { <p class="notice">{{ calculatedFieldCount() }} calculated {{ calculatedFieldCount() === 1 ? 'value is' : 'values are' }} preserved automatically and cannot be overwritten manually.</p> }
                @if (hasComplexContent(data.revision)) { <p class="notice">Tables and nested content remain unchanged. Use reviewer feedback to regenerate complex sections.</p> }
              </fieldset>
              <button class="button" type="submit" [disabled]="manualForm.invalid || manualFields.invalid || !manualFields.length || saving()">
                @if (saving()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Saving }
                @else { <i class="pi pi-save" aria-hidden="true"></i> Create revision }
              </button>
            </form>
          } @else if (auth.hasRole('AUTHOR')) {
            <aside class="panel stack" aria-labelledby="historical-revision-title">
              <h2 id="historical-revision-title">Historical revision</h2>
              <p class="muted">Manual corrections must start from the current active revision so a retained version is never overwritten.</p>
              @if (data.offer.activeRevisionId) {
                <a class="button secondary" [routerLink]="['/offers', offerId, 'revisions', data.offer.activeRevisionId]">Open active revision</a>
              }
            </aside>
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
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthStore);
  offerId = '';
  revisionId = '';
  readonly resource = new AsyncResource<RevisionData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly saving = signal(false);
  readonly calculatedFieldCount = signal(0);
  readonly manualForm = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  readonly manualFields = new FormArray<ReturnType<typeof manualFieldForm>>([]);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.offerId = params.get('offerId') ?? '';
      this.revisionId = params.get('revisionId') ?? '';
      this.actionError.set(null);
      this.manualForm.reset({ reason: '' }, { emitEvent: false });
      void this.load();
    });
  }

  load(): Promise<RevisionData | null> {
    const offerId = this.offerId;
    const revisionId = this.revisionId;
    return this.resource.load(async () => {
      const [revision, feedback, offer] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}', { params: { path: { revisionId } } })),
        this.api.request(this.api.client.GET('/api/v1/revisions/{revisionId}/feedback', { params: { path: { revisionId } } })),
        this.api.request(this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId } } })),
      ]);
      const stream = revision.schemaVersion >= 2 ? await this.loadPinnedStream(offer) : null;
      const definitions = new Map((stream?.canonicalFields ?? []).map((field) => [field.key, field]));
      const editableKeys = new Set((stream?.canonicalFields ?? [])
        .filter((field) => field.sourcePolicy !== 'CALCULATED')
        .map((field) => field.key));
      this.calculatedFieldCount.set((stream?.canonicalFields ?? [])
        .filter((field) => field.sourcePolicy === 'CALCULATED').length);
      this.manualFields.clear({ emitEvent: false });
      editableManualFields(revision.normalizedContent, revision.schemaVersion)
        .filter((field) => !definitions.size || editableKeys.has(field.key))
        .forEach((field) => this.manualFields.push(manualFieldForm(
          field,
          definitions.get(field.key)?.label ?? this.humanize(field.key),
        ), { emitEvent: false }));
      return { revision, feedback, offer };
    });
  }

  async createManualRevision(base: Revision): Promise<void> {
    this.manualForm.markAllAsTouched();
    this.manualFields.markAllAsTouched();
    const activeRevisionId = this.resource.data()?.offer.activeRevisionId;
    if (activeRevisionId !== base.id || this.manualForm.invalid || this.manualFields.invalid
        || !this.manualFields.length || this.saving()) return;
    const normalizedContent = applyManualFieldEdits(
      base.normalizedContent,
      base.schemaVersion,
      this.manualFields.controls.map((field) => field.getRawValue()),
    );
    this.saving.set(true);
    this.actionError.set(null);
    try {
      const revision = await this.api.request(
        this.api.client.POST('/api/v1/revisions/{revisionId}/manual-revisions', {
          params: { path: { revisionId: base.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: {
            reason: this.manualForm.controls.reason.value,
            normalizedContent,
            expectedActiveRevisionId: activeRevisionId,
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

  humanize(value: string): string {
    const label = value.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  hasComplexContent(revision: Revision): boolean {
    return hasComplexManualFields(revision.normalizedContent, revision.schemaVersion);
  }

  private loadPinnedStream(offer: Offer): Promise<StreamVersion> {
    return this.api.request(this.api.client.GET('/api/v1/streams/{streamKey}/versions/{versionNumber}', {
      params: { path: { streamKey: offer.streamKey, versionNumber: offer.streamVersionNumber } },
    }));
  }
}
