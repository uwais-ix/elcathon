import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { FileUploadModule } from 'primeng/fileupload';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { AdminService } from '../../services/admin.service';
import { TrainingDataDto } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-training',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TagModule, ButtonModule, CardModule, FileUploadModule, ToastModule],
  providers: [MessageService],
  template: `
    <div class="page-header"><h2>Training Data</h2></div>

    <div class="upload-section">
      <p-card><ng-template pTemplate="title">Upload Training Data</ng-template>
        <p-fileUpload name="file" url="" (onSelect)="onUpload($event)" [multiple]="false" accept=".json" [auto]="false" chooseLabel="Select JSON File">
          <ng-template pTemplate="empty"><p>Drag and drop a JSON training data file here.</p></ng-template>
        </p-fileUpload>
      </p-card>
    </div>

    <div class="stats-row" *ngIf="skillStats.length">
      <p-card *ngFor="let stat of skillStats"><div class="stat-card">
        <span class="stat-value">{{ stat.count }}</span>
        <span class="stat-label">{{ stat.skillId }}</span>
        <span class="stat-sub" *ngIf="stat.approvalRate !== undefined">{{ stat.approvalRate }}% approved</span>
      </div></p-card>
    </div>

    <div class="desktop-table">
      <p-table [value]="trainingData" [loading]="loading" styleClass="p-datatable-striped" dataKey="id">
        <ng-template pTemplate="header">
          <tr><th pSortableColumn="skillId">Skill ID <p-sortIcon field="skillId" /></th>
            <th pSortableColumn="version">Version <p-sortIcon field="version" /></th>
            <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
            <th pSortableColumn="createdAt">Date <p-sortIcon field="createdAt" /></th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-item>
          <tr><td><code>{{ item.skillId }}</code></td><td>{{ item.version }}</td>
            <td><p-tag [value]="item.status" [severity]="statusSeverity(item.status)" /></td>
            <td>{{ item.createdAt | date: 'medium' }}</td></tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="4" class="text-center p-4">{{ loading ? 'Loading...' : 'No training data.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <div class="mobile-cards">
      <div *ngFor="let item of trainingData" class="training-card">
        <div class="training-card__header">
          <code>{{ item.skillId }}</code>
          <p-tag [value]="item.status" [severity]="statusSeverity(item.status)" />
        </div>
        <div class="training-card__meta">
          <span>v{{ item.version }}</span>
          <span>{{ item.createdAt | date: 'short' }}</span>
        </div>
      </div>
      <div *ngIf="trainingData.length === 0 && !loading" class="empty-mobile">No training data.</div>
      <div *ngIf="loading" class="empty-mobile">Loading...</div>
    </div>

    <p-toast />
  `,
  styles: [`
    .page-header { margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .upload-section { margin-bottom: 1.5rem; max-width: 500px; }
    .stats-row { display: flex; gap: 1rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
    .stat-card { display: flex; flex-direction: column; gap: 0.25rem; }
    .stat-value { font-size: 1.5rem; font-weight: 700; color: #cdd6f4; }
    .stat-label { font-size: 0.8rem; color: #89b4fa; text-transform: uppercase; letter-spacing: 0.03em; }
    .stat-sub { font-size: 0.75rem; color: #a6e3a1; }
    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) { .desktop-table { display: none; } .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; } .page-header h2 { font-size: 1.25rem; } .stats-row { flex-direction: column; } }
    .training-card { background: #1e1e2e; border: 1px solid #313244; border-radius: 8px; padding: 0.75rem 1rem; display: flex; flex-direction: column; gap: 0.375rem; }
    .training-card__header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .training-card__meta { display: flex; align-items: center; gap: 0.75rem; font-size: 0.75rem; color: #6c7086; }
    .empty-mobile { text-align: center; padding: 2rem; color: #6c7086; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
    code { background: #313244; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; }
  `],
})
export class AdminTrainingComponent implements OnInit, OnDestroy {
  trainingData: TrainingDataDto[] = [];
  loading = true;
  uploadedFile: File | null = null;
  private subs: Subscription[] = [];

  constructor(
    private adminService: AdminService,
    private messageService: MessageService,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void { this.loadTraining(); }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  get skillStats(): { skillId: string; count: number; approvalRate?: number }[] {
    const map = new Map<string, { total: number; approved: number }>();
    for (const item of this.trainingData) {
      const entry = map.get(item.skillId) || { total: 0, approved: 0 };
      entry.total++; if (item.status === 'approved') entry.approved++;
      map.set(item.skillId, entry);
    }
    return Array.from(map.entries()).map(([skillId, stats]) => ({ skillId, count: stats.total, approvalRate: Math.round((stats.approved / stats.total) * 100) }));
  }

  loadTraining(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.getTrainingData().subscribe({
        next: (res) => { this.trainingData = res.content; this.loading = false; this.errorService.setLoading(false); },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load training data' }); this.errorService.showError('Failed to load training data', err.status); },
      }),
    );
  }

  onUpload(event: any): void {
    this.uploadedFile = event.files?.[0] || null;
    if (this.uploadedFile) {
      const formData = new FormData();
      formData.append('file', this.uploadedFile);
      this.errorService.setLoading(true);
      this.subs.push(
        this.adminService.uploadTrainingData(formData).subscribe({
          next: () => { this.errorService.setLoading(false); this.messageService.add({ severity: 'success', summary: 'Uploaded', detail: 'Training data uploaded.' }); this.loadTraining(); },
          error: (err) => { this.errorService.setLoading(false); this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Upload failed.' }); this.errorService.showError('Upload failed', err.status); },
        }),
      );
    }
  }

  statusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) { case 'approved': return 'success'; case 'rejected': return 'danger'; case 'pending': return 'warn'; case 'draft': return 'info'; default: return 'info'; }
  }
}
