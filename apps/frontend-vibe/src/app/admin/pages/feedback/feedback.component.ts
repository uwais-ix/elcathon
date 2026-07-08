import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { RatingModule } from 'primeng/rating';
import { AdminService } from '../../services/admin.service';
import { FeedbackDto, FeedbackStatsDto } from '../../models';

@Component({
  selector: 'app-admin-feedback',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TagModule,
    ButtonModule,
    InputTextModule,
    CardModule,
    RatingModule,
  ],
  template: `
    <div class="page-header">
      <h2>Feedback</h2>
    </div>

    <ng-container *ngIf="stats">
      <div class="stats-row">
        <p-card>
          <div class="stat-card">
            <span class="stat-value">{{ stats.totalFeedback }}</span>
            <span class="stat-label">Total Feedback</span>
          </div>
        </p-card>
        <p-card>
          <div class="stat-card">
            <span class="stat-value">{{ stats.averageRating | number: '1.1-1' }}</span>
            <span class="stat-label">Avg Rating</span>
          </div>
        </p-card>
        <p-card *ngFor="let entry of statsByType">
          <div class="stat-card">
            <span class="stat-value">{{ entry.value }}</span>
            <span class="stat-label">{{ entry.key }}</span>
          </div>
        </p-card>
      </div>
    </ng-container>

    <div class="filter-bar">
      <div class="filter-group">
        <label>Run ID</label>
        <input pInputText [(ngModel)]="runIdFilter" placeholder="Run ID" class="filter-input" (input)="applyFilters()" />
      </div>
      <div class="filter-group">
        <label>Artifact ID</label>
        <input pInputText [(ngModel)]="artifactIdFilter" placeholder="Artifact ID" class="filter-input" (input)="applyFilters()" />
      </div>
    </div>

    <p-table
      [value]="feedbackList"
      [loading]="loading"
      [expandedRowKeys]="expandedRowKeys"
      (onRowExpand)="onRowExpand($event)"
      (onRowCollapse)="onRowCollapse($event)"
      dataKey="id"
      styleClass="p-datatable-striped"
    >
      <ng-template pTemplate="header">
        <tr>
          <th></th>
          <th pSortableColumn="runId">Run ID <p-sortIcon field="runId" /></th>
          <th pSortableColumn="artifactId">Artifact ID <p-sortIcon field="artifactId" /></th>
          <th pSortableColumn="rating">Rating <p-sortIcon field="rating" /></th>
          <th pSortableColumn="feedbackType">Type <p-sortIcon field="feedbackType" /></th>
          <th>Comment</th>
          <th pSortableColumn="createdAt">Date <p-sortIcon field="createdAt" /></th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-fb>
        <tr>
          <td>
            <button
              pButton
              type="button"
              [pRowToggler]="fb"
              [icon]="expandedRowKeys[fb.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              class="p-button-text p-button-sm"
            ></button>
          </td>
          <td><code>{{ fb.runId }}</code></td>
          <td><code>{{ fb.artifactId }}</code></td>
          <td>
            <p-rating [ngModel]="fb.rating" [readonly]="true" />
            <span class="rating-text">({{ fb.rating }})</span>
          </td>
          <td><p-tag [value]="fb.feedbackType" [severity]="'info'" /></td>
          <td class="comment-cell">{{ fb.comment ? (fb.comment | slice:0:80) + (fb.comment.length > 80 ? '...' : '') : '-' }}</td>
          <td>{{ fb.createdAt | date: 'medium' }}</td>
        </tr>
      </ng-template>
      <ng-template pTemplate="rowexpansion" let-fb>
        <tr>
          <td colspan="7">
            <div class="feedback-detail">
              <div class="detail-row">
                <span class="detail-label">Run ID</span>
                <span class="detail-value"><code>{{ fb.runId }}</code></span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Artifact ID</span>
                <span class="detail-value"><code>{{ fb.artifactId }}</code></span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Rating</span>
                <span class="detail-value">
                  <p-rating [ngModel]="fb.rating" [readonly]="true" />
                </span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Type</span>
                <span class="detail-value"><p-tag [value]="fb.feedbackType" /></span>
              </div>
              <div class="detail-row" *ngIf="fb.comment">
                <span class="detail-label">Comment</span>
                <span class="detail-value">{{ fb.comment }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">User</span>
                <span class="detail-value">{{ fb.userId || 'Anonymous' }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Date</span>
                <span class="detail-value">{{ fb.createdAt | date: 'full' }}</span>
              </div>
            </div>
          </td>
        </tr>
      </ng-template>
      <ng-template pTemplate="emptymessage">
        <tr>
          <td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No feedback found.' }}</td>
        </tr>
      </ng-template>
    </p-table>
  `,
  styles: [
    `
      .page-header {
        margin-bottom: 1rem;
      }
      .page-header h2 {
        margin: 0;
        font-weight: 600;
        font-size: 1.5rem;
      }
      .stats-row {
        display: flex;
        gap: 1rem;
        margin-bottom: 1.5rem;
      }
      .stats-row p-card {
        flex: 1;
      }
      .stat-card {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .stat-value {
        font-size: 1.75rem;
        font-weight: 700;
        color: #cdd6f4;
      }
      .stat-label {
        font-size: 0.8rem;
        color: #6c7086;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .filter-bar {
        display: flex;
        gap: 0.75rem;
        align-items: flex-end;
        margin-bottom: 1rem;
        padding: 1rem;
        background: #181825;
        border-radius: 8px;
        border: 1px solid #313244;
      }
      .filter-group {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .filter-group label {
        font-size: 0.75rem;
        font-weight: 600;
        color: #6c7086;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .filter-input {
        width: 180px;
      }
      .comment-cell {
        max-width: 250px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: #a6adc8;
      }
      .rating-text {
        margin-left: 0.35rem;
        font-size: 0.8rem;
        color: #6c7086;
      }
      .feedback-detail {
        padding: 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        background: #11111b;
      }
      .detail-row {
        display: flex;
        gap: 0.75rem;
      }
      .detail-label {
        font-weight: 600;
        color: #6c7086;
        min-width: 100px;
        font-size: 0.85rem;
      }
      .detail-value {
        color: #cdd6f4;
        font-size: 0.85rem;
      }
      .text-center {
        text-align: center;
      }
      .p-4 {
        padding: 1rem;
      }
      code {
        background: #313244;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class AdminFeedbackComponent implements OnInit {
  feedbackList: FeedbackDto[] = [];
  loading = true;
  stats: FeedbackStatsDto | null = null;
  expandedRowKeys: Record<string, boolean> = {};

  runIdFilter = '';
  artifactIdFilter = '';

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadFeedback();
  }

  get statsByType(): { key: string; value: number }[] {
    if (!this.stats?.byType) return [];
    return Object.entries(this.stats.byType).map(([key, value]) => ({ key, value }));
  }

  loadFeedback(): void {
    this.loading = true;
    const params: Record<string, string | number> = {};
    if (this.runIdFilter.trim()) params['runId'] = this.runIdFilter.trim();
    if (this.artifactIdFilter.trim()) params['artifactId'] = this.artifactIdFilter.trim();

    this.adminService.getFeedback(params).subscribe({
      next: (data) => {
        this.feedbackList = data;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  applyFilters(): void {
    this.loadFeedback();
  }

  onRowExpand(event: any): void {
    this.expandedRowKeys = { ...this.expandedRowKeys, [event.data.id]: true };
  }

  onRowCollapse(event: any): void {
    const keys = { ...this.expandedRowKeys };
    delete keys[event.data.id];
    this.expandedRowKeys = keys;
  }
}
