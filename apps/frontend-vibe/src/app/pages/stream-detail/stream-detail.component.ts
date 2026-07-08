import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessagesModule } from 'primeng/messages';
import { ApiService, Stream } from '../../services/api.service';

@Component({
  selector: 'app-stream-detail',
  standalone: true,
  imports: [CommonModule, CardModule, ButtonModule, TagModule, MessagesModule],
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
              <p-tag
                [value]="stream.status"
                [severity]="getStatusSeverity(stream.status)"
              />
            </div>
            <div class="info-row" *ngIf="stream.description">
              <span class="info-label">Description</span>
              <span class="info-value">{{ stream.description }}</span>
            </div>
          </div>
        </p-card>

        <p-card>
          <ng-template pTemplate="title">Actions</ng-template>
          <p>
            Create a new run to process this offer stream. A run will generate
            artifacts, evaluate gates, and prepare export.
          </p>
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
        </p-card>
        <p-card *ngIf="loading">
          <p>Loading stream...</p>
        </p-card>
      </ng-template>
    </div>
  `,
  styles: [
    `
      .stream-detail {
        max-width: 800px;
        margin: 0 auto;
      }
      .stream-info {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .info-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .info-label {
        font-weight: 600;
        color: #a6adc8;
        min-width: 100px;
      }
      .info-value {
        color: #cdd6f4;
      }
      .mb-3 {
        margin-bottom: 1rem;
      }
    `,
  ],
})
export class StreamDetailComponent implements OnInit {
  stream: Stream | null = null;
  loading = true;
  creating = false;
  error: string | null = null;
  private streamKey: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.streamKey = this.route.snapshot.paramMap.get('key');
    if (this.streamKey) {
      this.api.getStream(this.streamKey).subscribe({
        next: (data) => {
          this.stream = data;
          this.loading = false;
        },
        error: (err) => {
          this.error = 'Failed to load stream.';
          this.loading = false;
        },
      });
    } else {
      this.error = 'No stream key provided.';
      this.loading = false;
    }
  }

  startRun(): void {
    if (!this.streamKey) return;
    this.creating = true;
    this.api.createRun(this.streamKey).subscribe({
      next: (run) => {
        this.creating = false;
        this.router.navigate(['/runs', run.id]);
      },
      error: () => {
        this.creating = false;
        this.error = 'Failed to create run.';
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  getStatusSeverity(
    status: string,
  ): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'warn';
      case 'draft':
        return 'info';
      case 'archived':
        return 'secondary';
      default:
        return 'info';
    }
  }
}
