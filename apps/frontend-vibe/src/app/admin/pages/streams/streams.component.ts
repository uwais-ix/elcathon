import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TableModule, TableRowExpandEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { RippleModule } from 'primeng/ripple';
import { AdminService } from '../../services/admin.service';
import { StreamDto, DomainDto, StreamVersionDto } from '../../models';
import { trackById } from '../../../shared/performance/track-by';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-stream-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TagModule, ButtonModule, InputTextModule, SelectModule, DialogModule, RippleModule],
  template: `
    <div class="page-header">
      <h2>Streams</h2>
      <button pButton icon="pi pi-plus" label="Add Stream" (click)="showAddDialog()"></button>
    </div>

    <div class="desktop-table">
      <p-table [value]="streams" [loading]="loading" [expandedRowKeys]="expandedRowKeys"
        (onRowExpand)="onRowExpand($event)" dataKey="key" styleClass="p-datatable-striped">
        <ng-template pTemplate="header">
          <tr><th></th><th pSortableColumn="key">Key <p-sortIcon field="key" /></th>
            <th pSortableColumn="name">Name <p-sortIcon field="name" /></th>
            <th pSortableColumn="domainKey">Domain <p-sortIcon field="domainKey" /></th>
            <th pSortableColumn="version">Version <p-sortIcon field="version" /></th>
            <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
            <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-stream let-expanded="expanded">
          <tr><td><button pButton type="button" pRipple [pRowToggler]="stream"
            [icon]="expanded ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
            class="p-button-text p-button-sm"></button></td>
            <td><code>{{ stream.key }}</code></td><td>{{ stream.name }}</td>
            <td>{{ stream.domainKey }}</td><td>{{ stream.version }}</td>
            <td><p-tag [value]="stream.status" [severity]="statusSeverity(stream.status)" /></td>
            <td>{{ stream.createdAt | date: 'medium' }}</td></tr>
        </ng-template>
        <ng-template pTemplate="rowexpansion" let-stream>
          <tr><td colspan="7"><div class="expansion-content"><h4>Version History</h4>
            <p-table [value]="versionMap.get(stream.key) || []" [loading]="versionsLoading.has(stream.key)">
              <ng-template pTemplate="header"><tr><th>Version</th><th>Status</th><th>Created</th><th>By</th></tr></ng-template>
              <ng-template pTemplate="body" let-v>
                <tr><td><code>{{ v.version }}</code></td><td><p-tag [value]="v.status" [severity]="statusSeverity(v.status)" /></td>
                  <td>{{ v.createdAt | date: 'medium' }}</td><td>{{ v.createdBy || '-' }}</td></tr>
              </ng-template>
              <ng-template pTemplate="emptymessage"><tr><td colspan="4" class="text-center p-3">No versions.</td></tr></ng-template>
            </p-table></div></td></tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No streams found.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <div class="mobile-cards">
      <div *ngFor="let stream of streams" class="stream-card" (click)="toggleExpand(stream)">
        <div class="stream-card__header">
          <span class="stream-card__name">{{ stream.name }}</span>
          <p-tag [value]="stream.status" [severity]="statusSeverity(stream.status)" />
        </div>
        <div class="stream-card__meta">
          <code>{{ stream.key }}</code>
          <span>{{ stream.domainKey }}</span>
          <span>v{{ stream.version }}</span>
        </div>
        <div class="stream-card__expand" *ngIf="expandedRowKeys[stream.key]">
          <div *ngFor="let v of versionMap.get(stream.key) || []" class="version-row">
            <code>{{ v.version }}</code>
            <p-tag [value]="v.status" [severity]="statusSeverity(v.status)" />
            <span>{{ v.createdAt | date: 'short' }}</span>
          </div>
        </div>
      </div>
      <div *ngIf="streams.length === 0 && !loading" class="empty-mobile">No streams found.</div>
      <div *ngIf="loading" class="empty-mobile">Loading...</div>
    </div>

    <p-dialog header="Add Stream" [(visible)]="addDialogVisible" [style]="{ width: '450px' }" [modal]="true">
      <div class="dialog-form">
        <div class="field"><label>Domain</label>
          <p-select [(ngModel)]="newStream.domainKey" [options]="domains" optionLabel="key" optionValue="key" class="w-full" /></div>
        <div class="field"><label>Key</label><input pInputText [(ngModel)]="newStream.key" class="w-full" /></div>
        <div class="field"><label>Name</label><input pInputText [(ngModel)]="newStream.name" class="w-full" /></div>
        <div class="field"><label>Description</label><input pInputText [(ngModel)]="newStream.description" class="w-full" /></div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="addDialogVisible = false"></button>
        <button pButton label="Create" [loading]="saving" (click)="createStream()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .expansion-content { padding: 1rem; background: #181825; }
    .expansion-content h4 { margin: 0 0 0.75rem; font-size: 0.9rem; color: #a6adc8; }
    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) {
      .desktop-table { display: none; }
      .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; }
      .page-header h2 { font-size: 1.25rem; }
    }
    .stream-card { background: #1e1e2e; border: 1px solid #313244; border-radius: 8px; padding: 0.875rem 1rem; cursor: pointer; display: flex; flex-direction: column; gap: 0.375rem; }
    .stream-card:hover { border-color: #89b4fa; }
    .stream-card__header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .stream-card__name { font-weight: 600; font-size: 0.9375rem; color: #cdd6f4; }
    .stream-card__meta { display: flex; align-items: center; gap: 0.75rem; font-size: 0.75rem; color: #6c7086; }
    .stream-card__expand { margin-top: 0.375rem; padding-top: 0.375rem; border-top: 1px solid #313244; }
    .version-row { display: flex; align-items: center; gap: 0.75rem; font-size: 0.75rem; padding: 0.25rem 0; color: #a6adc8; }
    .empty-mobile { text-align: center; padding: 2rem; color: #6c7086; }
    .dialog-form { display: flex; flex-direction: column; gap: 1rem; }
    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field label { font-weight: 600; font-size: 0.85rem; color: #a6adc8; }
    .w-full { width: 100%; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
    .p-3 { padding: 0.75rem; }
    code { background: #313244; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; }
  `],
})
export class AdminStreamListComponent implements OnInit, OnDestroy {
  streams: StreamDto[] = [];
  domains: DomainDto[] = [];
  loading = true;
  saving = false;
  addDialogVisible = false;
  expandedRowKeys: Record<string, boolean> = {};
  versionMap = new Map<string, StreamVersionDto[]>();
  versionsLoading = new Map<string, boolean>();
  newStream: Partial<StreamDto> = {};
  private subs: Subscription[] = [];

