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

type Offer = components['schemas']['Offer'];
type SourceVersion = components['schemas']['SourceVersion'];
type StreamVersion = components['schemas']['StreamVersion'];

interface SourcePageData {
  offer: Offer;
  stream: StreamVersion;
  sources: SourceVersion[];
}

@Component({
  standalone: true,
  imports: [RouterLink, OfferNavigationComponent, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Source intake</h1>
          @if (resource.data(); as data) {
            <p>{{ data.offer.reference }} · {{ data.offer.title }}</p>
          }
        </div>
        <div class="page-actions">
          <a class="button secondary" [routerLink]="['/offers', offerId, 'workspace']">Open workspace</a>
          <a class="button secondary" [routerLink]="['/offers', offerId, 'trace']">View trace</a>
        </div>
      </header>

      <app-offer-navigation [offerId]="offerId" />

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading source requirements"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="section">
          <div class="section-header">
            <div>
              <h2>Required inputs</h2>
              <p>{{ data.stream.name }} · version {{ data.stream.versionNumber }}</p>
            </div>
            <app-status-badge [value]="data.offer.state" />
          </div>

          @if (data.stream.inputs.length) {
            <div class="table-wrap">
              <table aria-label="Source input requirements">
                <thead>
                  <tr>
                    <th scope="col">Input</th>
                    <th scope="col">Current version</th>
                    <th scope="col">Integrity</th>
                    <th scope="col">Upload or replace</th>
                  </tr>
                </thead>
                <tbody>
                  @for (input of data.stream.inputs; track input.key) {
                    @let source = latestSource(data.sources, input.key);
                    <tr>
                      <td>
                        <strong>{{ input.name }}</strong>
                        <div class="technical">{{ input.key }}</div>
                        <p class="muted">{{ input.required ? 'Required' : 'Optional' }} · {{ input.acceptedMediaTypes.join(', ') }}</p>
                      </td>
                      <td>
                        @if (source) {
                          <strong>{{ source.logicalName || source.fileName }}</strong>
                          <div>Version {{ source.versionNumber }} · {{ source.fileName }}</div>
                          <app-status-badge [value]="source.status" />
                          @if (source.failureMessage) { <p class="field-error">{{ source.failureMessage }}</p> }
                        } @else {
                          <span class="muted">Not supplied</span>
                        }
                      </td>
                      <td class="technical truncate" [title]="source?.sha256 || ''">
                        {{ source?.sha256 || 'Not available' }}
                      </td>
                      <td>
                        @if (auth.hasRole('AUTHOR')) {
                          <div class="stack">
                            <label [for]="'source-' + input.key">{{ source ? 'Replacement file' : 'Source file' }}</label>
                            <input
                              [id]="'source-' + input.key"
                              type="file"
                              [accept]="input.acceptedMediaTypes.join(',')"
                              (change)="chooseFile(input.key, $event)"
                            />
                            <button
                              type="button"
                              class="button secondary"
                              [disabled]="!selectedFiles()[input.key] || uploadingKey() === input.key"
                              (click)="upload(input.key, source)"
                            >
                              @if (uploadingKey() === input.key) {
                                <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Uploading
                              } @else {
                                <i class="pi pi-upload" aria-hidden="true"></i> {{ source ? 'Replace source' : 'Upload source' }}
                              }
                            </button>
                          </div>
                        } @else {
                          <span class="muted">Read only</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <section class="empty-state">
              <h2>No input definitions</h2>
              <p>This stream version does not define source inputs.</p>
            </section>
          }
        </section>

        @if (!data.sources.length) {
          <section class="empty-state" aria-labelledby="no-sources-title">
            <i class="pi pi-file" aria-hidden="true"></i>
            <h2 id="no-sources-title">No source versions uploaded</h2>
            <p>Supply every required input before generation.</p>
          </section>
        }
      }
    </div>
  `,
})
export class SourcesPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fileInputs = new Map<string, HTMLInputElement>();
  readonly auth = inject(AuthStore);
  readonly offerId = this.route.snapshot.paramMap.get('offerId') ?? '';
  readonly resource = new AsyncResource<SourcePageData>();
  readonly selectedFiles = signal<Record<string, File | undefined>>({});
  readonly uploadingKey = signal<string | null>(null);
  readonly actionError = signal<ApiFailure | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  load(): Promise<SourcePageData | null> {
    return this.resource.load(async () => {
      const offer = await this.api.request(
        this.api.client.GET('/api/v1/offers/{offerId}', { params: { path: { offerId: this.offerId } } }),
      );
      const [stream, sources] = await Promise.all([
        this.api.request(
          this.api.client.GET('/api/v1/streams/{streamKey}/versions/{versionNumber}', {
            params: { path: { streamKey: offer.streamKey, versionNumber: offer.streamVersionNumber } },
          }),
        ),
        this.api.request(
          this.api.client.GET('/api/v1/offers/{offerId}/source-versions', {
            params: { path: { offerId: this.offerId } },
          }),
        ),
      ]);
      return { offer, stream, sources };
    });
  }

  chooseFile(inputKey: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fileInputs.set(inputKey, input);
    const file = input.files?.item(0) ?? undefined;
    this.selectedFiles.update((files) => ({ ...files, [inputKey]: file }));
  }

  latestSource(sources: SourceVersion[], inputKey: string): SourceVersion | null {
    return sources
      .filter((source) => source.inputDefinitionKey === inputKey)
      .sort((a, b) => b.versionNumber - a.versionNumber)[0] ?? null;
  }

  async upload(inputKey: string, current: SourceVersion | null): Promise<void> {
    const file = this.selectedFiles()[inputKey];
    if (!file || this.uploadingKey()) return;
    this.uploadingKey.set(inputKey);
    this.actionError.set(null);
    try {
      const accepted = await this.api.uploadSource(
        this.offerId,
        inputKey,
        file.name,
        file,
        current?.sourceResourceId,
      );
      this.updateSource(accepted);
      await this.api.pollUntil(
        () => this.api.request(this.api.client.GET('/api/v1/source-versions/{sourceVersionId}', {
          params: { path: { sourceVersionId: accepted.id } },
        })),
        (source) => ['SUCCEEDED', 'FAILED'].includes(source.status),
        (source) => this.updateSource(source),
      );
      this.clearUploadedFile(inputKey, file);
      await this.load();
    } catch (error) {
      this.actionError.set(error as ApiFailure);
    } finally {
      this.uploadingKey.set(null);
    }
  }

  private updateSource(source: SourceVersion): void {
    this.resource.data.update((data) => data ? {
      ...data,
      sources: [...data.sources.filter((item) => item.id !== source.id), source],
    } : data);
  }

  private clearUploadedFile(inputKey: string, uploadedFile: File): void {
    if (this.selectedFiles()[inputKey] !== uploadedFile) return;
    this.selectedFiles.update((files) => ({ ...files, [inputKey]: undefined }));
    const input = this.fileInputs.get(inputKey);
    if (input) input.value = '';
  }
}
