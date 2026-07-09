import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';

import { ApiService, Stream, StreamRun } from '../../services/api.service';
import { ErrorService } from '../../shared/error-handling/error.service';

@Component({
  selector: 'app-stream-detail',
  standalone: true,
  imports: [CommonModule, CardModule, ButtonModule, TagModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stream-detail">
      <button
        pButton
        icon="pi pi-arrow-left"
        label="Back"
        class="p-button-text mb-3"
        (click)="goBack()"
      ></button>

      <ng-container *ngIf="!loading && stream; else loadingOrError">
        <p-card [style]="{ 'margin-bottom': '1.5rem' }">
          <ng-template pTemplate="title">{{ stream.name }}</ng-template>
          <ng-template pTemplate="subtitle">{{ stream.key }}</ng-template>
          <div class="stream-info">
            <div class="info-row">
              <span class="info-label">Domain</span>
              <span class="info-value">{{ stream.domainKey }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Version</span>
              <span class="info-value">{{ stream.version }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Status</span>
              <p-tag [value]="stream.status" [severity]="getStatusSeverity(stream.status)" />
            </div>
            <div class="info-row" *ngIf="stream.description">
              <span class="info-label">Description</span>
              <span class="info-value">{{ stream.description }}</span>
            </div>
          </div>
        </p-card>

        <p-card>
          <ng-template pTemplate="title">Actions</ng-template>
          <p>Create a new run to process this offer stream.</p>
          <button
            pButton
            icon="pi pi-play"
            label="New Run"
            [loading]="creating"
            (click)="startRun()"
          ></button>
        </p-card>
      </ng-container>

      <ng-template #loadingOrError>
        <p-card *ngIf="error">
          <p>{{ error }}</p>
          <button pButton icon="pi pi-refresh" label="Retry" class="p-button-text" (click)="ngOnInit()"></button>
        </p-card>
        <p-card *ngIf="loading"><p><i class="pi pi-spin pi-spinner"></i> Loading stream...</p></p-card>
      </ng-template>
    </div>
  `,
  styles: [`
    .stream-detail { max-width: 800px; margin: 0 auto; }
    .stream-info { display: flex; flex-direction: column; gap: 0.75rem; }
    .info-row { display: flex; align-items: center; gap: 0.75rem; }
    @media (max-width: 480px) {
      .info-row { flex-direction: column; align-items: flex-start; gap: 0.25rem; }
    }
    .info-label { font-weight: 600; color: #a6adc8; min-width: 100px; }
    .info-value { color: #cdd6f4; }
    .mb-3 { margin-bottom: 1rem; }
  `],
})
export class StreamDetailComponent implements OnInit, OnDestroy {
  stream: Stream | null = null;
  loading = true;
  creating = false;
  error: string | null = null;
  private streamKey: string | null = null;
  private subs: Subscription[] = [];

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private router: Router,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.streamKey = this.route.snapshot.paramMap.get('key');
    if (this.streamKey) {
      this.errorService.setLoading(true);
      this.subs.push(
        this.api.getStream(this.streamKey).subscribe({
          next: (data) => { this.stream = data; this.loading = false; this.errorService.setLoading(false); },
          error: (err) => { this.error = 'Failed to load stream.'; this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load stream', err.status); },
        }),
      );
    } else {
      this.error = 'No stream key provided.';
      this.loading = false;
    }
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  startRun(): void {
    if (!this.streamKey) return;
    this.creating = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.api.createRun(this.streamKey).subscribe({
        next: (run) => {
          this.creating = false;
          this.errorService.setLoading(false);
          this.router.navigate(['/runs', run.id]);
        },
        error: (err) => { this.creating = false; this.errorService.setLoading(false); this.error = 'Failed to create run.'; this.errorService.showError('Failed to create run', err.status); },
      }),
    );
  }

  goBack(): void { this.router.navigate(['/']); }

  getStatusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'active': return 'success';
      case 'inactive': return 'warn';
      case 'draft': return 'info';
      case 'archived': return 'secondary';
      default: return 'info';
    }
  }
}
