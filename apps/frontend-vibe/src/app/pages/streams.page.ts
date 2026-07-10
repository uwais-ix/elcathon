import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { AuthStore } from '../core/auth.store';
import { PageFeedbackComponent } from '../shared/page-feedback.component';

type StreamSummary = components['schemas']['StreamSummary'];

@Component({
  standalone: true,
  imports: [RouterLink, PageFeedbackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Offer streams</h1>
          <p>Published stream versions available for new offers.</p>
        </div>
        <div class="page-actions">
          <a class="button secondary" routerLink="/offers">
            <i class="pi pi-folder-open" aria-hidden="true"></i>
            View offers
          </a>
          @if (auth.hasRole('AUTHOR')) {
            <a class="button" routerLink="/offers/new">
              <i class="pi pi-plus" aria-hidden="true"></i>
              Create offer
            </a>
          }
        </div>
      </header>

      <app-page-feedback
        [loading]="streams.loading()"
        loadingLabel="Loading published streams"
        [error]="streams.error()"
        (retry)="load()"
      />

      @if (!streams.loading() && !streams.error()) {
        @if (streams.data(); as items) {
          @if (items.length) {
            <div class="table-wrap">
              <table aria-label="Published offer streams">
                <thead>
                  <tr>
                    <th scope="col">Stream</th>
                    <th scope="col">Version</th>
                    <th scope="col">Definition integrity</th>
                    <th scope="col"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (stream of items; track stream.versionId) {
                    <tr>
                      <td>
                        <strong>{{ stream.name }}</strong>
                        <div class="technical">{{ stream.streamKey }}</div>
                        @if (stream.description) { <p class="muted">{{ stream.description }}</p> }
                      </td>
                      <td>Version {{ stream.versionNumber }}</td>
                      <td class="technical truncate" [title]="stream.definitionHash">
                        {{ stream.definitionHash }}
                      </td>
                      <td>
                        @if (auth.hasRole('AUTHOR')) {
                          <a
                            class="button secondary"
                            [routerLink]="['/offers/new']"
                            [queryParams]="{ streamVersionId: stream.versionId }"
                            [attr.aria-label]="'Create offer from ' + stream.name + ' version ' + stream.versionNumber"
                          >
                            Create offer
                          </a>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <section class="empty-state" aria-labelledby="no-streams-title">
              <i class="pi pi-inbox" aria-hidden="true"></i>
              <h2 id="no-streams-title">No published streams</h2>
              <p>An Admin must publish a complete stream version before an offer can be created.</p>
              @if (auth.hasRole('ADMIN')) {
                <a class="button" routerLink="/admin/streams">Manage streams</a>
              }
            </section>
          }
        }
      }
    </div>
  `,
})
export class StreamsPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthStore);
  readonly streams = new AsyncResource<StreamSummary[]>();

  ngOnInit(): void {
    void this.load();
  }

  load(): Promise<StreamSummary[] | null> {
    return this.streams.load(() => this.api.request(this.api.client.GET('/api/v1/streams')));
  }
}
