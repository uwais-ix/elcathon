import { DatePipe } from '@angular/common';
import type { ElementRef, OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import type { ApiFailure } from '../core/api.service';
import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type StreamVersion = components['schemas']['StreamVersion'];
type StreamStatus = StreamVersion['status'];

interface StreamGroup {
  streamKey: string;
  name: string;
  description: string | null;
  versions: StreamVersion[];
}

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Manage streams</h1>
          <p>Create a guided stream or reuse a proven definition without editing technical configuration.</p>
        </div>
        <div class="page-actions">
          <a class="button secondary" routerLink="/admin/users">Users</a>
          <a class="button secondary" routerLink="/admin/audit">Audit</a>
          <button type="button" class="button" (click)="openStartDialog()">
            <i class="pi pi-plus" aria-hidden="true"></i>
            Start blank
          </button>
        </div>
      </header>

      <app-page-feedback
        [loading]="streams.loading()"
        loadingLabel="Loading stream definitions"
        [error]="streams.error() || actionError()"
        (retry)="load()"
      />

      <section class="registry-toolbar" aria-label="Stream registry filters">
        <div class="field search-field">
          <label for="stream-search">Search streams</label>
          <div class="input-with-icon">
            <i class="pi pi-search" aria-hidden="true"></i>
            <input
              id="stream-search"
              type="search"
              autocomplete="off"
              placeholder="Search by name or key…"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
            />
          </div>
        </div>
        <div class="field status-field">
          <label for="stream-status">Version status</label>
          <select id="stream-status" [value]="statusFilter()" (change)="setStatusFilter($any($event.target).value)">
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="RETIRED">Retired</option>
          </select>
        </div>
      </section>

      @if (!streams.loading() && !streams.error() && streams.data(); as items) {
        @if (groups(items).length) {
          <div class="stream-registry">
            @for (group of groups(items); track group.streamKey) {
              <section class="stream-group" [attr.aria-labelledby]="'stream-' + group.streamKey">
                <header class="stream-group-header">
                  <div class="stream-identity">
                    <span class="stream-icon" aria-hidden="true"><i class="pi pi-sitemap"></i></span>
                    <div>
                      <h2 [id]="'stream-' + group.streamKey">{{ group.name }}</h2>
                      <p>{{ group.description || 'No description supplied.' }}</p>
                      <span class="technical">{{ group.streamKey }}</span>
                    </div>
                  </div>
                  <div class="page-actions">
                    @if (latestPublished(group.versions); as published) {
                      <button type="button" class="button" (click)="openDuplicateDialog(published)">
                        <i class="pi pi-copy" aria-hidden="true"></i>
                        Duplicate
                      </button>
                      <button type="button" class="button secondary" (click)="createSuccessor(published)" [disabled]="runningAction() !== null">
                        <i class="pi pi-plus-circle" aria-hidden="true"></i>
                        New version
                      </button>
                    }
                  </div>
                </header>

                <div class="table-wrap">
                  <table [attr.aria-label]="group.name + ' versions'">
                    <thead>
                      <tr>
                        <th scope="col">Version</th>
                        <th scope="col">Status</th>
                        <th scope="col">Published</th>
                        <th scope="col">Configuration</th>
                        <th scope="col"><span class="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (version of group.versions; track version.id) {
                        <tr>
                          <td><strong>Version {{ version.versionNumber }}</strong></td>
                          <td><app-status-badge [value]="version.status" /></td>
                          <td>{{ version.publishedAt ? (version.publishedAt | date:'mediumDate') : 'Not published' }}</td>
                          <td>
                            <span>{{ configurationSummary(version) }}</span>
                            @if (version.copiedFromVersionId) { <small>Duplicated from an existing stream</small> }
                          </td>
                          <td>
                            <div class="row-actions">
                              <a
                                class="button secondary"
                                [routerLink]="['/admin/streams', version.streamKey, 'versions', version.id]"
                                [attr.aria-label]="(version.status === 'DRAFT' ? 'Configure ' : 'Inspect ') + version.name + ' version ' + version.versionNumber"
                              >{{ version.status === 'DRAFT' ? 'Configure' : 'Inspect' }}</a>
                              @if (version.status === 'PUBLISHED') {
                                <button
                                  type="button"
                                  class="icon-button"
                                  title="Duplicate this version"
                                  [attr.aria-label]="'Duplicate ' + version.name + ' version ' + version.versionNumber"
                                  (click)="openDuplicateDialog(version)"
                                ><i class="pi pi-copy" aria-hidden="true"></i></button>
                                <button
                                  type="button"
                                  class="icon-button danger-icon"
                                  title="Retire this version"
                                  [attr.aria-label]="'Retire ' + version.name + ' version ' + version.versionNumber"
                                  (click)="openRetireDialog(version)"
                                ><i class="pi pi-ban" aria-hidden="true"></i></button>
                              }
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </section>
            }
          </div>
        } @else {
          <section class="empty-state" aria-labelledby="no-stream-definitions-title">
            <i class="pi pi-box" aria-hidden="true"></i>
            <h2 id="no-stream-definitions-title">No stream definitions</h2>
            <p>{{ search() || statusFilter() !== 'ALL' ? 'No stream matches the current filters.' : 'Start blank or duplicate a published stream when one becomes available.' }}</p>
            @if (!search() && statusFilter() === 'ALL') {
              <button type="button" class="button" (click)="openStartDialog()">Start blank</button>
            }
          </section>
        }
      }

      <dialog #startDialog aria-labelledby="start-stream-title" (close)="resetStartForm()">
        <form class="dialog-content" [formGroup]="startForm" (ngSubmit)="createStream()">
          <div class="dialog-header">
            <div><h2 id="start-stream-title">Start a blank stream</h2><p>Begin with guided defaults, then add files, templates, checks, and AI settings.</p></div>
            <button type="button" class="icon-button" aria-label="Close start stream dialog" (click)="closeStartDialog()"><i class="pi pi-times" aria-hidden="true"></i></button>
          </div>
          @if (actionError(); as problem) {
            <section class="dialog-error" role="alert" tabindex="-1"><div><strong>{{ problem.message }}</strong>@if (problem.recovery) { <p>{{ problem.recovery }}</p> }@if (problem.violations.length) { <ul>@for (violation of problem.violations; track violation.field) { <li>{{ violation.message }}</li> }</ul> }</div><button type="button" class="icon-button" aria-label="Dismiss error" (click)="actionError.set(null)"><i class="pi pi-times" aria-hidden="true"></i></button></section>
          }
          <div class="field">
            <label for="stream-name">Stream name</label>
            <input id="stream-name" formControlName="name" autocomplete="off" placeholder="Example: Facilities maintenance response" (input)="suggestStartKey()" />
            @if (startForm.controls.name.touched && startForm.controls.name.invalid) { <p class="field-error">Enter a stream name.</p> }
          </div>
          <div class="field">
            <label for="stream-description">Description</label>
            <textarea id="stream-description" formControlName="description" placeholder="Describe when teams should use this stream…"></textarea>
          </div>
          <details>
            <summary>Advanced identity</summary>
            <div class="details-content field">
              <label for="stream-key">URL key</label>
              <input id="stream-key" formControlName="streamKey" autocomplete="off" spellcheck="false" />
              <p class="field-hint">Lowercase letters, numbers, hyphens, and underscores.</p>
              @if (startForm.controls.streamKey.touched && startForm.controls.streamKey.invalid) { <p class="field-error">Use a unique lowercase URL key.</p> }
            </div>
          </details>
          <div class="dialog-actions">
            <button type="button" class="button secondary" (click)="closeStartDialog()">Cancel</button>
            <button type="submit" class="button" [disabled]="runningAction() !== null">
              @if (runningAction() === 'create') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Creating… }
              @else { <i class="pi pi-arrow-right" aria-hidden="true"></i> Open guided studio }
            </button>
          </div>
        </form>
      </dialog>

      <dialog #duplicateDialog aria-labelledby="duplicate-stream-title" (close)="resetDuplicateForm()">
        <form class="dialog-content" [formGroup]="duplicateForm" (ngSubmit)="duplicateStream()">
          <div class="dialog-header">
            <div>
              <h2 id="duplicate-stream-title">Duplicate stream</h2>
              <p>@if (selectedVersion(); as selected) { Reuse {{ selected.name }} version {{ selected.versionNumber }} as an independent draft. }</p>
            </div>
            <button type="button" class="icon-button" aria-label="Close duplicate stream dialog" (click)="closeDuplicateDialog()"><i class="pi pi-times" aria-hidden="true"></i></button>
          </div>
          @if (actionError(); as problem) {
            <section class="dialog-error" role="alert" tabindex="-1"><div><strong>{{ problem.message }}</strong>@if (problem.recovery) { <p>{{ problem.recovery }}</p> }@if (problem.violations.length) { <ul>@for (violation of problem.violations; track violation.field) { <li>{{ violation.message }}</li> }</ul> }</div><button type="button" class="icon-button" aria-label="Dismiss error" (click)="actionError.set(null)"><i class="pi pi-times" aria-hidden="true"></i></button></section>
          }
          <p class="notice">Files, checks, templates, mappings, and AI settings are copied. The published source remains unchanged.</p>
          <div class="field">
            <label for="duplicate-name">New stream name</label>
            <input id="duplicate-name" formControlName="name" autocomplete="off" (input)="suggestDuplicateKey()" />
            @if (duplicateForm.controls.name.touched && duplicateForm.controls.name.invalid) { <p class="field-error">Enter a name for the new stream.</p> }
          </div>
          <div class="field">
            <label for="duplicate-description">Description</label>
            <textarea id="duplicate-description" formControlName="description"></textarea>
          </div>
          <details>
            <summary>Advanced identity</summary>
            <div class="details-content field">
              <label for="duplicate-key">New URL key</label>
              <input id="duplicate-key" formControlName="streamKey" autocomplete="off" spellcheck="false" />
              @if (duplicateForm.controls.streamKey.touched && duplicateForm.controls.streamKey.invalid) { <p class="field-error">Use a unique lowercase URL key.</p> }
            </div>
          </details>
          <div class="dialog-actions">
            <button type="button" class="button secondary" (click)="closeDuplicateDialog()">Cancel</button>
            <button type="submit" class="button" [disabled]="runningAction() !== null">
              @if (runningAction() === 'duplicate') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Duplicating… }
              @else { <i class="pi pi-copy" aria-hidden="true"></i> Duplicate & configure }
            </button>
          </div>
        </form>
      </dialog>

      <dialog #retireDialog aria-labelledby="retire-stream-title" (close)="resetRetireDialog()">
        <form class="dialog-content" [formGroup]="retireForm" (ngSubmit)="retireStream()">
          <div class="dialog-header">
            <div>
              <h2 id="retire-stream-title">Retire stream version</h2>
              <p>@if (selectedVersion(); as selected) { {{ selected.name }} · version {{ selected.versionNumber }} }</p>
            </div>
            <button type="button" class="icon-button" aria-label="Close retire stream dialog" (click)="closeRetireDialog()"><i class="pi pi-times" aria-hidden="true"></i></button>
          </div>
          @if (actionError(); as problem) {
            <section class="dialog-error" role="alert" tabindex="-1"><div><strong>{{ problem.message }}</strong>@if (problem.recovery) { <p>{{ problem.recovery }}</p> }@if (problem.violations.length) { <ul>@for (violation of problem.violations; track violation.field) { <li>{{ violation.message }}</li> }</ul> }</div><button type="button" class="icon-button" aria-label="Dismiss error" (click)="actionError.set(null)"><i class="pi pi-times" aria-hidden="true"></i></button></section>
          }
          <p class="notice warning">Existing offers remain pinned to this version. New offers will no longer be able to select it.</p>
          <div class="field">
            <label for="retire-reason">Retirement reason</label>
            <textarea id="retire-reason" formControlName="reason" placeholder="Explain why this version should no longer be selected…"></textarea>
            @if (retireForm.controls.reason.touched && retireForm.controls.reason.invalid) { <p class="field-error">Enter a retirement reason.</p> }
          </div>
          <div class="dialog-actions">
            <button type="button" class="button secondary" (click)="closeRetireDialog()">Cancel</button>
            <button type="submit" class="button danger" [disabled]="runningAction() !== null">
              @if (runningAction() === 'retire') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Retiring… }
              @else { <i class="pi pi-ban" aria-hidden="true"></i> Retire version }
            </button>
          </div>
        </form>
      </dialog>
    </div>
  `,
  styles: `
    .registry-toolbar { display: flex; align-items: end; gap: 1rem; margin-bottom: 1.25rem; padding: 1rem 0; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
    .search-field { flex: 1; max-width: 32rem; }
    .status-field { min-width: 12rem; }
    .input-with-icon { position: relative; }
    .input-with-icon i { position: absolute; top: 50%; left: 0.75rem; transform: translateY(-50%); color: var(--text-muted); }
    .input-with-icon input { padding-left: 2.35rem; }
    .stream-registry { display: grid; gap: 1.25rem; }
    .stream-group { overflow: hidden; border: 1px solid var(--border); border-radius: 7px; background: var(--surface); }
    .stream-group-header { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; padding: 1.15rem; }
    .stream-identity { display: flex; min-width: 0; align-items: flex-start; gap: 0.85rem; }
    .stream-icon { display: grid; flex: 0 0 auto; place-items: center; width: 2.4rem; aspect-ratio: 1; border-radius: 5px; background: var(--accent-soft); color: var(--accent-text); }
    .stream-identity p { max-width: 48rem; margin: 0.25rem 0; color: var(--text-muted); }
    .stream-group .table-wrap { border-width: 1px 0 0; border-radius: 0; }
    .row-actions { display: flex; justify-content: flex-end; gap: 0.45rem; }
    td small { display: block; margin-top: 0.25rem; color: var(--text-muted); }
    .danger-icon { color: var(--danger-text); }
    dialog { width: min(100% - 2rem, 38rem); max-height: min(52rem, calc(100vh - 2rem)); padding: 0; overflow: auto; border: 1px solid var(--border-strong); border-radius: 7px; background: var(--surface); color: var(--text); box-shadow: 0 24px 64px rgb(0 0 0 / 24%); overscroll-behavior: contain; }
    dialog::backdrop { background: rgb(10 18 15 / 48%); }
    .dialog-content { display: grid; gap: 1rem; padding: 1.25rem; }
    .dialog-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
    .dialog-header p { margin: 0.35rem 0 0; color: var(--text-muted); }
    .dialog-error { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; padding: 0.8rem; border: 1px solid var(--danger-border); border-radius: 6px; background: var(--danger-soft); color: var(--danger-text); }
    .dialog-error p { margin: 0.3rem 0 0; }
    .dialog-error ul { margin: 0.4rem 0 0; padding-left: 1.1rem; }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 0.65rem; padding-top: 0.4rem; }
    .field-hint { margin: 0.35rem 0 0; color: var(--text-muted); font-size: 0.78rem; }
    @media (max-width: 760px) {
      .registry-toolbar, .stream-group-header { display: grid; }
      .search-field, .status-field { max-width: none; }
      dialog { width: calc(100% - 1rem); max-height: calc(100vh - 1rem); }
    }
  `,
})
export class AdminStreamsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly startDialog = viewChild.required<ElementRef<HTMLDialogElement>>('startDialog');
  private readonly duplicateDialog = viewChild.required<ElementRef<HTMLDialogElement>>('duplicateDialog');
  private readonly retireDialog = viewChild.required<ElementRef<HTMLDialogElement>>('retireDialog');
  readonly streams = new AsyncResource<StreamVersion[]>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly runningAction = signal<'create' | 'duplicate' | 'successor' | 'retire' | null>(null);
  readonly selectedVersion = signal<StreamVersion | null>(null);
  readonly search = signal('');
  readonly statusFilter = signal<StreamStatus | 'ALL'>('ALL');
  readonly startForm = new FormGroup({
    streamKey: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[a-z0-9][a-z0-9_-]{1,99}$/)] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    description: new FormControl('', { nonNullable: true, validators: Validators.maxLength(2000) }),
  });
  readonly duplicateForm = new FormGroup({
    streamKey: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[a-z0-9][a-z0-9_-]{1,99}$/)] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    description: new FormControl('', { nonNullable: true, validators: Validators.maxLength(2000) }),
  });
  readonly retireForm = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(2000)] }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<StreamVersion[] | null> {
    return this.streams.load(() => this.api.request(this.api.client.GET('/api/v1/admin/streams')));
  }

  groups(items: StreamVersion[]): StreamGroup[] {
    const query = this.search().trim().toLowerCase();
    const grouped = new Map<string, StreamVersion[]>();
    items.forEach((version) => {
      if (this.statusFilter() !== 'ALL' && version.status !== this.statusFilter()) return;
      if (query && !`${version.name} ${version.streamKey} ${version.description ?? ''}`.toLowerCase().includes(query)) return;
      grouped.set(version.streamKey, [...(grouped.get(version.streamKey) ?? []), version]);
    });
    return [...grouped.entries()].map(([streamKey, versions]) => {
      const ordered = [...versions].sort((a, b) => b.versionNumber - a.versionNumber);
      return {
        streamKey,
        name: ordered[0].name,
        description: ordered[0].description ?? null,
        versions: ordered,
      };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }

  latestPublished(versions: StreamVersion[]): StreamVersion | null {
    return versions.find((version) => version.status === 'PUBLISHED') ?? null;
  }

  configurationSummary(version: StreamVersion): string {
    const files = version.inputs.length;
    const templates = version.templates?.length ?? 0;
    const checks = version.gates.length;
    return `${files} ${files === 1 ? 'file requirement' : 'file requirements'} · ${templates} ${templates === 1 ? 'template' : 'templates'} · ${checks} ${checks === 1 ? 'check' : 'checks'}`;
  }

  setStatusFilter(value: string): void {
    if (['ALL', 'DRAFT', 'PUBLISHED', 'RETIRED'].includes(value)) this.statusFilter.set(value as StreamStatus | 'ALL');
  }

  openStartDialog(): void {
    this.actionError.set(null);
    this.startDialog().nativeElement.showModal();
  }
  closeStartDialog(): void { this.startDialog().nativeElement.close(); }
  resetStartForm(): void { this.actionError.set(null); this.startForm.reset({ streamKey: '', name: '', description: '' }); }

  openDuplicateDialog(version: StreamVersion): void {
    this.actionError.set(null);
    this.selectedVersion.set(version);
    this.duplicateForm.reset({
      streamKey: `${version.streamKey}_copy`,
      name: `${version.name} copy`,
      description: version.description ?? '',
    });
    this.duplicateDialog().nativeElement.showModal();
  }
  closeDuplicateDialog(): void { this.duplicateDialog().nativeElement.close(); }
  resetDuplicateForm(): void { this.actionError.set(null); this.selectedVersion.set(null); this.duplicateForm.reset({ streamKey: '', name: '', description: '' }); }

  openRetireDialog(version: StreamVersion): void {
    this.actionError.set(null);
    this.selectedVersion.set(version);
    this.retireForm.reset({ reason: '' });
    this.retireDialog().nativeElement.showModal();
  }
  closeRetireDialog(): void { this.retireDialog().nativeElement.close(); }
  resetRetireDialog(): void { this.actionError.set(null); this.selectedVersion.set(null); this.retireForm.reset({ reason: '' }); }

  suggestStartKey(): void {
    if (!this.startForm.controls.streamKey.dirty) this.startForm.controls.streamKey.setValue(this.slug(this.startForm.controls.name.value));
  }
  suggestDuplicateKey(): void {
    if (!this.duplicateForm.controls.streamKey.dirty) this.duplicateForm.controls.streamKey.setValue(this.slug(this.duplicateForm.controls.name.value));
  }

  async createStream(): Promise<void> {
    this.startForm.markAllAsTouched();
    if (this.startForm.invalid || this.runningAction()) return;
    this.runningAction.set('create');
    this.actionError.set(null);
    try {
      const value = this.startForm.getRawValue();
      const version = await this.api.request(this.api.client.POST('/api/v1/admin/streams', {
        params: { header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { streamKey: value.streamKey, name: value.name, description: value.description || undefined },
      }));
      this.closeStartDialog();
      await this.router.navigate(['/admin/streams', version.streamKey, 'versions', version.id], { queryParams: { step: 'overview' } });
    } catch (error) {
      this.showDialogError(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async duplicateStream(): Promise<void> {
    this.duplicateForm.markAllAsTouched();
    const source = this.selectedVersion();
    if (!source || this.duplicateForm.invalid || this.runningAction()) return;
    this.runningAction.set('duplicate');
    this.actionError.set(null);
    try {
      const value = this.duplicateForm.getRawValue();
      const version = await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{sourceVersionId}/duplicates', {
        params: { path: { sourceVersionId: source.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { streamKey: value.streamKey, name: value.name, description: value.description || null },
      }));
      this.closeDuplicateDialog();
      await this.router.navigate(['/admin/streams', version.streamKey, 'versions', version.id], { queryParams: { step: 'overview' } });
    } catch (error) {
      this.showDialogError(error as ApiFailure);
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
      await this.router.navigate(['/admin/streams', draft.streamKey, 'versions', draft.id], { queryParams: { step: 'overview' } });
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  async retireStream(): Promise<void> {
    this.retireForm.markAllAsTouched();
    const version = this.selectedVersion();
    if (!version || this.retireForm.invalid || this.runningAction()) return;
    this.runningAction.set('retire');
    this.actionError.set(null);
    try {
      await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/retire', {
        params: { path: { streamVersionId: version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { reason: this.retireForm.controls.reason.value },
      }));
      this.closeRetireDialog();
      await this.load();
    } catch (error) {
      this.showDialogError(error as ApiFailure);
    } finally {
      this.runningAction.set(null);
    }
  }

  private slug(value: string): string {
    return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100);
  }

  private showDialogError(error: ApiFailure): void {
    this.actionError.set(error);
    queueMicrotask(() => document.querySelector<HTMLElement>('dialog[open] .dialog-error')?.focus());
  }
}
