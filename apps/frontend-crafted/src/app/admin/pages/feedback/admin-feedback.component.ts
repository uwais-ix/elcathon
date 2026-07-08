import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../services/admin.service';
import { FeedbackDto } from '../../models';

@Component({
  selector: 'admin-feedback',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="admin-page">
      <div class="admin-page-heading">
        <div>
          <h1>Feedback</h1>
          <p>User ratings and comments on generated artifacts</p>
        </div>
      </div>

      <div class="admin-metric-row">
        <div class="admin-metric-card card">
          <span class="metric-label">Total Responses</span>
          <span class="metric-value">{{ stats.total }}</span>
        </div>
        <div class="admin-metric-card card">
          <span class="metric-label">Average Rating</span>
          <span class="metric-value">{{ stats.avg }}</span>
        </div>
        <div class="admin-metric-card card" style="grid-column:span 2">
          <span class="metric-label">Rating Distribution</span>
          <div class="distribution-bar">
            @for (n of [5,4,3,2,1]; track n) {
              <div class="dist-item">
                <span class="dist-label">{{ n }}<span class="text-muted">★</span></span>
                <div class="dist-track">
                  <div
                    class="dist-fill"
                    [style.width.%]="stats.total ? (stats.distribution[n] || 0) / stats.total * 100 : 0"
                    [style.background]="n >= 4 ? 'var(--color-green)' : n === 3 ? 'var(--color-yellow)' : 'var(--color-red)'"
                  ></div>
                </div>
                <span class="dist-count">{{ stats.distribution[n] || 0 }}</span>
              </div>
            }
          </div>
        </div>
      </div>

      <div class="admin-filter-bar">
        <label>Min Rating</label>
        <select class="admin-select" [(ngModel)]="minRating" (change)="applyFilter()">
          <option [value]="0">All Ratings</option>
          <option [value]="5">5 ★</option>
          <option [value]="4">4+ ★</option>
          <option [value]="3">3+ ★</option>
        </select>
        <label>Search</label>
        <input
          class="admin-input"
          placeholder="Search comments..."
          [(ngModel)]="searchQuery"
          (input)="applyFilter()"
          style="flex:1;min-width:200px"
        />
      </div>

      @if (filteredFeedbacks.length === 0) {
        <div class="card" style="text-align:center;padding:3rem">
          <p class="text-muted">No feedback found.</p>
        </div>
      }

      <div class="feedback-list">
        @for (f of pagedFeedbacks; track f.id) {
          <div class="feedback-card card" [class.expanded]="expandedId === f.id">
            <div class="feedback-main" (click)="toggleExpand(f.id)">
              <div class="feedback-stars">
                @for (s of [1,2,3,4,5]; track s) {
                  <span class="star" [class.filled]="s <= f.rating">★</span>
                }
                <span class="feedback-rating">{{ f.rating }}/5</span>
              </div>
              @if (f.comment) {
                <p class="feedback-comment">{{ f.comment }}</p>
              } @else {
                <p class="text-muted feedback-comment" style="font-style:italic">No comment</p>
              }
            </div>
            <div class="feedback-meta">
              <span class="badge badge-blue">Artifact #{{ f.artifactId }}</span>
              <span class="text-muted" style="font-size:0.75rem">{{ f.user }}</span>
              <span class="text-muted" style="font-size:0.75rem">{{ f.createdAt | date:'medium' }}</span>
            </div>
          </div>
        }
      </div>

      <div class="admin-pagination">
        <button (click)="page = page - 1" [disabled]="page === 0">Prev</button>
        <span class="page-info">Page {{ page + 1 }} of {{ totalPages }}</span>
        <button (click)="page = page + 1" [disabled]="page >= totalPages - 1">Next</button>
      </div>
    </div>
  `,
  styles: [`
    .distribution-bar {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      margin-top: 0.5rem;
    }
    .dist-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
    }
    .dist-label {
      width: 32px;
      text-align: right;
      font-weight: 600;
    }
    .dist-track {
      flex: 1;
      height: 8px;
      background: var(--color-surface-2);
      border-radius: 100px;
      overflow: hidden;
    }
    .dist-fill {
      height: 100%;
      border-radius: 100px;
      transition: width var(--transition-base);
    }
    .dist-count {
      width: 24px;
      text-align: right;
      font-size: 0.75rem;
      color: var(--color-overlay-0);
    }
    .feedback-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .feedback-card {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      cursor: pointer;
      transition: border-color var(--transition-fast);
    }
    .feedback-card:hover, .feedback-card.expanded {
      border-color: var(--color-surface-3);
    }
    .feedback-main {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }
    .feedback-stars {
      display: flex;
      align-items: center;
      gap: 0.125rem;
    }
    .star {
      color: var(--color-surface-3);
      font-size: 1rem;
    }
    .star.filled {
      color: var(--color-yellow);
    }
    .feedback-rating {
      margin-left: 0.375rem;
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .feedback-comment {
      font-size: 0.875rem;
      line-height: 1.5;
    }
    .feedback-meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding-top: 0.625rem;
      border-top: 1px solid var(--color-surface-2);
    }
  `],
})
export class AdminFeedbackComponent implements OnInit {
  private admin = inject(AdminService);

  allFeedbacks: FeedbackDto[] = [];
  filteredFeedbacks: FeedbackDto[] = [];
  page = 0;
  pageSize = 10;
  expandedId: number | null = null;
  minRating = 0;
  searchQuery = '';

  stats: { total: number; avg: string; distribution: Record<number, number> } = { total: 0, avg: '—', distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };

  get pagedFeedbacks(): FeedbackDto[] {
    const start = this.page * this.pageSize;
    return this.filteredFeedbacks.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredFeedbacks.length / this.pageSize));
  }

  ngOnInit() {
    this.admin.getFeedback().subscribe((data) => {
      this.allFeedbacks = data;
      this.computeStats();
      this.applyFilter();
    });
  }

  computeStats() {
    this.stats.total = this.allFeedbacks.length;
    if (this.stats.total) {
      const sum = this.allFeedbacks.reduce((s, f) => s + f.rating, 0);
      this.stats.avg = (sum / this.stats.total).toFixed(2);
      this.stats.distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const f of this.allFeedbacks) {
        this.stats.distribution[f.rating] = (this.stats.distribution[f.rating] || 0) + 1;
      }
    }
  }

  applyFilter() {
    this.page = 0;
    this.filteredFeedbacks = this.allFeedbacks.filter((f) => {
      if (this.minRating && f.rating < this.minRating) return false;
      if (this.searchQuery && !f.comment?.toLowerCase().includes(this.searchQuery.toLowerCase())) return false;
      return true;
    });
  }

  toggleExpand(id: number) {
    this.expandedId = this.expandedId === id ? null : id;
  }
}
