import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AdminService } from '../../services/admin.service';
import { AuditLogDto, UserDto, AdminStreamDto } from '../../models';
import { catchError, forkJoin, of } from 'rxjs';

@Component({
  selector: 'admin-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="admin-page">
      <div class="admin-page-heading">
        <div>
          <h1>Admin Dashboard</h1>
          <p>System overview and quick actions</p>
        </div>
        <div class="admin-actions">
          <a routerLink="/admin/users" class="btn btn-primary btn-sm">+ Add User</a>
          <a routerLink="/admin/audit" class="btn btn-secondary btn-sm">View Audit</a>
          <a routerLink="/admin/feedback" class="btn btn-secondary btn-sm">View Feedback</a>
        </div>
      </div>

      <div class="admin-metric-row">
        <div class="admin-metric-card card">
          <span class="metric-label">Total Users</span>
          <span class="metric-value">{{ stats.totalUsers }}</span>
        </div>
        <div class="admin-metric-card card">
          <span class="metric-label">Total Streams</span>
          <span class="metric-value">{{ stats.totalStreams }}</span>
        </div>
        <div class="admin-metric-card card">
          <span class="metric-label">Audit Entries Today</span>
          <span class="metric-value">{{ stats.auditToday }}</span>
        </div>
        <div class="admin-metric-card card">
          <span class="metric-label">Avg Feedback Score</span>
          <span class="metric-value">{{ stats.avgFeedback }}</span>
        </div>
      </div>

      <div class="dashboard-grid">
        <div class="card dashboard-card">
          <div class="card-header">
            <h3>Recent Activity</h3>
            <a routerLink="/admin/audit" class="text-blue" style="font-size:0.8125rem">View all</a>
          </div>
          @if (recentActivity.length === 0) {
            <div class="text-muted" style="padding:1rem 0;text-align:center">No recent activity.</div>
          }
          <div class="activity-list">
            @for (entry of recentActivity; track entry.id) {
              <div class="activity-row">
                <span class="action-badge" [class]="entry.action.toLowerCase()">{{ entry.action }}</span>
                <div class="activity-info">
                  <span class="activity-entity">{{ entry.entityType }}</span>
                  <span class="activity-user text-muted">{{ entry.user }}</span>
                </div>
                <span class="activity-time text-muted">{{ entry.timestamp | date:'short' }}</span>
              </div>
            }
          </div>
        </div>

        <div class="card dashboard-card">
          <div class="card-header">
            <h3>Quick Actions</h3>
          </div>
          <div class="quick-actions">
            <a routerLink="/admin/users" class="qa-item">
              <span class="qa-icon" style="background:rgba(137,180,250,0.15);color:var(--color-blue)">U</span>
              <span class="qa-text">
                <strong>Manage Users</strong>
                <span class="text-muted">Add, edit, deactivate users</span>
              </span>
            </a>
            <a routerLink="/admin/audit" class="qa-item">
              <span class="qa-icon" style="background:rgba(203,166,247,0.15);color:var(--color-mauve)">A</span>
              <span class="qa-text">
                <strong>Audit Trail</strong>
                <span class="text-muted">Review system activity</span>
              </span>
            </a>
            <a routerLink="/admin/feedback" class="qa-item">
              <span class="qa-icon" style="background:rgba(249,226,175,0.15);color:var(--color-yellow)">F</span>
              <span class="qa-text">
                <strong>User Feedback</strong>
                <span class="text-muted">View ratings and comments</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .admin-actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: 1fr 360px;
      gap: 1rem;
    }
    @media (max-width: 900px) {
      .dashboard-grid {
        grid-template-columns: 1fr;
      }
    }
    .dashboard-card {
      display: flex;
      flex-direction: column;
    }
    .activity-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .activity-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5rem 0;
      font-size: 0.8125rem;
    }
    .activity-row + .activity-row {
      border-top: 1px solid var(--color-surface-2);
    }
    .activity-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .activity-entity {
      font-weight: 500;
    }
    .activity-user {
      font-size: 0.75rem;
    }
    .activity-time {
      font-size: 0.75rem;
      white-space: nowrap;
    }
    .quick-actions {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .qa-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem;
      border-radius: var(--radius-sm);
      text-decoration: none;
      color: inherit;
      transition: background var(--transition-fast);
    }
    .qa-item:hover {
      background: var(--color-surface-2);
    }
    .qa-icon {
      width: 40px;
      height: 40px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 1rem;
      flex-shrink: 0;
    }
    .qa-text {
      display: flex;
      flex-direction: column;
      font-size: 0.8125rem;
    }
    .qa-text strong {
      font-size: 0.875rem;
      font-weight: 600;
    }
  `],
})
export class AdminDashboardComponent implements OnInit {
  private admin = inject(AdminService);

  stats = { totalUsers: 0, totalStreams: 0, auditToday: 0, avgFeedback: '—' };
  recentActivity: AuditLogDto[] = [];

  ngOnInit() {
    forkJoin({
      users: this.admin.getUsers().pipe(catchError(() => of([]))),
      streams: this.admin.getAdminStreams().pipe(catchError(() => of([]))),
      audit: this.admin.getAuditLogs({ page: 0, size: 10 }).pipe(catchError(() => of({ content: [], totalElements: 0 }))),
      feedback: this.admin.getFeedback().pipe(catchError(() => of([]))),
    }).subscribe(({ users, streams, audit, feedback }) => {
      const today = new Date().toISOString().slice(0, 10);
      this.stats.totalUsers = users.length;
      this.stats.totalStreams = streams.length;
      this.stats.auditToday = audit.content.filter((e) => e.timestamp?.startsWith(today)).length;
      this.stats.avgFeedback = feedback.length
        ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1)
        : '—';
      this.recentActivity = audit.content.slice(0, 10);
    });
  }
}
