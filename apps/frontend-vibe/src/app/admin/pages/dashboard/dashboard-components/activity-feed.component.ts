import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RecentActivity } from '../dashboard.models';

@Component({
  selector: 'app-activity-feed',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="activity-feed">
      <h3 class="feed-title">Recent Activity</h3>
      <div class="feed-list" #feedList>
        <div *ngFor="let item of activities" class="feed-item" [class.new]="item.id === newestId">
          <div class="feed-dot" [class]="actionColor(item.action)"></div>
          <div class="feed-content">
            <span class="feed-action">{{ item.action }}</span>
            <span class="feed-entity">{{ item.entityType }}</span>
            <span class="feed-summary">{{ item.summary }}</span>
          </div>
          <span class="feed-time">{{ formatTime(item.timestamp) }}</span>
        </div>
        <div *ngIf="activities.length === 0" class="feed-empty">No recent activity</div>
      </div>
    </div>
  `,
  styles: [`
    .activity-feed {
      background: #181825;
      border: 1px solid #313244;
      border-radius: 12px;
      padding: 1.25rem;
      height: 100%;
    }
    .feed-title {
      margin: 0 0 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      color: #cdd6f4;
    }
    .feed-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-height: 400px;
      overflow-y: auto;
    }
    .feed-item {
      display: flex;
      align-items: flex-start;
      gap: 0.65rem;
      padding: 0.5rem 0.6rem;
      border-radius: 8px;
      transition: background 0.15s;
    }
    .feed-item:hover { background: rgba(69,71,90,0.3); }
    .feed-item.new {
      background: rgba(137,180,250,0.08);
      border-left: 2px solid #89b4fa;
    }
    .feed-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-top: 6px;
      flex-shrink: 0;
    }
    .feed-dot.create { background: #a6e3a1; }
    .feed-dot.update { background: #89b4fa; }
    .feed-dot.delete { background: #f38ba8; }
    .feed-dot.export { background: #fab387; }
    .feed-dot.login, .feed-dot.logout { background: #cba6f7; }
    .feed-dot.default { background: #6c7086; }
    .feed-content {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }
    .feed-action {
      font-size: 0.8rem;
      font-weight: 600;
      color: #cdd6f4;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .feed-entity {
      font-size: 0.75rem;
      color: #6c7086;
    }
    .feed-summary {
      font-size: 0.8rem;
      color: #a6adc8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .feed-time {
      font-size: 0.7rem;
      color: #585b70;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .feed-empty {
      color: #585b70;
      text-align: center;
      padding: 2rem 0;
      font-size: 0.85rem;
    }
  `]
})
export class ActivityFeedComponent {
  @Input() activities: RecentActivity[] = [];
  @Input() newestId = '';

  actionColor(action: string): string {
    const a = action.toLowerCase();
    if (a.includes('create') || a.includes('upload')) return 'create';
    if (a.includes('update') || a.includes('edit')) return 'update';
    if (a.includes('delete') || a.includes('deactivate')) return 'delete';
    if (a.includes('export')) return 'export';
    if (a.includes('login') || a.includes('logout')) return 'login';
    return 'default';
  }

  formatTime(ts: string): string {
    const d = new Date(ts);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    return d.toLocaleDateString();
  }
}
