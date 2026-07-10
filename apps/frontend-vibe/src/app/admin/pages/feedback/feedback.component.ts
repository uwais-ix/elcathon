import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { RatingModule } from 'primeng/rating';
import { AdminService } from '../../services/admin.service';
import { FeedbackDto, FeedbackStatsDto } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TagModule, ButtonModule, InputTextModule, CardModule, RatingModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header"><h2>Feedback</h2></div>

    <ng-container *ngIf="stats">
      <div class="stats-row">
        <p-card><div class="stat-card"><span class="stat-value">{{ stats.totalFeedback }}</span><span class="stat-label">Total</span></div></p-card>
        <p-card><div class="stat-card"><span class="stat-value">{{ stats.averageRating | number: '1.1-1' }}</span><span class="stat-label">Avg Rating</span></div></p-card>
      </div>
    </ng-container>

    <div class="filter-bar">
      <div class="filter-group"><label>Run ID</label><input pInputText [(ngModel)]="runIdFilter" placeholder="Run ID" class="filter-input" (input)="applyFilters()" /></div>
      <div class="filter-group"><label>Artifact ID</label><input pInputText [(ngModel)]="artifactIdFilter" placeholder="Artifact ID" class="filter-input" (input)="applyFilters()" /></div>
    </div>

    <div class="desktop-table">
      <p-table [value]="feedbackList" [loading]="loading" [expandedRowKeys]="expandedRowKeys"
        (onRowExpand)="onRowExpand($event)" (onRowCollapse)="onRowCollapse($event)" dataKey="id" styleClass="p-datatable-striped">
        <ng-template pTemplate="header">
          <tr><th></th><th pSortableColumn="runId">Run ID <p-sortIcon field="runId" /></th>
            <th pSortableColumn="artifactId">Artifact <p-sortIcon field="artifactId" /></th>
            <th pSortableColumn="rating">Rating <p-sortIcon field="rating" /></th>
            <th>Comment</th>
            <th pSortableColumn="createdAt">Date <p-sortIcon field="createdAt" /></th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-fb>
          <tr><td><button pButton type="button" [pRowToggler]="fb"
            [icon]="expandedRowKeys[fb.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="p-button-text p-button-sm"></button></td>
            <td><code>{{ fb.runId }}</code></td><td><code>{{ fb.artifactId }}</code></td>
            <td><p-rating [ngModel]="fb.rating" [readonly]="true" /><span class="rating-text">({{ fb.rating }})</span></td>
            <td class="comment-cell">{{ fb.comment ? (fb.comment | slice:0:80) + (fb.comment.length > 80 ? '...' : '') : '-' }}</td>
            <td>{{ fb.createdAt | date: 'medium' }}</td></tr>
        </ng-template>
        <ng-template pTemplate="rowexpansion" let-fb>
          <tr><td colspan="7"><div class="feedback-detail">
            <div class="detail-row"><span class="detail-label">Comment</span><span>{{ fb.comment || 'No comment' }}</span></div>
            <div class="detail-row"><span class="detail-label">User</span><span>{{ fb.userId || 'Anonymous' }}</span></div>
          </div></td></tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No feedback found.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <div class="mobile-cards">
      <div *ngFor="let fb of feedbackList" class="feedback-card" (click)="toggleExpand(fb)">
        <div class="feedback-card__rating">
          <p-rating [ngModel]="fb.rating" [readonly]="true" />
          <span>({{ fb.rating }})</span>
        </div>
        <div class="feedback-card__comment">{{ fb.comment || 'No comment' }}</div>
        <div class="feedback-card__meta">
          <code>{{ fb.runId }}</code>
          <span>{{ fb.createdAt | date: 'short' }}</span>
        </div>
      </div>
      <div *ngIf="feedbackList.length === 0 && !loading" class="empty-mobile">No feedback found.</div>
      <div *ngIf="loading" class="empty-mobile">Loading...</div>
    </div>
  `,
  styles: [`
    .page-header { margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .stats-row { display: flex; gap: 1rem; margin-bottom: 1.5rem; }
    .stats-row p-card { flex: 1; }
    .stat-card { display: flex; flex-direction: column; gap: 0.25rem; }
    .stat-value { font-size: 1.75rem; font-weight: 700; color: #4c4f69; }
    .stat-label { font-size: 0.8rem; color: #9ca0b0; text-transform: uppercase; letter-spacing: 0.03em; }
    .filter-bar { display: flex; gap: 0.75rem; align-items: flex-end; margin-bottom: 1rem; padding: 1rem; background: #e6e9ef; border-radius: 8px; border: 1px solid #ccd0da; }
    .filter-group { display: flex; flex-direction: column; gap: 0.25rem; }
    .filter-group label { font-size: 0.75rem; font-weight: 600; color: #9ca0b0; text-transform: uppercase; letter-spacing: 0.03em; }
    .filter-input { width: 180px; }
    @media (max-width: 768px) { .filter-bar { flex-direction: column; } .filter-input { width: 100%; } }
    .comment-cell { max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #9ca0b0; }
    .rating-text { margin-left: 0.35rem; font-size: 0.8rem; color: #9ca0b0; }
    .feedback-detail { padding: 1rem; display: flex; flex-direction: column; gap: 0.6rem; background: #dce0e8; }
    .detail-row { display: flex; gap: 0.75rem; font-size: 0.85rem; }
    .detail-label { font-weight: 600; color: #9ca0b0; min-width: 100px; }
    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) { .desktop-table { display: none; } .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; } .page-header h2 { font-size: 1.25rem; } .stats-row { flex-direction: column; } }
    .feedback-card { background: #eff1f5; border: 1px solid #ccd0da; border-radius: 8px; padding: 0.875rem 1rem; display: flex; flex-direction: column; gap: 0.375rem; }
    .feedback-card__rating { display: flex; align-items: center; gap: 0.375rem; }
    .feedback-card__comment { font-size: 0.875rem; color: #9ca0b0; }
    .feedback-card__meta { display: flex; align-items: center; gap: 0.5rem; font-size: 0.75rem; color: #9ca0b0; padding-top: 0.375rem; border-top: 1px solid #ccd0da; flex-wrap: wrap; }
    .empty-mobile { text-align: center; padding: 2rem; color: #9ca0b0; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
    code { background: #ccd0da; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; }
  `],
})
export class AdminFeedbackComponent implements OnInit, OnDestroy {
  feedbackList: FeedbackDto[] = [];
  loading = true;
  stats: FeedbackStatsDto | null = null;
  expandedRowKeys: Record<string, boolean> = {};
  runIdFilter = '';
  artifactIdFilter = '';
  private subs: Subscription[] = [];

  constructor(private adminService: AdminService, private errorService: ErrorService) {}

  ngOnInit(): void { this.loadFeedback(); }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  loadFeedback(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    const params: Record<string, string | number> = {};
    if (this.runIdFilter.trim()) params['runId'] = this.runIdFilter.trim();
    if (this.artifactIdFilter.trim()) params['artifactId'] = this.artifactIdFilter.trim();
    this.subs.push(
      this.adminService.getFeedback(params).subscribe({
        next: (data) => {
          this.feedbackList = data;
          this.stats = this.computeStats(data);
          this.loading = false;
          this.errorService.setLoading(false);
        },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load feedback', err.status); },
      }),
    );
  }

  private computeStats(feedback: FeedbackDto[]): FeedbackStatsDto {
    const totalFeedback = feedback.length;
    const averageRating = totalFeedback > 0
      ? feedback.reduce((s, f) => s + f.rating, 0) / totalFeedback
      : 0;
    const byType: Record<string, number> = {};
    for (const f of feedback) {
      if (f.feedbackType) byType[f.feedbackType] = (byType[f.feedbackType] || 0) + 1;
    }
    return { totalFeedback, averageRating, byType };
  }

  applyFilters(): void { this.loadFeedback(); }
  toggleExpand(fb: FeedbackDto): void {
    if (this.expandedRowKeys[fb.id]) { const k = { ...this.expandedRowKeys }; delete k[fb.id]; this.expandedRowKeys = k; }
    else { this.expandedRowKeys = { ...this.expandedRowKeys, [fb.id]: true }; }
  }
  onRowExpand(event: any): void { this.expandedRowKeys = { ...this.expandedRowKeys, [event.data.id]: true }; }
  onRowCollapse(event: any): void { const keys = { ...this.expandedRowKeys }; delete keys[event.data.id]; this.expandedRowKeys = keys; }
}
