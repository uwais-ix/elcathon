import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil, interval } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { ErrorService } from '../../../shared/error-handling/error.service';

interface FeedbackTrend {
  date: string;
  count: number;
  avgRating: number;
}

@Component({
  selector: 'app-analytics-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="analytics">
      <div class="page-header">
        <h2>Analytics</h2>
      </div>

      <div class="grid-2col">
        <!-- Feedback Trends Chart -->
        <div class="analytics-card">
          <h3>Feedback Trends</h3>
          <div class="chart-box">
            <svg *ngIf="feedbackTrends.length > 0" [attr.viewBox]="'0 0 ' + svgW + ' ' + svgH" class="chart-svg">
              <defs>
                <linearGradient id="lineFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stop-color="#1e66f5" stop-opacity="0.25"/>
                  <stop offset="100%" stop-color="#1e66f5" stop-opacity="0"/>
                </linearGradient>
              </defs>
              <!-- grid -->
              <line *ngFor="let gy of gridY" [attr.x1]="padL" [attr.y1]="gy"
                [attr.x2]="svgW - padR" [attr.y2]="gy" stroke="#ccd0da" stroke-width="0.5"/>
              <!-- area -->
              <path [attr.d]="areaPath" fill="url(#lineFill)"/>
              <!-- line -->
              <path [attr.d]="linePath" fill="none" stroke="#1e66f5" stroke-width="2"/>
              <!-- dots -->
              <circle *ngFor="let pt of linePoints" [attr.cx]="pt.x" [attr.cy]="pt.y"
                r="3" fill="#1e66f5" stroke="#e6e9ef" stroke-width="1.5"/>
              <!-- y labels -->
              <text *ngFor="let ly of labelY" [attr.x]="padL - 6" [attr.y]="ly.y"
                text-anchor="end" fill="#8c8fa1" font-size="8">{{ ly.label }}</text>
              <!-- x labels -->
              <text *ngFor="let lx of labelX" [attr.x]="lx.x" [attr.y]="svgH - 4"
                text-anchor="middle" fill="#8c8fa1" font-size="7">{{ lx.label }}</text>
            </svg>
            <div *ngIf="feedbackTrends.length === 0" class="empty-chart">No feedback data</div>
          </div>
        </div>

        <!-- Stats Summary -->
        <div class="analytics-card">
          <h3>Performance Metrics</h3>
          <div class="stats-grid">
            <div class="stat-item" *ngFor="let stat of stats">
              <span class="stat-value">{{ stat.value }}</span>
              <span class="stat-label">{{ stat.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Acceptance Rate SVG Chart -->
      <div class="analytics-card">
        <h3>Suggestion Effectiveness</h3>
        <div class="chart-box">
          <svg [attr.viewBox]="'0 0 400 80'" class="chart-svg">
            <rect x="0" y="10" width="400" height="20" rx="10" fill="#ccd0da"/>
            <rect x="0" y="10" [attr.width]="acceptanceBar" height="20" rx="10"
              fill="#40a02b" opacity="0.8">
              <animate attributeName="width" [attr.from]="0" [attr.to]="acceptanceBar" dur="1s" fill="freeze"/>
            </rect>
            <text x="200" y="24" text-anchor="middle" fill="#eff1f5" font-size="11" font-weight="700">
              {{ acceptancePercent }}% Acceptance Rate
            </text>
          </svg>
          <div class="acceptance-labels">
            <span>Dismissed {{ 100 - acceptancePercent }}%</span>
            <span>Accepted {{ acceptancePercent }}%</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .analytics { display: flex; flex-direction: column; gap: 1.25rem; }
    .page-header h2 { margin: 0; font-size: 1.5rem; font-weight: 600; }
    .grid-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 800px) { .grid-2col { grid-template-columns: 1fr; } }
    .analytics-card {
      background: #e6e9ef; border: 1px solid #ccd0da; border-radius: 12px;
      padding: 1.25rem;
    }
    .analytics-card h3 {
      margin: 0 0 1rem; font-size: 0.9rem; font-weight: 600; color: #4c4f69;
    }
    .chart-box { width: 100%; }
    .chart-svg { width: 100%; height: auto; }
    .empty-chart { color: #8c8fa1; text-align: center; padding: 3rem 0; }
    .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .stat-item {
      background: rgba(69,71,90,0.3); border-radius: 8px; padding: 1rem;
      text-align: center;
    }
    .stat-value {
      display: block; font-size: 1.5rem; font-weight: 700; color: #4c4f69;
      font-variant-numeric: tabular-nums;
    }
    .stat-label {
      display: block; font-size: 0.75rem; color: #9ca0b0; margin-top: 0.25rem;
      text-transform: uppercase; letter-spacing: 0.03em;
    }
    .acceptance-labels {
      display: flex; justify-content: space-between; margin-top: 0.5rem;
      font-size: 0.75rem; color: #9ca0b0;
    }
  `],
})
export class AnalyticsPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  feedbackTrends: FeedbackTrend[] = [];
  svgW = 500;
  svgH = 200;
  padL = 35;
  padR = 15;
  padT = 10;
  padB = 25;

  acceptancePercent = 0;
  acceptanceBar = '0';

  stats: Array<{ label: string; value: string }> = [];

  linePoints: Array<{ x: number; y: number }> = [];
  gridY: number[] = [];
  labelY: Array<{ y: number; label: string }> = [];
  labelX: Array<{ x: number; label: string }> = [];
  linePath = '';
  areaPath = '';

  constructor(private http: HttpClient, private errorService: ErrorService) {}

  ngOnInit(): void {
    this.loadData();
    interval(60000).pipe(takeUntil(this.destroy$)).subscribe(() => this.loadData());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadData(): void {
    this.http.get<any>(`${environment.apiBase}/admin/dashboard/summary`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (s) => {
        this.acceptancePercent = Math.round(s.acceptanceRate);
        this.acceptanceBar = (s.acceptanceRate / 100) * 400 + '';
        this.stats = [
          { label: 'Total Feedback', value: s.totalFeedback.toLocaleString() },
          { label: 'Avg Rating', value: s.avgFeedback.toFixed(2) },
          { label: 'Suggestions', value: s.totalSuggestions.toLocaleString() },
          { label: 'Completion Rate', value: s.totalRuns > 0 ? Math.round(s.completedRuns / s.totalRuns * 100) + '%' : '0%' },
          { label: 'Active Runs', value: s.activeRuns.toLocaleString() },
          { label: 'Failed Runs', value: s.failedRuns.toLocaleString() },
        ];
      },
      error: (err) => this.errorService.showError('Failed to load analytics', err.status),
    });

    this.http.get<FeedbackTrend[]>(`${environment.apiBase}/admin/dashboard/feedback-trends`).pipe(takeUntil(this.destroy$)).subscribe({
      next: (trends) => {
        this.feedbackTrends = trends;
        this.renderLineChart();
      },
      error: (err) => this.errorService.showError('Failed to load feedback trends', err.status),
    });
  }

  private renderLineChart(): void {
    if (!this.feedbackTrends.length) return;

    const plotW = this.svgW - this.padL - this.padR;
    const plotH = this.svgH - this.padT - this.padB;
    const maxCount = Math.max(1, ...this.feedbackTrends.map((t) => t.count));

    const points = this.feedbackTrends.map((t, i) => ({
      x: this.padL + (i / Math.max(this.feedbackTrends.length - 1, 1)) * plotW,
      y: this.padT + plotH - (t.count / maxCount) * plotH,
      count: t.count,
    }));

    this.linePoints = points;
    this.linePath = points.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
    this.areaPath = this.linePath + ' L' + points[points.length - 1].x.toFixed(1) + ' ' + (this.padT + plotH) + ' L' + points[0].x.toFixed(1) + ' ' + (this.padT + plotH) + ' Z';

    this.gridY = [0, plotH * 0.25, plotH * 0.5, plotH * 0.75, plotH].map((y) => this.padT + y);
    this.labelY = [
      { y: this.padT, label: maxCount + '' },
      { y: this.padT + plotH * 0.25, label: Math.round(maxCount * 0.75) + '' },
      { y: this.padT + plotH * 0.5, label: Math.round(maxCount * 0.5) + '' },
      { y: this.padT + plotH * 0.75, label: Math.round(maxCount * 0.25) + '' },
      { y: this.padT + plotH, label: '0' },
    ];

    const step = Math.max(1, Math.floor(this.feedbackTrends.length / 10));
    this.labelX = this.feedbackTrends
      .filter((_, i) => i % step === 0)
      .map((t, i) => ({
        x: this.padL + (i * step / Math.max(this.feedbackTrends.length - 1, 1)) * plotW,
        label: t.date.slice(5),
      }));
  }
}
