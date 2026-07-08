import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DialogModule } from 'primeng/dialog';
import { AdminService } from '../../services/admin.service';
import { DomainDto } from '../../models';

@Component({
  selector: 'app-admin-domain-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TagModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    DialogModule,
  ],
  template: `
    <div class="page-header">
      <h2>Domains</h2>
      <button pButton icon="pi pi-plus" label="Add Domain" (click)="showDialog()"></button>
    </div>

    <p-table
      [value]="domains"
      [loading]="loading"
      styleClass="p-datatable-striped"
    >
      <ng-template pTemplate="header">
        <tr>
          <th pSortableColumn="key">Key <p-sortIcon field="key" /></th>
          <th pSortableColumn="name">Name <p-sortIcon field="name" /></th>
          <th>Description</th>
          <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
          <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th>
          <th>Actions</th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-domain>
        <tr>
          <td><code>{{ domain.key }}</code></td>
          <td>{{ domain.name }}</td>
          <td>{{ domain.description || '-' }}</td>
          <td>
            <p-tag
              [value]="domain.status"
              [severity]="domain.status === 'active' ? 'success' : 'secondary'"
            />
          </td>
          <td>{{ domain.createdAt | date: 'medium' }}</td>
          <td>
            <button
              pButton
              icon="pi pi-pencil"
              class="p-button-text p-button-sm"
              (click)="editDomain(domain)"
            ></button>
            <button
              pButton
              icon="pi pi-archive"
              class="p-button-text p-button-sm"
              [disabled]="domain.status === 'archived'"
              (click)="archiveDomain(domain)"
              pTooltip="Archive"
            ></button>
          </td>
        </tr>
      </ng-template>
      <ng-template pTemplate="emptymessage">
        <tr>
          <td colspan="6" class="text-center p-4">{{ loading ? 'Loading...' : 'No domains found.' }}</td>
        </tr>
      </ng-template>
    </p-table>

    <p-dialog
      [header]="editingDomain ? 'Edit Domain' : 'Add Domain'"
      [(visible)]="dialogVisible"
      [style]="{ width: '450px' }"
      [modal]="true"
    >
      <div class="dialog-form">
        <div class="field">
          <label>Key</label>
          <input pInputText [(ngModel)]="form.key" class="w-full" [disabled]="!!editingDomain" />
        </div>
        <div class="field">
          <label>Name</label>
          <input pInputText [(ngModel)]="form.name" class="w-full" />
        </div>
        <div class="field">
          <label>Description</label>
          <textarea pTextarea [(ngModel)]="form.description" class="w-full" rows="3"></textarea>
        </div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="dialogVisible = false"></button>
        <button pButton [label]="editingDomain ? 'Save' : 'Create'" [loading]="saving" (click)="saveDomain()"></button>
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
      code {
        background: #313244;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class AdminDomainListComponent implements OnInit {
  domains: DomainDto[] = [];
  loading = true;
  saving = false;
  dialogVisible = false;
  editingDomain: DomainDto | null = null;

  form: Partial<DomainDto> = {};

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadDomains();
  }

  loadDomains(): void {
    this.loading = true;
    this.adminService.getDomains().subscribe({
      next: (data) => {
        this.domains = data;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  showDialog(): void {
    this.editingDomain = null;
    this.form = { key: '', name: '', description: '' };
    this.dialogVisible = true;
  }

  editDomain(domain: DomainDto): void {
    this.editingDomain = domain;
    this.form = { key: domain.key, name: domain.name, description: domain.description };
    this.dialogVisible = true;
  }

  saveDomain(): void {
    this.saving = true;
    if (this.editingDomain) {
      this.adminService.updateDomain(this.editingDomain.key, { name: this.form.name, description: this.form.description }).subscribe({
        next: () => {
          this.saving = false;
          this.dialogVisible = false;
          this.loadDomains();
        },
        error: () => (this.saving = false),
      });
    } else {
      this.adminService.createDomain(this.form).subscribe({
        next: () => {
          this.saving = false;
          this.dialogVisible = false;
          this.loadDomains();
        },
        error: () => (this.saving = false),
      });
    }
  }

  archiveDomain(domain: DomainDto): void {
    this.adminService.updateDomain(domain.key, { status: 'archived' }).subscribe({
      next: () => this.loadDomains(),
    });
  }
}
