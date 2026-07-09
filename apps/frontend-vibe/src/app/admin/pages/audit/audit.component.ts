import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { MultiSelectModule } from 'primeng/multiselect';
import { AdminService } from '../../services/admin.service';
import { PaginatedResult, AuditLogDto } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-audit-log',
  standalone: true,
  imports: [
    CommonModule, FormsModule, TableModule, TagModule, ButtonModule,
    InputTextModule, SelectModule, DatePickerModule, MultiSelectModule,
  ],
  template: `
    <div class="page-header"><h2>Audit Log</h2></div>

    <div class="filter-bar">
      <div class="filter-group"><label>Date Range</label>
        <p-datepicker [(ngModel)]="dateRange" selectionMode="range" [readonlyInput]="true" class="date-picker" /></div>
      <div class="filter-group"><label>Action</label>
        <p-multiselect [(ngModel)]="selectedActions" [options]="actionOptions" placeholder="All actions" class="filter-select" /></div>
      <div class="filter-group"><label>Entity</label>
        <input pInputText [(ngModel)]="entityType" placeholder="e.g. user" class="filter-input" /></div>
      <div class="filter-group"><label>User ID</label>
        <input pInputText [(ngModel)]="userId" placeholder="User ID" class="filter-input" /></div>
      <button pButton label="Search" icon="pi pi-search" (click)="applyFilters()"></button>
      <button pButton label="Clear" class="p-button-text" (click)="clearFilters()"></button>
    </div>

    <div class="desktop-table">
      <p-table [value]="logs" [loading]="loading" [paginator]="true" [rows]="20"
        [rowsPerPageOptions]="[10, 20, 50]" [totalRecords]="totalRecords" [lazy]="true"
        (onPage)="onPageChange($event)" [expandedRowKeys]="expandedRowKeys"
        (onRowExpand)="onRowExpand($event)" (onRowCollapse)="onRowCollapse($event)" dataKey="id"
        styleClass="p-datatable-striped">
        <ng-template pTemplate="header">
          <tr><th></th><th pSortableColumn="timestamp">Time <p-sortIcon field="timestamp" /></th>
            <th pSortableColumn="action">Action <p-sortIcon field="action" /></th>
            <th pSortableColumn="entityType">Entity <p-sortIcon field="entityType" /></th>
            <th pSortableColumn="entityId">ID <p-sortIcon field="entityId" /></th>
            <th pSortableColumn="username">User <p-sortIcon field="username" /></th>
            <th pSortableColumn="ipAddress">IP <p-sortIcon field="ipAddress" /></th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-log>
          <tr><td><button pButton type="button" [pRowToggler]="log"
            [icon]="expandedRowKeys[log.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
            class="p-button-text p-button-sm"></button></td>
            <td>{{ log.timestamp | date: 'medium' }}</td>
            <td><p-tag [value]="log.action" [severity]="actionSeverity(log.action)" /></td>
            <td>{{ log.entityType }}</td><td><code>{{ log.entityId }}</code></td>
            <td>{{ log.userId || '-' }}</td><td>{{ log.ipAddress || '-' }}</td></tr>
        </ng-template>
        <ng-template pTemplate="rowexpansion" let-log>
          <tr><td colspan="7"><div class="expansion-detail"><pre class="json-detail">{{ log.details | json }}</pre></div></td></tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No entries found.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <!-- Mobile cards -->
    <div class="mobile-cards">
      <div *ngFor="let log of logs" class="audit-card" (click)="toggleExpand(log)">
        <div class="audit-card__header">
          <p-tag [value]="log.action" [severity]="actionSeverity(log.action)" />
          <span class="audit-card__time">{{ log.timestamp | date: 'short' }}</span>
        </div>
        <div class="audit-card__body">
          <span class="audit-card__entity"><code>{{ log.entityType }}</code> #{{ log.entityId }}</span>
          <span class="audit-card__user">{{ log.userId || '-' }}</span>
        </div>
        <div class="audit-card__detail" *ngIf="expandedRowKeys[log.id]">
          <pre class="json-detail">{{ log.details | json }}</pre>
        </div>
      </div>
      <div *ngIf="logs.length === 0 && !loading" class="empty-mobile">No audit entries found.</div>
      <div *ngIf="loading" class="empty-mobile">Loading...</div>
    </div>
  `,
  styles: [`
    .page-header { margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .filter-bar {
      display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end;
      margin-bottom: 1rem; padding: 1rem; background: #181825;
      border-radius: 8px; border: 1px solid #313244;
    }
    .filter-group { display: flex; flex-direction: column; gap: 0.25rem; }
    .filter-group label { font-size: 0.75rem; font-weight: 600; color: #6c7086; text-transform: uppercase; letter-spacing: 0.03em; }
    .filter-input { width: 160px; }
    .filter-select { width: 200px; max-width: 100%; }
    .date-picker { width: 260px; max-width: 100%; }
    .expansion-detail { padding: 1rem; background: #11111b; }
    .json-detail { margin: 0; font-size: 0.8rem; color: #a6adc8; white-space: pre-wrap; word-break: break-all; max-height: 300px; overflow-y: auto; }

    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) {
      .desktop-table { display: none; }
      .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; }
      .page-header h2 { font-size: 1.25rem; }
      .filter-bar { flex-direction: column; }
      .filter-input, .filter-select, .date-picker { width: 100%; }
    }
    .audit-card {
      background: #1e1e2e; border: 1px solid #313244; border-radius: 8px;
      padding: 0.75rem 1rem; cursor: pointer;
      display: flex; flex-direction: column; gap: 0.375rem;
    }
    .audit-card:hover { border-color: #89b4fa; }
    .audit-card__header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .audit-card__time { font-size: 0.75rem; color: #6c7086; }
    .audit-card__body { display: flex; align-items: center; gap: 0.75rem; font-size: 0.8125rem; color: #a6adc8; }
    .audit-card__detail { margin-top: 0.375rem; padding-top: 0.375rem; border-top: 1px solid #313244; }
    .empty-mobile { text-align: center; padding: 2rem; color: #6c7086; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
    code { background: #313244; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; }
  `],
})
export class AdminAuditLogComponent implements OnInit, OnDestroy {
  logs: AuditLogDto[] = [];
  loading = true;
  totalRecords = 0;
  page = 0;
  size = 20;
  expandedRowKeys: Record<string, boolean> = {};
  dateRange: Date[] | null = null;
  selectedActions: string[] = [];
  entityType = '';
  userId = '';
  private subs: Subscription[] = [];

