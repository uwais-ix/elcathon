import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../services/admin.service';
import { AuditLogDto, AuditFilter } from '../../models';

@Component({
  selector: 'admin-audit-log',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="admin-page">
      <div class="admin-page-heading">
        <div>
          <h1>Audit Log</h1>
          <p>System activity trail — {{ totalElements }} entries</p>
        </div>
        <button class="btn btn-secondary btn-sm" (click)="exportCsv()">
          Export CSV
        </button>
      </div>

      <div class="admin-filter-bar">
        <label>Action</label>
        <select class="admin-select" [(ngModel)]="filter.action" (change)="loadPage(0)">
          <option value="">All Actions</option>
          <option value="CREATE">Create</option>
          <option value="UPDATE">Update</option>
          <option value="DELETE">Delete</option>
          <option value="LOGIN">Login</option>
        </select>
        <label>Entity</label>
        <select class="admin-select" [(ngModel)]="filter.entityType" (change)="loadPage(0)">
          <option value="">All Entities</option>
          <option value="USER">User</option>
          <option value="STREAM">Stream</option>
          <option value="RUN">Run</option>
          <option value="DOMAIN">Domain</option>
          <option value="FEEDBACK">Feedback</option>
        </select>
        <label>From</label>
        <input class="admin-input" type="date" [(ngModel)]="filter.fromDate" (change)="loadPage(0)" style="width:150px" />
        <label>To</label>
        <input class="admin-input" type="date" [(ngModel)]="filter.toDate" (change)="loadPage(0)" style="width:150px" />
      </div>

      @if (entries.length === 0) {
        <div class="card" style="text-align:center;padding:3rem">
          <p class="text-muted">No audit entries found.</p>
        </div>
      }

      <div class="card" style="padding:0;overflow:hidden">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width:140px">Timestamp</th>
                <th style="width:90px">Action</th>
                <th>Entity</th>
                <th>User</th>
                <th style="width:140px">IP</th>
                <th style="width:40px"></th>
              </tr>
            </thead>
            <tbody>
              @for (e of entries; track e.id) {
                <tr class="audit-row" (click)="toggleExpand(e.id)">
                  <td class="mono" style="font-size:0.75rem">{{ e.timestamp | date:'MMM dd, HH:mm:ss' }}</td>
                  <td><span class="action-badge" [class]="e.action.toLowerCase()">{{ e.action }}</span></td>
                  <td>
                    <span class="entity-label">{{ e.entityType }}</span>
                    <span class="mono text-muted" style="font-size:0.75rem">#{{ e.entityId }}</span>
                  </td>
                  <td>{{ e.user }}</td>
                  <td class="mono" style="font-size:0.75rem">{{ e.ip }}</td>
                  <td>
                    <span class="expand-toggle">{{ expandedId === e.id ? '▾' : '▸' }}</span>
                  </td>
                </tr>
                @if (expandedId === e.id) {
                  <tr class="audit-details-row">
                    <td colspan="6">
                      <div class="audit-details">
                        <strong style="font-size:0.75rem;color:var(--color-overlay-0);text-transform:uppercase">Details</strong>
                        <pre class="json-view">{{ formatJson(e.details) }}</pre>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-pagination">
        <button (click)="loadPage(currentPage - 1)" [disabled]="currentPage === 0">Prev</button>
        @for (p of pageNumbers; track p) {
          <button
            (click)="loadPage(p - 1)"
            [class.active]="currentPage === p - 1"
          >{{ p }}</button>
        }
        <button (click)="loadPage(currentPage + 1)" [disabled]="currentPage >= totalPages - 1">Next</button>
        <span class="page-info">Page {{ currentPage + 1 }} of {{ totalPages || 1 }}</span>
      </div>
    </div>
  `,
  styles: [`
    .audit-row {
      cursor: pointer;
      transition: background var(--transition-fast);
    }
    .audit-row:hover {
      background: var(--color-surface-2);
    }
    .entity-label {
      font-weight: 500;
    }
    .expand-toggle {
      color: var(--color-overlay-0);
      font-size: 0.75rem;
    }
    .audit-details-row td {
      padding: 0;
      background: var(--color-surface-0);
    }
    .audit-details {
      padding: 1rem;
    }
    .json-view {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      line-height: 1.6;
      color: var(--color-subtext);
      background: var(--color-crust);
      border-radius: var(--radius-sm);
      padding: 0.75rem;
      margin-top: 0.375rem;
      overflow-x: auto;
      max-height: 300px;
      overflow-y: auto;
      white-space: pre-wrap;
    }
  `],
})
export class AdminAuditLogComponent implements OnInit {
  private admin = inject(AdminService);

  entries: AuditLogDto[] = [];
  currentPage = 0;
  totalPages = 0;
  totalElements = 0;
  pageSize = 20;
  expandedId: number | null = null;

  filter: AuditFilter = { page: 0, size: 20, action: '', entityType: '', fromDate: '', toDate: '' };

  get pageNumbers(): number[] {
    const total = Math.min(this.totalPages, 10);
    const start = Math.max(0, this.currentPage - 4);
    return Array.from({ length: total }, (_, i) => i + 1 + start).filter((p) => p <= this.totalPages);
  }

  ngOnInit() {
    this.loadPage(0);
  }

  loadPage(page: number) {
    this.currentPage = page;
    this.filter.page = page;
    this.filter.size = this.pageSize;
    this.admin.getAuditLogs(this.filter).subscribe((result) => {
      this.entries = result.content;
      this.totalPages = result.totalPages;
      this.totalElements = result.totalElements;
    });
  }

  toggleExpand(id: number) {
    this.expandedId = this.expandedId === id ? null : id;
  }

  formatJson(details: Record<string, unknown> | null | undefined): string {
    if (!details) return '—';
    try {
      return JSON.stringify(details, null, 2);
    } catch {
      return String(details);
    }
  }

  exportCsv() {
    const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'User', 'IP'];
    const rows = this.entries.map((e) => [
      e.timestamp,
      e.action,
      e.entityType,
      e.entityId,
      e.user,
      e.ip,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    console.log('Audit CSV export:\n', csv);
  }
}
