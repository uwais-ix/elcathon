import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-stream-list',
  standalone: true,
  imports: [RouterLink, AsyncPipe, DatePipe],
  template: `
    <div class="stream-list-page">
      <div class="page-heading">
        <div>
          <h1>Streams</h1>
          <p>Active data streams in the system</p>
        </div>
      </div>

      <div class="stream-grid">
        @for (s of streams$ | async; track s.id) {
          <a [routerLink]="'/stream/' + s.key" class="stream-card card">
            <div class="card-top">
              <span class="badge" [class.badge-green]="s.status === 'ACTIVE'" [class.badge-yellow]="s.status !== 'ACTIVE'">
                {{ s.status }}
              </span>
              <span class="card-domain badge badge-blue">{{ s.domain }}</span>
            </div>
            <h3 class="card-title">{{ s.name }}</h3>
            <p class="card-desc">{{ s.description }}</p>
            <div class="card-footer">
              <span class="mono text-muted">v{{ s.version }}</span>
              <span class="text-muted">{{ s.updatedAt | date:'mediumDate' }}</span>
            </div>
          </a>
        }
      </div>

      @if ((streams$ | async)?.length === 0) {
        <div class="empty-state">
          <p>No streams found.</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .stream-list-page {
      max-width: 1200px;
    }
    .page-heading {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 1.5rem;
    }
    .page-heading p {
      margin-top: 0.25rem;
      font-size: 0.875rem;
    }
    .stream-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1rem;
    }
    .stream-card {
      display: flex;
      flex-direction: column;
      text-decoration: none;
      color: inherit;
      cursor: pointer;
      transition: transform var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast);
    }
    .stream-card:hover {
      transform: translateY(-2px);
      border-color: var(--color-blue);
      box-shadow: 0 4px 20px rgba(137, 180, 250, 0.12);
    }
    .card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .card-title {
      margin-bottom: 0.375rem;
    }
    .card-desc {
      font-size: 0.8125rem;
      line-height: 1.5;
      flex: 1;
      margin-bottom: 0.75rem;
    }
    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-surface-2);
    }
    .empty-state {
      text-align: center;
      padding: 3rem;
      color: var(--color-overlay-0);
    }
  `],
})
export class StreamListComponent {
  private api = inject(ApiService);
  streams$ = this.api.getStreams();
}
