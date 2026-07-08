import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { MultiSelectModule } from 'primeng/multiselect';
import { AdminService } from '../../services/admin.service';
import { PaginatedResult, AuditLogDto } from '../../models';

@Component({
  selector: 'app-admin-audit-log',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TagModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    MultiSelectModule,
  ],
  template: `
    <div class="page-header">
      <h2>Audit Log</h2>
    </div>

    <div class="filter-bar">
      <div class="filter-group">
        <label>Date Range</label>
        <p-datepicker
          [(ngModel)]="dateRange"
          selectionMode="range"
          [readonlyInput]="true"
          class="date-picker"
        />
      </div>
      <div class="filter-group">
        <label>Action</label>
        <p-multiselect
          [(ngModel)]="selectedActions"
          [options]="actionOptions"
          placeholder="All actions"
          class="filter-select"
        />
      </div>
      <div class="filter-group">
        <label>Entity Type</label>
        <input pInputText [(ngModel)]="entityType" placeholder="e.g. user" class="filter-input" />
      </div>
      <div class="filter-group">
        <label>User ID</label>
        <input pInputText [(ngModel)]="userId" placeholder="User ID" class="filter-input" />
      </div>
      <button pButton label="Search" icon="pi pi-search" (click)="applyFilters()"></button>
      <button pButton label="Clear" class="p-button-text" (click)="clearFilters()"></button>
    </div>

    <p-table
      [value]="logs"
      [loading]="loading"
      [paginator]="true"
      [rows]="20"
      [rowsPerPageOptions]="[10, 20, 50]"
      [totalRecords]="totalRecords"
      [lazy]="true"
      (onPage)="onPageChange($event)"
      [expandedRowKeys]="expandedRowKeys"
      (onRowExpand)="onRowExpand($event)"
      (onRowCollapse)="onRowCollapse($event)"
      dataKey="id"
      styleClass="p-datatable-striped"
    >
      <ng-template pTemplate="header">
        <tr>
          <th></th>
          <th pSortableColumn="timestamp">Timestamp <p-sortIcon field="timestamp" /></th>
          <th pSortableColumn="action">Action <p-sortIcon field="action" /></th>
          <th pSortableColumn="entityType">Entity Type <p-sortIcon field="entityType" /></th>
          <th pSortableColumn="entityId">Entity ID <p-sortIcon field="entityId" /></th>
          <th pSortableColumn="username">User <p-sortIcon field="username" /></th>
          <th pSortableColumn="ipAddress">IP <p-sortIcon field="ipAddress" /></th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-log>
        <tr>
          <td>
            <button
              pButton
              type="button"
              [pRowToggler]="log"
              [icon]="expandedRowKeys[log.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              class="p-button-text p-button-sm"
            ></button>
          </td>
          <td>{{ log.timestamp | date: 'medium' }}</td>
          <td><p-tag [value]="log.action" [severity]="actionSeverity(log.action)" /></td>
          <td>{{ log.entityType }}</td>
          <td><code>{{ log.entityId }}</code></td>
          <td>{{ log.username || '-' }}</td>
          <td>{{ log.ipAddress || '-' }}</td>
        </tr>
      </ng-template>
      <ng-template pTemplate="rowexpansion" let-log>
        <tr>
          <td colspan="7">
            <div class="expansion-detail">
              <pre class="json-detail">{{ log.details | json }}</pre>
            </div>
          </td>
        </tr>
      </ng-template>
      <ng-template pTemplate="emptymessage">
        <tr>
          <td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No audit entries found.' }}</td>
        </tr>
      </ng-template>
    </p-table>
  `,
  styles: [
    `
      .page-header {
        margin-bottom: 1rem;
      }
      .page-header h2 {
        margin: 0;
        font-weight: 600;
        font-size: 1.5rem;
      }
      .filter-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: flex-end;
        margin-bottom: 1rem;
        padding: 1rem;
        background: #181825;
        border-radius: 8px;
        border: 1px solid #313244;
      }
      .filter-group {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .filter-group label {
        font-size: 0.75rem;
        font-weight: 600;
        color: #6c7086;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .filter-input {
        width: 160px;
      }
      .filter-select {
        width: 200px;
      }
      .date-picker {
        width: 260px;
      }
      .expansion-detail {
        padding: 1rem;
        background: #11111b;
      }
      .json-detail {
        margin: 0;
        font-size: 0.8rem;
        color: #a6adc8;
        white-space: pre-wrap;
        word-break: break-all;
        max-height: 300px;
        overflow-y: auto;
      }
      .text-center {
        text-align: center;
      }
      .p-4 {
        padding: 1rem;
      }
      code {
        background: #313244;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class AdminAuditLogComponent implements OnInit {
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

  actionOptions = [
    { label: 'CREATE', value: 'CREATE' },
    { label: 'UPDATE', value: 'UPDATE' },
    { label: 'DELETE', value: 'DELETE' },
    { label: 'LOGIN', value: 'LOGIN' },
    { label: 'EXPORT', value: 'EXPORT' },
  ];

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.loading = true;
    const params: Record<string, string | number> = {
      page: this.page,
      size: this.size,
    };
    if (this.dateRange?.[0]) params['from'] = this.dateRange[0].toISOString();
    if (this.dateRange?.[1]) params['to'] = this.dateRange[1].toISOString();
    if (this.selectedActions.length) params['action'] = this.selectedActions.join(',');
    if (this.entityType.trim()) params['entityType'] = this.entityType.trim();
    if (this.userId.trim()) params['userId'] = this.userId.trim();

    this.adminService.getAuditLogs(params).subscribe({
      next: (res: PaginatedResult<AuditLogDto>) => {
        this.logs = res.content;
        this.totalRecords = res.totalElements;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  onPageChange(event: any): void {
    this.page = event.first / event.rows;
    this.size = event.rows;
    this.loadLogs();
  }

  applyFilters(): void {
    this.page = 0;
    this.loadLogs();
  }

  clearFilters(): void {
    this.dateRange = null;
    this.selectedActions = [];
    this.entityType = '';
    this.userId = '';
    this.page = 0;
    this.loadLogs();
  }

  onRowExpand(event: any): void {
    this.expandedRowKeys = { ...this.expandedRowKeys, [event.data.id]: true };
  }

  onRowCollapse(event: any): void {
    const keys = { ...this.expandedRowKeys };
    delete keys[event.data.id];
    this.expandedRowKeys = keys;
  }

  actionSeverity(action: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (action) {
      case 'CREATE':
        return 'success';
      case 'UPDATE':
        return 'info';
      case 'DELETE':
        return 'danger';
      case 'LOGIN':
        return 'warn';
      default:
        return 'secondary';
    }
  }
}
