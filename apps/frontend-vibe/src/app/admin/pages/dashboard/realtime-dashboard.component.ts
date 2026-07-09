import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil, interval } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { WebSocketService } from '../../../shared/websocket/websocket.service';
import { MetricsCardComponent } from './dashboard-components/metrics-card.component';
import { ActivityFeedComponent } from './dashboard-components/activity-feed.component';
import { TimelineChartComponent } from './dashboard-components/timeline-chart.component';
import { HealthIndicatorComponent } from './dashboard-components/health-indicator.component';
import { StreamPopularityComponent } from './dashboard-components/stream-popularity.component';
import {
  DashboardSummary, TimelineEntry, PopularStream,
  RecentActivity, FeedbackTrend, DashboardMetrics,
} from './dashboard.models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-realtime-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    MetricsCardComponent,
    ActivityFeedComponent,
    TimelineChartComponent,
    HealthIndicatorComponent,
    StreamPopularityComponent,
  ],
  template: `
    <div class="dashboard">
      <div class="page-header">
        <h2>Dashboard</h2>
        <div class="header-meta">
          <span class="live-indicator" [class.active]="wsConnected">
            <span class="live-dot"></span>
            {{ wsConnected ? 'Live' : 'Polling' }}
          </span>
          <span class="uptime" *ngIf="summary">Uptime: {{ summary.systemUptime }}</span>
        </div>
      </div>

      <!-- Metrics Bar -->
      <div class="metrics-grid">
        <app-metrics-card
          [value]="(wsMetrics?.liveUsers ?? summary?.activeUsers ?? 0)"
          label="Active Users"
          icon="pi pi-users"
          colorClass="blue"
        ></app-metrics-card>
        <app-metrics-card
          [value]="(wsMetrics?.activeRuns ?? summary?.activeRuns ?? 0)"
          label="Active Runs"
          icon="pi pi-play-circle"
          colorClass="teal"
        ></app-metrics-card>
        <app-metrics-card
          [value]="(wsMetrics?.feedbackToday ?? summary?.totalFeedback ?? 0)"
          label="Feedback Today"
          icon="pi pi-comments"
          colorClass="peach"
        ></app-metrics-card>
        <app-metrics-card
          [value]="summary?.totalUsers ?? 0"
          label="Total Users"
          icon="pi pi-user"
          colorClass="green"
        ></app-metrics-card>
        <app-metrics-card
          [value]="summary?.totalRuns ?? 0"
          label="Total Runs"
          icon="pi pi-chart-line"
          colorClass="mauve"
        ></app-metrics-card>
        <app-metrics-card
          [value]="summary?.acceptanceRate ?? 0"
          label="Acceptance Rate %"
          icon="pi pi-check-circle"
          colorClass="red"
        ></app-metrics-card>
      </div>

      <!-- Charts Row -->
      <div class="charts-grid">
        <div class="chart-col-wide">
          <app-timeline-chart [data]="timeline" title="Daily Activity (30 days)"></app-timeline-chart>
        </div>
        <div class="chart-col-narrow">
          <app-health-indicator [services]="healthServices"></app-health-indicator>
        </div>
      </div>

      <!-- Bottom Row -->
      <div class="bottom-grid">
        <app-stream-popularity [streams]="popularStreams"></app-stream-popularity>
        <app-activity-feed [activities]="recentActivity" [newestId]="newestActivityId"></app-activity-feed>
      </div>
    </div>
  `,
  styles: [`
    .dashboard { display: flex; flex-direction: column; gap: 1.25rem; }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
    }
    .page-header h2 {
      margin: 0; font-size: 1.5rem; font-weight: 600;
    }
    .header-meta {
      display: flex; align-items: center; gap: 1rem;
    }
    .live-indicator {
      display: flex; align-items: center; gap: 0.4rem;
      font-size: 0.75rem; font-weight: 600;
      text-transform: uppercase; letter-spacing: 0.05em;
      color: #6c7086;
    }
    .live-indicator.active .live-dot {
      background: #a6e3a1; box-shadow: 0 0 6px rgba(166,227,161,0.6);
    }
    .live-dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: #585b70; transition: all 0.3s;
    }
    .uptime { font-size: 0.75rem; color: #585b70; }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 0.85rem;
    }
    .charts-grid {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 1rem;
    }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1.5fr;
      gap: 1rem;
    }
    @media (max-width: 900px) {
      .charts-grid, .bottom-grid { grid-template-columns: 1fr; }
      .metrics-grid { grid-template-columns: repeat(3, 1fr); }
    }
    @media (max-width: 600px) {
      .metrics-grid { grid-template-columns: repeat(2, 1fr); }
    }
  `],
})
export class RealtimeDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  summary: DashboardSummary | null = null;
  timeline: TimelineEntry[] = [];
  popularStreams: PopularStream[] = [];
  recentActivity: RecentActivity[] = [];
  feedbackTrends: FeedbackTrend[] = [];
  wsMetrics: DashboardMetrics | null = null;
  wsConnected = false;
  newestActivityId = '';

  healthServices = [
    { name: 'API Server', status: 'green', statusText: 'Healthy' },
    { name: 'Database', status: 'green', statusText: 'Connected' },
    { name: 'Document Service', status: 'green', statusText: 'Ready' },
    { name: 'AI Service', status: 'green', statusText: 'Online' },
    { name: 'Object Storage', status: 'green', statusText: 'Available' },
    { name: 'WebSocket', status: 'green', statusText: 'Connected' },
  ];

  constructor(
    private http: HttpClient,
    private ws: WebSocketService,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.loadInitialData();
    this.setupWebSocket();
    interval(30000).pipe(takeUntil(this.destroy$)).subscribe(() => this.loadInitialData());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.ws.disconnect();
  }

  private loadInitialData(): void {
    this.http.get<DashboardSummary>(`${environment.apiBase}/admin/dashboard/summary`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (d) => { this.summary = d; },
      error: (err) => this.errorService.showError('Failed to load dashboard summary', err.status),
    });
    this.http.get<TimelineEntry[]>(`${environment.apiBase}/admin/dashboard/timeline?days=30`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (d) => { this.timeline = d; },
      error: (err) => this.errorService.showError('Failed to load timeline', err.status),
    });
    this.http.get<PopularStream[]>(`${environment.apiBase}/admin/dashboard/popular-streams`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (d) => { this.popularStreams = d; },
      error: (err) => this.errorService.showError('Failed to load popular streams', err.status),
    });
    this.http.get<RecentActivity[]>(`${environment.apiBase}/admin/dashboard/recent-activity?limit=50`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (d) => { this.recentActivity = d; },
      error: (err) => this.errorService.showError('Failed to load recent activity', err.status),
    });
  }

  private setupWebSocket(): void {
    this.ws.connect().subscribe({
      next: () => {
        this.wsConnected = true;
        this.healthServices[5] = { name: 'WebSocket', status: 'green', statusText: 'Connected' };
      },
      error: () => {
        this.wsConnected = false;
        this.healthServices[5] = { name: 'WebSocket', status: 'yellow', statusText: 'Fallback' };
      },
    });

    this.ws.onDashboardMetrics().pipe(takeUntil(this.destroy$)).subscribe({
      next: (m) => {
        if (m) { this.wsMetrics = m; }
      },
    });

    this.ws.onActivity().pipe(takeUntil(this.destroy$)).subscribe({
      next: (a) => {
        if (a && a.type) {
          const entry: RecentActivity = {
            id: Date.now().toString(),
            type: a.type,
            action: a.action || a.type,
            entityType: a.entityType || '',
            summary: a.summary || a.message || '',
            timestamp: a.timestamp || new Date().toISOString(),
          };
          this.recentActivity = [entry, ...this.recentActivity].slice(0, 50);
          this.newestActivityId = entry.id;
        }
      },
    });
  }
}
