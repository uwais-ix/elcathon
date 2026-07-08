import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AsyncPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { switchMap, map } from 'rxjs/operators';

@Component({
  selector: 'app-stream-detail',
  standalone: true,
  imports: [AsyncPipe, DatePipe, FormsModule, RouterLink],
  template: `
    @if (vm$ | async; as vm) {
      <div class="detail-page">
        <a routerLink="/" class="back-link">&larr; Streams</a>

        <div class="page-heading">
          <div>
            <h1>{{ vm.stream.name }}</h1>
            <p>{{ vm.stream.description }}</p>
          </div>
          <button class="btn btn-primary btn-lg" (click)="showNewRun = !showNewRun">
            + New Run
          </button>
        </div>

        <div class="metric-row">
          <div class="metric-card card">
            <span class="metric-label">Domain</span>
            <span class="metric-value badge badge-blue">{{ vm.stream.domain }}</span>
          </div>
          <div class="metric-card card">
            <span class="metric-label">Version</span>
            <span class="metric-value mono">{{ vm.stream.version }}</span>
          </div>
          <div class="metric-card card">
            <span class="metric-label">Status</span>
            <span class="metric-value">
              <span class="badge" [class.badge-green]="vm.stream.status === 'ACTIVE'" [class.badge-yellow]="vm.stream.status !== 'ACTIVE'">{{ vm.stream.status }}</span>
            </span>
          </div>
          <div class="metric-card card">
            <span class="metric-label">Created</span>
            <span class="metric-value">{{ vm.stream.createdAt | date:'mediumDate' }}</span>
          </div>
        </div>

        @if (showNewRun) {
          <div class="card new-run-card">
            <h3>Start New Run</h3>
            <div class="new-run-form">
              <input [(ngModel)]="newRunName" placeholder="Run name (optional)" class="input" />
              <button class="btn btn-primary" (click)="startRun(vm.stream.key)" [disabled]="creating">
                {{ creating ? 'Starting...' : 'Launch Run' }}
              </button>
            </div>
          </div>
        }

        <div class="card" style="margin-top:1.5rem">
          <div class="card-header">
            <h3>Version History</h3>
          </div>
          @if (vm.stream.version) {
            <div class="text-muted" style="padding:0.5rem 0">
              Current version: <span class="mono">{{ vm.stream.version }}</span>
            </div>
          }
          @if (versionHistory.length > 0) {
            <table>
              <thead>
                <tr><th>Version</th><th>Date</th></tr>
              </thead>
              <tbody>
                @for (v of versionHistory; track v.version) {
                  <tr>
                    <td class="mono">{{ v.version }}</td>
                    <td>{{ v.date | date:'medium' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
          @if (versionHistory.length === 0) {
            <div class="text-muted" style="padding:1rem 0; text-align:center">
              No version history yet.
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .detail-page {
      max-width: 1000px;
    }
    .back-link {
      display: inline-block;
      margin-bottom: 1rem;
      font-size: 0.875rem;
      color: var(--color-overlay-0);
    }
    .back-link:hover {
      color: var(--color-text);
    }
    .page-heading {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 1.5rem;
    }
    .page-heading p {
      margin-top: 0.25rem;
    }
    .metric-row {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }
    .metric-card {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }
    .metric-label {
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--color-overlay-0);
    }
    .metric-value {
      font-size: 1rem;
      font-weight: 600;
    }
    .new-run-card {
      margin-top: 0;
      border-color: var(--color-blue);
    }
    .new-run-form {
      display: flex;
      gap: 0.75rem;
      margin-top: 0.75rem;
    }
    .input {
      flex: 1;
      padding: 0.5rem 0.75rem;
      background: var(--color-surface-0);
      border: 1px solid var(--color-surface-3);
      border-radius: var(--radius-sm);
      color: var(--color-text);
      font-family: var(--font-sans);
      font-size: 0.875rem;
      outline: none;
      transition: border-color var(--transition-fast);
    }
    .input:focus {
      border-color: var(--color-blue);
    }
  `],
})
export class StreamDetailComponent {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  showNewRun = false;
  newRunName = '';
  creating = false;
  versionHistory: { version: string; date: Date }[] = [];

  vm$ = this.route.paramMap.pipe(
    switchMap((params) => {
      const key = params.get('key')!;
      return this.api.getStream(key);
    }),
    map((stream) => ({ stream }))
  );

  startRun(streamKey: string) {
    this.creating = true;
    this.api.createRun(streamKey, this.newRunName || `Run ${Date.now()}`).subscribe({
      next: () => {
        this.creating = false;
        this.showNewRun = false;
        this.newRunName = '';
      },
      error: () => (this.creating = false),
    });
  }
}
