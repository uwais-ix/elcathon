import { DatePipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure} from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type StreamVersion = components['schemas']['StreamVersion'];

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Manage streams</h1><p>Draft, published, and retired stream versions.</p></div>
        <div class="page-actions">
          <a class="button secondary" routerLink="/admin/users">Users</a>
          <a class="button secondary" routerLink="/admin/audit">Audit</a>
        </div>
      </header>

      <app-page-feedback
        [loading]="streams.loading()"
        loadingLabel="Loading stream definitions"
        [error]="streams.error() || actionError()"
        (retry)="load()"
      />

      <section class="section split">
        <div>
          <div class="section-header"><h2>Version registry</h2></div>
          @if (streams.data(); as items) {
            @if (items.length) {
              <div class="table-wrap">
                <table aria-label="Administrative stream versions">
                  <thead><tr><th scope="col">Stream</th><th scope="col">Version</th><th scope="col">Status</th><th scope="col">Integrity</th><th scope="col">Lifecycle actions</th></tr></thead>
                  <tbody>
                    @for (version of ordered(items); track version.id) {
                      <tr>
                        <td><strong>{{ version.name }}</strong><div class="technical">{{ version.streamKey }}</div></td>
                        <td>Version {{ version.versionNumber }}<div class="muted">{{ version.publishedAt ? (version.publishedAt | date:'mediumDate') : 'Not published' }}</div></td>
                        <td><app-status-badge [value]="version.status" /></td>
                        <td class="technical truncate" [title]="version.definitionHash || ''">{{ version.definitionHash || 'Draft' }}</td>
                        <td>
                          <div class="page-actions">
                            <a
                              class="button secondary"
                              [routerLink]="['/admin/streams', version.streamKey, 'versions', version.id]"
                              [attr.aria-label]="'Open ' + version.streamKey + ' version ' + version.versionNumber"
                            >{{ version.status === 'DRAFT' ? 'Edit' : 'Inspect' }}</a>
                            @if (version.status === 'PUBLISHED') {
                              <button type="button" class="button secondary" (click)="createSuccessor(version)" [disabled]="runningAction() !== null">Create successor</button>
                              <button type="button" class="button danger" (click)="retire(version)" [disabled]="retireReason.invalid || runningAction() !== null">Retire</button>
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <div class="field panel">
                <label for="retire-reason">Retirement reason</label>
                <textarea id="retire-reason" [formControl]="retireReason"></textarea>
              </div>
            } @else {
              <section class="empty-state"><i class="pi pi-box" aria-hidden="true"></i><h2>No stream definitions</h2><p>Create the first draft stream.</p></section>
            }
          }
        </div>

        <form class="panel stack" [formGroup]="createForm" (ngSubmit)="createStream()">
          <h2>Create stream draft</h2>
          <div class="field"><label for="stream-key">Stream key</label><input id="stream-key" formControlName="streamKey" autocomplete="off" /></div>
          <div class="field"><label for="stream-name">Name</label><input id="stream-name" formControlName="name" autocomplete="off" /></div>
          <div class="field"><label for="stream-description">Description</label><textarea id="stream-description" formControlName="description"></textarea></div>
          <button class="button" type="submit" [disabled]="createForm.invalid || runningAction() !== null">
            @if (runningAction() === 'create') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Creating }
            @else { <i class="pi pi-plus" aria-hidden="true"></i> Create draft }
          </button>
        </form>
      </section>
    </div>
  `,
})
export class AdminStreamsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly streams = new AsyncResource<StreamVersion[]>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly runningAction = signal<'create' | 'successor' | 'retire' | null>(null);
  readonly retireReason = new FormControl('', { nonNullable: true, validators: Validators.required });
  readonly createForm = new FormGroup({
    streamKey: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[a-z0-9][a-z0-9_-]{1,99}$/)] }),
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    description: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<StreamVersion[] | null> {
    return this.streams.load(() => this.api.request(this.api.client.GET('/api/v1/admin/streams')));
  }

  async createStream(): Promise<void> {
    this.createForm.markAllAsTouched();
    if (this.createForm.invalid || this.runningAction()) return;
    this.runningAction.set('create');
    this.actionError.set(null);
    try {
      const value = this.createForm.getRawValue();
      const version = await this.api.request(this.api.client.POST('/api/v1/admin/streams', {
        params: { header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { streamKey: value.streamKey, name: value.name, description: value.description || undefined },
      }));
      await this.router.navigate(['/admin/streams', version.streamKey, 'versions', version.id]);
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async createSuccessor(version: StreamVersion): Promise<void> {
    if (this.runningAction()) return;
    this.runningAction.set('successor');
    this.actionError.set(null);
    try {
      const draft = await this.api.request(this.api.client.POST('/api/v1/admin/streams/{streamKey}/versions', {
        params: { path: { streamKey: version.streamKey }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { predecessorId: version.id },
      }));
      await this.router.navigate(['/admin/streams', draft.streamKey, 'versions', draft.id]);
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async retire(version: StreamVersion): Promise<void> {
    this.retireReason.markAsTouched();
    if (this.retireReason.invalid || this.runningAction()) return;
    this.runningAction.set('retire');
    this.actionError.set(null);
    try {
      await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/retire', {
        params: { path: { streamVersionId: version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { reason: this.retireReason.value },
      }));
      this.retireReason.reset('');
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  ordered(versions: StreamVersion[]): StreamVersion[] {
    return [...versions].sort((a, b) => a.streamKey.localeCompare(b.streamKey) || b.versionNumber - a.versionNumber);
  }
}
