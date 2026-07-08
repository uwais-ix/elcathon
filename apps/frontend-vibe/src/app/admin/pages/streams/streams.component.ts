import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule, TableRowExpandEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { RippleModule } from 'primeng/ripple';
import { AdminService } from '../../services/admin.service';
import { StreamDto, DomainDto, StreamVersionDto } from '../../models';

@Component({
  selector: 'app-admin-stream-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TagModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    DialogModule,
    RippleModule,
  ],
  template: `
    <div class="page-header">
      <h2>Streams</h2>
      <button pButton icon="pi pi-plus" label="Add Stream" (click)="showAddDialog()"></button>
    </div>

    <p-table
      [value]="streams"
      [loading]="loading"
      [expandedRowKeys]="expandedRowKeys"
      (onRowExpand)="onRowExpand($event)"
      dataKey="key"
      styleClass="p-datatable-striped"
    >
      <ng-template pTemplate="header">
        <tr>
          <th></th>
          <th pSortableColumn="key">Key <p-sortIcon field="key" /></th>
          <th pSortableColumn="name">Name <p-sortIcon field="name" /></th>
          <th pSortableColumn="domainKey">Domain <p-sortIcon field="domainKey" /></th>
          <th pSortableColumn="version">Version <p-sortIcon field="version" /></th>
          <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
          <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-stream let-expanded="expanded">
        <tr>
          <td>
            <button
              pButton
              type="button"
              pRipple
              [pRowToggler]="stream"
              [icon]="expanded ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              class="p-button-text p-button-sm"
            ></button>
          </td>
          <td><code>{{ stream.key }}</code></td>
          <td>{{ stream.name }}</td>
          <td>{{ stream.domainKey }}</td>
          <td>{{ stream.version }}</td>
          <td>
            <p-tag
              [value]="stream.status"
              [severity]="statusSeverity(stream.status)"
            />
          </td>
          <td>{{ stream.createdAt | date: 'medium' }}</td>
        </tr>
      </ng-template>
      <ng-template pTemplate="rowexpansion" let-stream>
        <tr>
          <td colspan="7">
            <div class="expansion-content">
              <h4>Version History</h4>
              <p-table
                [value]="versionMap.get(stream.key) || []"
                [loading]="versionsLoading.has(stream.key)"
              >
                <ng-template pTemplate="header">
                  <tr>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>By</th>
                  </tr>
                </ng-template>
                <ng-template pTemplate="body" let-v>
                  <tr>
                    <td><code>{{ v.version }}</code></td>
                    <td><p-tag [value]="v.status" [severity]="statusSeverity(v.status)" /></td>
                    <td>{{ v.createdAt | date: 'medium' }}</td>
                    <td>{{ v.createdBy || '-' }}</td>
                  </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                  <tr>
                    <td colspan="4" class="text-center p-3">No versions found.</td>
                  </tr>
                </ng-template>
              </p-table>
            </div>
          </td>
        </tr>
      </ng-template>
      <ng-template pTemplate="emptymessage">
        <tr>
          <td colspan="7" class="text-center p-4">{{ loading ? 'Loading...' : 'No streams found.' }}</td>
        </tr>
      </ng-template>
    </p-table>

    <p-dialog
      header="Add Stream"
      [(visible)]="addDialogVisible"
      [style]="{ width: '450px' }"
      [modal]="true"
    >
      <div class="dialog-form">
        <div class="field">
          <label>Domain</label>
          <p-select
            [(ngModel)]="newStream.domainKey"
            [options]="domains"
            optionLabel="key"
            optionValue="key"
            class="w-full"
          />
        </div>
        <div class="field">
          <label>Key</label>
          <input pInputText [(ngModel)]="newStream.key" class="w-full" />
        </div>
        <div class="field">
          <label>Name</label>
          <input pInputText [(ngModel)]="newStream.name" class="w-full" />
        </div>
        <div class="field">
          <label>Description</label>
          <input pInputText [(ngModel)]="newStream.description" class="w-full" />
        </div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="addDialogVisible = false"></button>
        <button pButton label="Create" [loading]="saving" (click)="createStream()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [
    `
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      .page-header h2 {
        margin: 0;
        font-weight: 600;
        font-size: 1.5rem;
      }
      .expansion-content {
        padding: 1rem;
        background: #181825;
      }
      .expansion-content h4 {
        margin: 0 0 0.75rem 0;
        font-size: 0.9rem;
        color: #a6adc8;
      }
      .dialog-form {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .field label {
        font-weight: 600;
        font-size: 0.85rem;
        color: #a6adc8;
      }
      .w-full {
        width: 100%;
      }
      .text-center {
        text-align: center;
      }
      .p-4 {
        padding: 1rem;
      }
      .p-3 {
        padding: 0.75rem;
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
export class AdminStreamListComponent implements OnInit {
  streams: StreamDto[] = [];
  domains: DomainDto[] = [];
  loading = true;
  saving = false;
  addDialogVisible = false;
  expandedRowKeys: Record<string, boolean> = {};
  versionMap = new Map<string, StreamVersionDto[]>();
  versionsLoading = new Map<string, boolean>();

  newStream: Partial<StreamDto> = {};

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadStreams();
    this.adminService.getDomains().subscribe({
      next: (data) => (this.domains = data),
    });
  }

  loadStreams(): void {
    this.loading = true;
    this.adminService.getStreamsAdmin().subscribe({
      next: (data) => {
        this.streams = data;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  loadVersions(streamKey: string): void {
    if (this.versionMap.has(streamKey)) return;
    this.versionsLoading.set(streamKey, true);
    this.adminService.getStreamVersions(streamKey).subscribe({
      next: (versions) => {
        this.versionMap.set(streamKey, versions);
        this.versionsLoading.set(streamKey, false);
      },
      error: () => this.versionsLoading.set(streamKey, false),
    });
  }

  onRowExpand(event: TableRowExpandEvent): void {
    if (event.data?.key) {
      this.loadVersions(event.data.key);
    }
  }

  showAddDialog(): void {
    this.newStream = { key: '', name: '', domainKey: '', description: '' };
    this.addDialogVisible = true;
  }

  createStream(): void {
    this.saving = true;
    this.adminService.createStream(this.newStream).subscribe({
      next: () => {
        this.saving = false;
        this.addDialogVisible = false;
        this.loadStreams();
      },
      error: () => (this.saving = false),
    });
  }

  statusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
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
