import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';

type StreamSummary = components['schemas']['StreamSummary'];

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PageFeedbackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Create offer</h1>
          <p>The offer remains pinned to the selected published stream version.</p>
        </div>
        <a class="button secondary" routerLink="/offers">Cancel</a>
      </header>

      <app-page-feedback
        [loading]="streams.loading()"
        loadingLabel="Loading stream versions"
        [error]="streams.error() || submitError()"
        (retry)="streams.error() ? loadStreams() : submit()"
      />

      @if (!streams.loading() && !streams.error()) {
        @if (streams.data(); as items) {
          @if (items.length) {
            <form class="panel stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <div class="field">
                <label for="offer-title">Offer title</label>
                <input id="offer-title" formControlName="title" autocomplete="off" />
                @if (form.controls.title.touched && form.controls.title.invalid) {
                  <p class="field-error">Enter an offer title.</p>
                }
              </div>
              <div class="field">
                <label for="stream-version">Published stream version</label>
                <select id="stream-version" formControlName="streamVersionId">
                  <option value="">Select a stream version</option>
                  @for (stream of items; track stream.versionId) {
                    <option [value]="stream.versionId">{{ stream.name }} · version {{ stream.versionNumber }}</option>
                  }
                </select>
                @if (form.controls.streamVersionId.touched && form.controls.streamVersionId.invalid) {
                  <p class="field-error">Select a published stream version.</p>
                }
              </div>
              <div class="page-actions">
                <button class="button" type="submit" [disabled]="form.invalid || submitting()">
                  @if (submitting()) {
                    <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
                    Creating
                  } @else {
                    <i class="pi pi-plus" aria-hidden="true"></i>
                    Create offer
                  }
                </button>
              </div>
            </form>
          } @else {
            <section class="empty-state" aria-labelledby="no-selectable-streams-title">
              <i class="pi pi-lock" aria-hidden="true"></i>
              <h2 id="no-selectable-streams-title">No selectable stream versions</h2>
              <p>Only published stream versions can be used to create an offer.</p>
              <a class="button secondary" routerLink="/streams">Return to streams</a>
            </section>
          }
        }
      }
    </div>
  `,
})
export class OfferCreatePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly streams = new AsyncResource<StreamSummary[]>();
  readonly submitting = signal(false);
  readonly submitError = signal<ApiFailure | null>(null);
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(300)] }),
    streamVersionId: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  ngOnInit(): void {
    const selected = this.route.snapshot.queryParamMap.get('streamVersionId');
    if (selected) this.form.controls.streamVersionId.setValue(selected);
    void this.loadStreams();
  }

  loadStreams(): Promise<StreamSummary[] | null> {
    return this.streams.load(() => this.api.request(this.api.client.GET('/api/v1/streams')));
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    this.submitError.set(null);
    try {
      const offer = await this.api.request(
        this.api.client.POST('/api/v1/offers', {
          params: { header: { 'Idempotency-Key': crypto.randomUUID() } },
          body: this.form.getRawValue(),
        }),
      );
      await this.router.navigate(['/offers', offer.id, 'sources']);
    } catch (error) {
      this.submitError.set(error as ApiFailure);
    } finally {
      this.submitting.set(false);
    }
  }
}
