import { JsonPipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type DeliverableDefinition = components['schemas']['DeliverableDefinition'];
type GateDefinition = components['schemas']['GateDefinition'];
type InputDefinition = components['schemas']['InputDefinition'];
type StreamVersion = components['schemas']['StreamVersion'];

@Component({
  standalone: true,
  imports: [JsonPipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Stream version</h1>
          @if (version.data(); as item) { <p>{{ item.streamKey }} · version {{ item.versionNumber }}</p> }
        </div>
        <a class="button secondary" routerLink="/admin/streams">Back to streams</a>
      </header>

      <app-page-feedback
        [loading]="version.loading()"
        loadingLabel="Loading stream version"
        [error]="version.error() || actionError()"
        (retry)="load()"
      />

      @if (version.data(); as item) {
        <section class="panel">
          <div class="section-header">
            <div><h2>{{ item.name }}</h2><p class="technical">{{ item.id }}</p></div>
            <app-status-badge [value]="item.status" />
          </div>
          <dl class="meta-list">
            <dt>Definition integrity</dt><dd class="technical">{{ item.definitionHash || 'Calculated on publication' }}</dd>
            <dt>Predecessor</dt><dd class="technical">{{ item.predecessorId || 'Initial version' }}</dd>
          </dl>
        </section>

        @if (item.status === 'DRAFT') {
          <form class="panel stack" [formGroup]="form" (ngSubmit)="save(item)">
            <div class="grid">
              <div class="field"><label for="version-name">Name</label><input id="version-name" formControlName="name" /></div>
              <div class="field"><label for="generation-policy">Generation policy version ID</label><input id="generation-policy" formControlName="generationPolicyVersionId" /></div>
              <div class="field"><label for="replay-package">Replay package version ID</label><input id="replay-package" formControlName="replayPackageVersionId" /></div>
            </div>
            <div class="field"><label for="version-description">Description</label><textarea id="version-description" formControlName="description"></textarea></div>
            <div class="field"><label for="input-definitions">Input definitions (JSON)</label><textarea id="input-definitions" formControlName="inputs"></textarea></div>
            <div class="field"><label for="deliverable-definitions">Deliverable definitions (JSON)</label><textarea id="deliverable-definitions" formControlName="deliverables"></textarea></div>
            <div class="field"><label for="gate-definitions">Gate definitions (JSON)</label><textarea id="gate-definitions" formControlName="gates"></textarea></div>
            @if (jsonError()) { <p class="field-error">{{ jsonError() }}</p> }
            <div class="page-actions">
              <button class="button secondary" type="submit" [disabled]="form.invalid || runningAction() !== null">
                @if (runningAction() === 'save') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Saving }
                @else { <i class="pi pi-save" aria-hidden="true"></i> Save draft }
              </button>
              <button class="button" type="button" [disabled]="form.dirty || runningAction() !== null" (click)="publish(item)">
                @if (runningAction() === 'publish') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Publishing }
                @else { <i class="pi pi-check-circle" aria-hidden="true"></i> Publish version }
              </button>
            </div>
          </form>
        } @else {
          <section class="section grid">
            <article class="panel"><h2>Inputs</h2><pre class="json">{{ item.inputs | json }}</pre></article>
            <article class="panel"><h2>Deliverables</h2><pre class="json">{{ item.deliverables | json }}</pre></article>
            <article class="panel"><h2>Gates</h2><pre class="json">{{ item.gates | json }}</pre></article>
          </section>
        }
      } @else if (!version.loading() && !version.error()) {
        <section class="empty-state"><h2>Stream version unavailable</h2><p>No version matches this identifier.</p></section>
      }
    </div>
  `,
})
export class AdminStreamVersionPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly streamVersionId = this.route.snapshot.paramMap.get('streamVersionId') ?? '';
  readonly version = new AsyncResource<StreamVersion | null>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly jsonError = signal<string | null>(null);
  readonly runningAction = signal<'save' | 'publish' | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    description: new FormControl('', { nonNullable: true }),
    generationPolicyVersionId: new FormControl('', { nonNullable: true, validators: Validators.required }),
    replayPackageVersionId: new FormControl('', { nonNullable: true }),
    inputs: new FormControl('[]', { nonNullable: true, validators: Validators.required }),
    deliverables: new FormControl('[]', { nonNullable: true, validators: Validators.required }),
    gates: new FormControl('[]', { nonNullable: true, validators: Validators.required }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<StreamVersion | null> {
    return this.version.load(async () => {
      const versions = await this.api.request(this.api.client.GET('/api/v1/admin/streams'));
      const item = versions.find((candidate) => candidate.id === this.streamVersionId) ?? null;
      if (item) {
        this.form.reset({
          name: item.name,
          description: item.description ?? '',
          generationPolicyVersionId: item.generationPolicyVersionId ?? '',
          replayPackageVersionId: item.replayPackageVersionId ?? '',
          inputs: JSON.stringify(item.inputs, null, 2),
          deliverables: JSON.stringify(item.deliverables, null, 2),
          gates: JSON.stringify(item.gates, null, 2),
        });
      }
      return item;
    });
  }

  async save(item: StreamVersion): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.runningAction()) return;
    this.jsonError.set(null);
    let inputs: InputDefinition[];
    let deliverables: DeliverableDefinition[];
    let gates: GateDefinition[];
    try {
      inputs = this.parseArray<InputDefinition>(this.form.controls.inputs.value, 'Input definitions');
      deliverables = this.parseArray<DeliverableDefinition>(this.form.controls.deliverables.value, 'Deliverable definitions');
      gates = this.parseArray<GateDefinition>(this.form.controls.gates.value, 'Gate definitions');
    } catch (error) {
      this.jsonError.set(error instanceof Error ? error.message : 'Enter valid JSON arrays.');
      return;
    }
    this.runningAction.set('save');
    this.actionError.set(null);
    const value = this.form.getRawValue();
    try {
      await this.api.request(this.api.client.PUT('/api/v1/admin/stream-versions/{streamVersionId}', {
        params: { path: { streamVersionId: item.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: {
          name: value.name,
          description: value.description || undefined,
          generationPolicyVersionId: value.generationPolicyVersionId,
          replayPackageVersionId: value.replayPackageVersionId || null,
          inputs,
          deliverables,
          gates,
        },
      }));
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async publish(item: StreamVersion): Promise<void> {
    if (this.form.dirty || this.runningAction()) return;
    this.runningAction.set('publish');
    this.actionError.set(null);
    try {
      await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/publish', {
        params: { path: { streamVersionId: item.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
      }));
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  private parseArray<T>(source: string, label: string): T[] {
    const value: unknown = JSON.parse(source);
    if (!Array.isArray(value)) throw new Error(`${label} must be a JSON array.`);
    return value as T[];
  }
}
