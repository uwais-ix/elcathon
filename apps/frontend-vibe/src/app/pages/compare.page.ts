import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { OfferNavigationComponent } from '../shared/offer-navigation.component';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StructuredContentComponent } from '../shared/structured-content.component';

type Offer = components['schemas']['Offer'];
type RevisionComparison = components['schemas']['RevisionComparison'];

interface CompareData { offer: Offer; comparison: RevisionComparison }

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, OfferNavigationComponent, PageFeedbackComponent, StructuredContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Compare revisions</h1>
          <p>Review the candidate against its immutable base before deciding.</p>
        </div>
        <a class="button secondary" [routerLink]="['/offers', offerId, 'workspace']">Workspace</a>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Building revision comparison"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="panel">
          <dl class="meta-list">
            <dt>Base revision</dt><dd class="technical">{{ data.comparison.baseRevisionId }}</dd>
            <dt>Candidate revision</dt><dd class="technical">{{ data.comparison.candidateRevisionId }}</dd>
            <dt>Candidate generation attempt</dt>
            <dd class="technical">{{ data.comparison.candidateGenerationAttemptId || 'Manual revision' }}</dd>
            <dt>Execution mode</dt><dd>{{ data.comparison.executionMode || 'Manual' }}</dd>
            <dt>Comparison integrity</dt><dd class="technical">{{ data.comparison.comparisonHash }}</dd>
            <dt>Unsupported delta</dt><dd>{{ signed(data.comparison.unsupportedDelta) }}</dd>
          </dl>
          @if (data.comparison.candidateStale) {
            <p class="notice warning">This candidate is stale because the active revision changed after generation began.</p>
          }
        </section>

        <section class="section grid">
          <article class="panel">
            <h2>Content changes</h2>
            @if (data.comparison.contentChanges.length) {
              <app-structured-content [value]="data.comparison.contentChanges" />
            } @else { <p class="muted">No material content changes.</p> }
          </article>
          <article class="panel">
            <h2>Citation changes</h2>
            @if (data.comparison.citationChanges.length) {
              <app-structured-content [value]="data.comparison.citationChanges" />
            } @else { <p class="muted">No citation changes.</p> }
          </article>
          <article class="panel">
            <h2>Support changes</h2>
            <p class="metric">{{ signed(data.comparison.unsupportedDelta) }}</p>
            <p class="muted">Change in unsupported content units.</p>
          </article>
          <article class="panel">
            <h2>Gate impact changes</h2>
            @if (data.comparison.gateImpactChanges.length) {
              <app-structured-content [value]="data.comparison.gateImpactChanges" />
            } @else { <p class="muted">No projected gate impact changes.</p> }
          </article>
        </section>

        <form class="panel stack" (submit)="$event.preventDefault()">
          <h2>Revision decision</h2>
          <div class="field">
            <label for="decision-reason">Decision reason</label>
            <textarea id="decision-reason" [formControl]="reason"></textarea>
          </div>
          <div class="page-actions">
            <button class="button danger" type="button" [disabled]="reason.invalid || deciding()" (click)="decide('REJECTED')">
              <i class="pi pi-times" aria-hidden="true"></i> Reject candidate
            </button>
            <button
              class="button"
              type="button"
              [disabled]="reason.invalid || deciding() || data.comparison.candidateStale"
              (click)="decide('PROMOTED')"
            >
              @if (deciding()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Recording }
              @else { <i class="pi pi-check" aria-hidden="true"></i> Promote candidate }
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: `.metric { margin: 1rem 0 0; font-size: 2rem; font-weight: 800; }`,
})
export class ComparePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly baseId = this.route.snapshot.paramMap.get('baseId') ?? '';
  readonly candidateId = this.route.snapshot.paramMap.get('candidateId') ?? '';
  readonly resource = new AsyncResource<CompareData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly deciding = signal(false);
  readonly reason = new FormControl('', { nonNullable: true, validators: Validators.required });

  ngOnInit(): void { void this.load(); }

  load(): Promise<CompareData | null> {
    return this.resource.load(async () => {
      const [offer, comparison] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId: this.offerId } } })),
        this.api.request(this.api.client.GET('/api/v1/revision-comparisons', {
          params: { query: { baseRevisionId: this.baseId, candidateRevisionId: this.candidateId } },
        })),
      ]);
      return { offer, comparison };
    });
  }

  async decide(outcome: 'PROMOTED' | 'REJECTED'): Promise<void> {
    this.reason.markAsTouched();
    const data = this.resource.data();
    if (!data || this.reason.invalid || this.deciding()) return;
    this.deciding.set(true);
    this.actionError.set(null);
    try {
      await this.api.request(
        this.api.client.POST('/api/v1/revisions/{revisionId}/decisions', {
          params: { path: { revisionId: this.candidateId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: {
            outcome,
            reason: this.reason.value,
            expectedActiveRevisionId: data.offer.activeRevisionId ?? null,
          },
        }),
      );
      await this.router.navigate(['/offers', this.offerId, 'workspace']);
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.deciding.set(false);
    }
  }

  signed(value: number): string { return value > 0 ? `+${value}` : String(value); }
}