  actionOptions = [
    { label: 'CREATE', value: 'CREATE' }, { label: 'UPDATE', value: 'UPDATE' },
    { label: 'DELETE', value: 'DELETE' }, { label: 'LOGIN', value: 'LOGIN' }, { label: 'EXPORT', value: 'EXPORT' },
  ];

  constructor(private adminService: AdminService, private errorService: ErrorService) {}

  ngOnInit(): void { this.loadLogs(); }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  loadLogs(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    const params: Record<string, string | number> = { page: this.page, size: this.size };
    if (this.dateRange?.[0]) params['from'] = this.dateRange[0].toISOString();
    if (this.dateRange?.[1]) params['to'] = this.dateRange[1].toISOString();
    if (this.selectedActions.length) params['action'] = this.selectedActions.join(',');
    if (this.entityType.trim()) params['entityType'] = this.entityType.trim();
    if (this.userId.trim()) params['userId'] = this.userId.trim();
    this.subs.push(
      this.adminService.getAuditLogs(params).subscribe({
        next: (res: PaginatedResult<AuditLogDto>) => { this.logs = res.content; this.totalRecords = res.totalElements; this.loading = false; this.errorService.setLoading(false); },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load audit logs', err.status); },
      }),
    );
  }

  onPageChange(event: any): void { this.page = event.first / event.rows; this.size = event.rows; this.loadLogs(); }
  applyFilters(): void { this.page = 0; this.loadLogs(); }
  clearFilters(): void { this.dateRange = null; this.selectedActions = []; this.entityType = ''; this.userId = ''; this.page = 0; this.loadLogs(); }

  toggleExpand(log: AuditLogDto): void {
    if (this.expandedRowKeys[log.id]) {
      const keys = { ...this.expandedRowKeys }; delete keys[log.id]; this.expandedRowKeys = keys;
    } else {
      this.expandedRowKeys = { ...this.expandedRowKeys, [log.id]: true };
    }
  }

  onRowExpand(event: any): void { this.expandedRowKeys = { ...this.expandedRowKeys, [event.data.id]: true }; }
  onRowCollapse(event: any): void { const keys = { ...this.expandedRowKeys }; delete keys[event.data.id]; this.expandedRowKeys = keys; }

  actionSeverity(action: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (action) { case 'CREATE': return 'success'; case 'UPDATE': return 'info'; case 'DELETE': return 'danger'; case 'LOGIN': return 'warn'; default: return 'secondary'; }
  }
}