  constructor(private adminService: AdminService, private errorService: ErrorService) {}

  ngOnInit(): void {
    this.loadStreams();
    this.subs.push(
      this.adminService.getDomains().subscribe({
        next: (data) => (this.domains = data),
        error: (err) => this.errorService.showError('Failed to load domains', err.status),
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  loadStreams(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.getStreamsAdmin().subscribe({
        next: (data) => { this.streams = data; this.loading = false; this.errorService.setLoading(false); },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load streams', err.status); },
      }),
    );
  }

  loadVersions(streamKey: string): void {
    if (this.versionMap.has(streamKey)) return;
    this.versionsLoading.set(streamKey, true);
    this.subs.push(
      this.adminService.getStreamVersions(streamKey).subscribe({
        next: (versions) => { this.versionMap.set(streamKey, versions); this.versionsLoading.set(streamKey, false); },
        error: (err) => { this.versionsLoading.set(streamKey, false); this.errorService.showError('Failed to load versions', err.status); },
      }),
    );
  }

  onRowExpand(event: TableRowExpandEvent): void { if (event.data?.key) this.loadVersions(event.data.key); }

  toggleExpand(stream: StreamDto): void {
    if (this.expandedRowKeys[stream.key]) { const k = { ...this.expandedRowKeys }; delete k[stream.key]; this.expandedRowKeys = k; }
    else { this.expandedRowKeys = { ...this.expandedRowKeys, [stream.key]: true }; this.loadVersions(stream.key); }
  }

  showAddDialog(): void { this.newStream = { key: '', name: '', domainKey: '', description: '' }; this.addDialogVisible = true; }

  createStream(): void {
    this.saving = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.createStream(this.newStream).subscribe({
        next: () => { this.saving = false; this.errorService.setLoading(false); this.addDialogVisible = false; this.loadStreams(); },
        error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to create stream', err.status); },
      }),
    );
  }

  statusSeverity(status: string | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) { case 'active': return 'success'; case 'inactive': return 'warn'; case 'draft': return 'info'; case 'archived': return 'secondary'; default: return 'info'; }
  }
}
