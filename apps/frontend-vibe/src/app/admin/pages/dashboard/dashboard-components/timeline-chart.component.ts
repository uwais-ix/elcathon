import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TimelineEntry } from '../dashboard.models';

@Component({
  selector: 'app-timeline-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="chart-card">
      <h3 class="chart-title">{{ title }}</h3>
      <div class="chart-container" *ngIf="data.length > 0">
        <svg [attr.viewBox]="'0 0 ' + svgWidth + ' ' + svgHeight" class="chart-svg">
          <defs>
            <linearGradient id="barGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="#1e66f5" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#1e66f5" stop-opacity="0.3"/>
            </linearGradient>
          </defs>
          <!-- grid lines -->
          <line *ngFor="let g of gridLines; let i = index"
            [attr.x1]="0" [attr.y1]="g"
            [attr.x2]="plotWidth" [attr.y2]="g"
            stroke="#ccd0da" stroke-width="0.5"/>
          <!-- bars -->
          <rect *ngFor="let b of bars; trackBy: trackBar"
            [attr.x]="b.x" [attr.y]="b.y"
            [attr.width]="b.w" [attr.height]="b.h"
            [attr.rx]="2" [attr.ry]="2"
            [attr.fill]="b.color"
            [attr.opacity]="b.opacity">
            <title>{{ b.label }}: {{ b.value }}</title>
          </rect>
          <!-- x axis labels -->
          <text *ngFor="let l of xLabels; trackBy: trackLabel"
            [attr.x]="l.x" [attr.y]="l.y"
            text-anchor="middle" fill="#8c8fa1" font-size="8">
            {{ l.label }}
          </text>
        </svg>
      </div>
      <div *ngIf="data.length === 0" class="chart-empty">No data available</div>
    </div>
  `,
  styles: [`
    .chart-card {
      background: #e6e9ef;
      border: 1px solid #ccd0da;
      border-radius: 12px;
      padding: 1.25rem;
    }
    .chart-title {
      margin: 0 0 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      color: #4c4f69;
    }
    .chart-container {
      width: 100%;
    }
    .chart-svg {
      width: 100%;
      height: auto;
    }
    .chart-empty {
      color: #8c8fa1;
      text-align: center;
      padding: 3rem 0;
    }
  `]
})
export class TimelineChartComponent implements OnChanges {
  @Input() data: TimelineEntry[] = [];
  @Input() title = 'Daily Activity';

  svgWidth = 600;
  svgHeight = 220;
  plotWidth = 560;
  plotHeight = 160;
  padding = { top: 10, right: 20, bottom: 30, left: 20 };

  bars: any[] = [];
  gridLines: number[] = [];
  xLabels: any[] = [];

  ngOnChanges(_changes: SimpleChanges): void {
    this.render();
  }

  private render(): void {
    if (!this.data.length) return;

    const max = Math.max(1, ...this.data.map((d) => Math.max(d.runsCreated, d.artifactsGenerated, d.feedbackSubmitted)));
    const plotW = this.plotWidth;
    const plotH = this.plotHeight;
    const totalBars = this.data.length * 3;
    const barGap = 2;
    const groupGap = 4;
    const groupW = (plotW - (this.data.length - 1) * groupGap) / this.data.length;
    const barW = (groupW - 2 * barGap) / 3;
    const scale = plotH / max;
    const colors = ['#1e66f5', '#40a02b', '#fe640b'];

    this.bars = [];
    this.xLabels = [];

    this.data.forEach((entry, i) => {
      const gx = i * (groupW + groupGap);
      const values = [entry.runsCreated, entry.artifactsGenerated, entry.feedbackSubmitted];
      values.forEach((v, j) => {
        const bx = gx + j * (barW + barGap);
        const bh = v * scale;
        this.bars.push({
          x: bx, y: plotH - bh, w: Math.max(barW, 1), h: Math.max(bh, 0),
          color: colors[j], opacity: 0.85,
          label: this.getLabel(j) + ': ' + v, value: v,
        });
      });
      if (this.data.length <= 31) {
        const d = entry.date.slice(5);
        this.xLabels.push({ x: gx + groupW / 2, y: plotH + 18, label: d });
      }
    });

    this.gridLines = [0, plotH * 0.25, plotH * 0.5, plotH * 0.75, plotH].map((y) => this.padding.top + y);
  }

  private getLabel(j: number): string {
    return ['Runs', 'Artifacts', 'Feedback'][j] || '';
  }

  trackBar(_i: number, item: any): string {
    return item.x + '-' + item.y;
  }

  trackLabel(_i: number, item: any): string {
    return item.label;
  }
}
