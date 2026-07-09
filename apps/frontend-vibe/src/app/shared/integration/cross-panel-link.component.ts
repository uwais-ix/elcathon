import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { IntegrationHubService, ActivityEvent } from './integration-hub.service';

@Component({
  selector: 'app-cross-panel-link',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="integration-fab" *ngIf="hasActivity" (click)="togglePanel()">
      <span class="fab-icon">✦</span>
      <span class="fab-badge" *ngIf="recentCount > 0">{{ recentCount }}</span>
    </div>

    <div class="integration-panel" *ngIf="isOpen">
      <div class="panel-header">
        <span class="panel-title">Activity Hub</span>
        <button class="panel-close" (click)="togglePanel()">✕</button>
      </div>

      <div class="panel-content">
        <div class="section-header">Activity Feed</div>
        <div class="activity-list" *ngIf="activities.length > 0; else emptyState">
          <div class="activity-item" *ngFor="let a of activities" (click)="navigateToActivity(a)">
            <span class="activity-type [class]="'type-' + a.type.toLowerCase()">{{ a.type[0] }}</span>
            <div class="activity-body">
              <div class="activity-action">{{ a.action }}</div>
              <div class="activity-summary">{{ a.summary }}</div>
              <div class="activity-time">{{ a.timestamp | date:'short' }}</div>
            </div>
          </div>
        </div>
        <ng-template #emptyState>
          <div class="empty-state">No recent activity</div>
        </ng-template>

        <div class="section-header quick-header">Quick Actions</div>
        <div class="quick-actions">
          <button class="quick-btn" (click)="navigateTo('admin/audit')">Audit Log</button>
          <button class="quick-btn" (click)="navigateTo('admin/feedback')">Feedback</button>
          <button class="quick-btn" (click)="navigateTo('admin/graph')">Graph View</button>
          <button class="quick-btn" (click)="navigateTo('admin/flows')">Flow View</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .integration-fab {
      position: fixed; bottom: 1.5rem; right: 1.5rem;
      width: 3.25rem; height: 3.25rem; border-radius: 50%;
      background: #89b4fa; color: #1e1e2e;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; z-index: 1000;
      box-shadow: 0 4px 12px rgba(137,180,250,0.4);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .integration-fab:hover { transform: scale(1.08); box-shadow: 0 6px 20px rgba(137,180,250,0.5); }
    .fab-icon { font-size: 1.2rem; }
    .fab-badge {
      position: absolute; top: -4px; right: -4px;
      width: 1.25rem; height: 1.25rem; border-radius: 50%;
      background: #f38ba8; color: #1e1e2e;
      font-size: 0.65rem; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }
    .integration-panel {
      position: fixed; bottom: 5rem; right: 1.5rem;
      width: 360px; max-height: 500px;
      background: #313244; border: 1px solid #45475a;
      border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.4);
      display: flex; flex-direction: column; z-index: 999;
      overflow: hidden;
    }
    .panel-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #45475a;
    }
    .panel-title { font-weight: 600; font-size: 0.9rem; color: #cdd6f4; }
    .panel-close {
      background: none; border: none; color: #6c7086;
      cursor: pointer; font-size: 1rem;
      padding: 0.2rem 0.4rem; border-radius: 4px;
    }
    .panel-close:hover { background: #45475a; color: #cdd6f4; }
    .panel-content { overflow-y: auto; flex: 1; padding: 0.5rem 0; }
    .section-header {
      padding: 0.5rem 1rem; font-size: 0.7rem;
      font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.06em; color: #6c7086;
    }
    .quick-header { margin-top: 0.5rem; border-top: 1px solid #45475a; padding-top: 0.75rem; }
    .activity-list { display: flex; flex-direction: column; }
    .activity-item {
      display: flex; gap: 0.65rem;
      padding: 0.55rem 1rem; cursor: pointer;
      transition: background 0.15s;
    }
    .activity-item:hover { background: #45475a; }
    .activity-type {
      width: 1.6rem; height: 1.6rem; border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
      font-size: 0.7rem; font-weight: 700; flex-shrink: 0;
    }
    .type-audit { background: #45475a; color: #bac2de; }
    .type-feedback { background: #f5c2e7; color: #1e1e2e; }
    .type-calculation { background: #fab387; color: #1e1e2e; }
    .type-suggestion { background: #89dceb; color: #1e1e2e; }
    .activity-body { min-width: 0; flex: 1; }
    .activity-action { font-size: 0.8rem; font-weight: 500; color: #cdd6f4; }
    .activity-summary { font-size: 0.72rem; color: #6c7086; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .activity-time { font-size: 0.6rem; color: #585b70; margin-top: 0.15rem; }
    .empty-state { padding: 1.5rem; text-align: center; color: #6c7086; font-size: 0.8rem; }
    .quick-actions {
      display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem;
      padding: 0.5rem 1rem 0.85rem;
    }
    .quick-btn {
      background: #45475a; border: none; color: #cdd6f4;
      padding: 0.45rem 0.5rem; border-radius: 6px;
      font-size: 0.75rem; cursor: pointer;
      transition: background 0.15s;
    }
    .quick-btn:hover { background: #585b70; }
  `],
})
export class CrossPanelLinkComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isOpen = false;
  activities: ActivityEvent[] = [];
  recentCount = 0;
  hasActivity = false;

  constructor(
    private hub: IntegrationHubService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.hub.activityFeed$.pipe(takeUntil(this.destroy$)).subscribe(events => {
      this.activities = events;
      this.recentCount = events.filter(e => this.isRecent(e)).length;
      this.hasActivity = events.length > 0;
    });

    this.hub.notifications$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (!this.isOpen) this.recentCount++;
    });

    this.hub.refreshActivityFeed();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  togglePanel(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.recentCount = 0;
      this.hub.refreshActivityFeed();
    }
  }

  navigateToActivity(event: ActivityEvent): void {
    this.isOpen = false;
    if (event.entityType === 'Feedback') {
      this.router.navigate(['/admin/feedback']);
    } else if (event.entityType === 'StreamRun' || event.entityId) {
      this.router.navigate(['/runs', event.entityId]);
    } else {
      this.router.navigate(['/admin/audit']);
    }
  }

  navigateTo(path: string): void {
    this.isOpen = false;
    this.router.navigate([path]);
  }

  private isRecent(event: ActivityEvent): boolean {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    return new Date(event.timestamp) > fiveMinAgo;
  }
}
