import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ApiService, Stream } from '../../services/api.service';
import { TableRowSelectEvent } from 'primeng/table';
import { ErrorService } from '../../shared/error-handling/error.service';

@Component({
  selector: 'app-stream-list',
  standalone: true,
  imports: [CommonModule, TableModule, TagModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stream-list">
      <h2>Offer Streams</h2>

      <!-- Desktop table -->
      <div class="desktop-table">
        <p-table
          [value]="streams"
          [loading]="loading"
          [paginator]="true"
          [rows]="20"
          [rowsPerPageOptions]="[10, 20, 50]"
          selectionMode="single"
          (onRowSelect)="onRowSelect($event)"
          styleClass="p-datatable-striped"
        >
          <ng-template pTemplate="header">
            <tr>
              <th pSortableColumn="name">Name <p-sortIcon field="name" /></th>
              <th pSortableColumn="domainKey">Domain <p-sortIcon field="domainKey" /></th>
              <th pSortableColumn="version">Version <p-sortIcon field="version" /></th>
              <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-stream>
            <tr [pSelectableRow]="stream" class="cursor-pointer">
              <td>{{ stream.name }}</td>
              <td>{{ stream.domainKey }}</td>
              <td>{{ stream.version }}</td>
              <td>
                <p-tag [value]="stream.status" [severity]="getStatusSeverity(stream.status)" />
              </td>
            </tr>
          </ng-template>
          <ng-template pTemplate="emptymessage">
            <tr>
              <td colspan="4" class="text-center p-4">
                <ng-container *ngIf="!loading">
                  <p>No streams configured.</p>
                  <p class="text-sm text-muted">Contact an administrator to create a new offer stream.</p>
                </ng-container>
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>

      <!-- Mobile card list -->
      <div class="mobile-cards">
        <ng-container *ngIf="!loading">
          <div
            *ngFor="let stream of streams; trackBy: trackByKey"
            class="stream-card"
            (click)="navigateTo(stream.key)"
          >
            <div class="stream-card__header">
              <span class="stream-card__name">{{ stream.name }}</span>
              <p-tag [value]="stream.status" [severity]="getStatusSeverity(stream.status)" />
            </div>
            <div class="stream-card__meta">
              <span class="stream-card__domain">{{ stream.domainKey }}</span>
              <span class="stream-card__version">v{{ stream.version }}</span>
            </div>
          </div>
          <div *ngIf="streams.length === 0" class="empty-mobile">
            No streams found.
          </div>
        </ng-container>
        <div *ngIf="loading" class="empty-mobile">Loading...</div>
      </div>
    </div>
  `,
  styles: [`
    .stream-list { max-width: 1200px; margin: 0 auto; }
    .stream-list h2 { margin: 0 0 1rem; font-weight: 600; font-size: 1.5rem; }
    .cursor-pointer { cursor: pointer; }

    .desktop-table { display: block; }
    .mobile-cards { display: none; }

    @media (max-width: 768px) {
      .desktop-table { display: none; }
      .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; }
    }

    .stream-card {
      background: #eff1f5;
      border: 1px solid #ccd0da;
      border-radius: 8px;
      padding: 0.875rem 1rem;
      cursor: pointer;
      transition: border-color 0.15s;
      min-height: 60px;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .stream-card:hover {
      border-color: #1e66f5;
    }
    .stream-card__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .stream-card__name {
      font-weight: 600;
      font-size: 0.9375rem;
      color: #4c4f69;
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .stream-card__meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.75rem;
      color: #9ca0b0;
    }
    .stream-card__domain {
      background: rgba(137, 180, 250, 0.1);
      color: #1e66f5;
      padding: 0.125rem 0.5rem;
      border-radius: 4px;
      font-weight: 500;
    }
    .stream-card__version {
      font-family: var(--font-family, monospace);
    }
    .empty-mobile {
      text-align: center;
      padding: 2rem;
      color: #9ca0b0;
    }
  `],
})
export class StreamListComponent implements OnInit, OnDestroy {
  streams: Stream[] = [];
  loading = true;
  protected trackByKey = (_i: number, stream: Stream) => stream.key;
  private subs: Subscription[] = [];

  constructor(
    private api: ApiService,
    private router: Router,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.loadStreams();
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  private loadStreams(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.api.getStreams().subscribe({
        next: (data) => {
          this.streams = data;
          this.loading = false;
          this.errorService.setLoading(false);
        },
        error: (err) => {
          this.loading = false;
          this.errorService.setLoading(false);
          this.errorService.showError(err.message || 'Failed to load streams', err.status);
        },
      }),
    );
  }

  onRowSelect(event: TableRowSelectEvent<Stream>): void {
    const data = event.data;
    if (data && !Array.isArray(data)) {
      this.router.navigate(['/stream', data.key]);
    }
  }

  navigateTo(key: string): void {
    this.router.navigate(['/stream', key]);
  }

  getStatusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'active': return 'success';
      case 'inactive': return 'warn';
      case 'draft': return 'info';
      case 'archived': return 'secondary';
      default: return 'info';
    }
  }
}
