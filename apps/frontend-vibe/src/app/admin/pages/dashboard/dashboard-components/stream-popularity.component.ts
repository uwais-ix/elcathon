import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PopularStream } from '../dashboard.models';

@Component({
  selector: 'app-stream-popularity',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="popular-card">
      <h3 class="popular-title">Popular Streams</h3>
      <div class="popular-list">
        <div *ngFor="let s of streams; let i = index" class="popular-item">
          <span class="popular-rank">{{ i + 1 }}</span>
          <div class="popular-info">
            <span class="popular-name">{{ s.name }}</span>
            <span class="popular-key">{{ s.key }}</span>
          </div>
          <div class="popular-bar-wrap">
            <div class="popular-bar" [style.width.%]="barWidth(s.runCount)"></div>
          </div>
          <span class="popular-count">{{ s.runCount }}</span>
        </div>
        <div *ngIf="streams.length === 0" class="popular-empty">No stream usage data</div>
      </div>
    </div>
  `,
  styles: [`
    .popular-card {
      background: #181825;
      border: 1px solid #313244;
      border-radius: 12px;
      padding: 1.25rem;
      height: 100%;
    }
    .popular-title {
      margin: 0 0 1rem;
      font-size: 0.9rem;
      font-weight: 600;
      color: #cdd6f4;
    }
    .popular-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .popular-item {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
    .popular-rank {
      width: 20px;
      font-size: 0.75rem;
      font-weight: 700;
      color: #585b70;
      flex-shrink: 0;
    }
    .popular-info {
      flex: 0 0 140px;
      min-width: 0;
    }
    .popular-name {
      display: block;
      font-size: 0.8rem;
      color: #cdd6f4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-weight: 500;
    }
    .popular-key {
      display: block;
      font-size: 0.7rem;
      color: #585b70;
    }
    .popular-bar-wrap {
      flex: 1;
      height: 6px;
      background: #313244;
      border-radius: 3px;
      overflow: hidden;
    }
    .popular-bar {
      height: 100%;
      background: linear-gradient(90deg, #89b4fa, #b4befe);
      border-radius: 3px;
      transition: width 0.5s ease;
    }
    .popular-count {
      font-size: 0.8rem;
      font-weight: 700;
      color: #a6adc8;
      width: 30px;
      text-align: right;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }
    .popular-empty {
      color: #585b70;
      text-align: center;
      padding: 2rem 0;
      font-size: 0.85rem;
    }
  `]
})
export class StreamPopularityComponent implements OnChanges {
  @Input() streams: PopularStream[] = [];
  maxCount = 1;

  ngOnChanges(_changes: SimpleChanges): void {
    this.maxCount = Math.max(1, ...this.streams.map((s) => s.runCount));
  }

  barWidth(count: number): number {
    return (count / this.maxCount) * 100;
  }
}
