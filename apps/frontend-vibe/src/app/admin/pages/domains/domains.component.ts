import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DialogModule } from 'primeng/dialog';
import { AdminService } from '../../services/admin.service';
import { DomainDto } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-domain-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, TagModule, ButtonModule, InputTextModule, TextareaModule, DialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header">
      <h2>Domains</h2>
      <button pButton icon="pi pi-plus" label="Add Domain" (click)="showDialog()"></button>
    </div>

    <div class="desktop-table">
      <p-table [value]="domains" [loading]="loading" styleClass="p-datatable-striped">
        <ng-template pTemplate="header">
          <tr><th pSortableColumn="key">Key <p-sortIcon field="key" /></th>
            <th pSortableColumn="name">Name <p-sortIcon field="name" /></th><th>Description</th>
            <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
            <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th><th>Actions</th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-domain>
          <tr><td><code>{{ domain.key }}</code></td><td>{{ domain.name }}</td>
            <td>{{ domain.description || '-' }}</td>
            <td><p-tag [value]="domain.status" [severity]="domain.status === 'active' ? 'success' : 'secondary'" /></td>
            <td>{{ domain.createdAt | date: 'medium' }}</td>
            <td><button pButton icon="pi pi-pencil" class="p-button-text p-button-sm" (click)="editDomain(domain)"></button>
              <button pButton icon="pi pi-archive" class="p-button-text p-button-sm"
                [disabled]="domain.status === 'archived'" (click)="archiveDomain(domain)" pTooltip="Archive"></button></td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="6" class="text-center p-4">{{ loading ? 'Loading...' : 'No domains found.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <div class="mobile-cards">
      <div *ngFor="let domain of domains" class="domain-card">
        <div class="domain-card__header">
          <code>{{ domain.key }}</code>
          <p-tag [value]="domain.status" [severity]="domain.status === 'active' ? 'success' : 'secondary'" />
        </div>
        <strong>{{ domain.name }}</strong>
        <span class="domain-card__desc">{{ domain.description || '—' }}</span>
        <div class="domain-card__footer">
          <span>{{ domain.createdAt | date: 'shortDate' }}</span>
          <button pButton icon="pi pi-pencil" class="p-button-text p-button-sm" (click)="editDomain(domain)"></button>
        </div>
      </div>
      <div *ngIf="domains.length === 0 && !loading" class="empty-mobile">No domains found.</div>
    </div>

    <p-dialog [header]="editingDomain ? 'Edit Domain' : 'Add Domain'"
      [(visible)]="dialogVisible" [style]="{ width: '450px' }" [modal]="true">
      <div class="dialog-form">
        <div class="field"><label>Key</label><input pInputText [(ngModel)]="form.key" class="w-full" [disabled]="!!editingDomain" /></div>
        <div class="field"><label>Name</label><input pInputText [(ngModel)]="form.name" class="w-full" /></div>
        <div class="field"><label>Description</label><textarea pTextarea [(ngModel)]="form.description" class="w-full" rows="3"></textarea></div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="dialogVisible = false"></button>
        <button pButton [label]="editingDomain ? 'Save' : 'Create'" [loading]="saving" (click)="saveDomain()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) {
      .desktop-table { display: none; }
      .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; }
      .page-header h2 { font-size: 1.25rem; }
    }
    .domain-card {
      background: #1e1e2e; border: 1px solid #313244; border-radius: 8px;
      padding: 0.875rem 1rem; display: flex; flex-direction: column; gap: 0.375rem;
    }
    .domain-card__header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .domain-card__desc { font-size: 0.8125rem; color: #6c7086; }
    .domain-card__footer { display: flex; align-items: center; justify-content: space-between; font-size: 0.75rem; color: #6c7086; padding-top: 0.375rem; border-top: 1px solid #313244; }
    .empty-mobile { text-align: center; padding: 2rem; color: #6c7086; }
    .dialog-form { display: flex; flex-direction: column; gap: 1rem; }
    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field label { font-weight: 600; font-size: 0.85rem; color: #a6adc8; }
    .w-full { width: 100%; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
    code { background: #313244; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; }
  `],
})
export class AdminDomainListComponent implements OnInit, OnDestroy {
  domains: DomainDto[] = [];
  loading = true;
  saving = false;
  dialogVisible = false;
  editingDomain: DomainDto | null = null;
  form: Partial<DomainDto> = {};
  private subs: Subscription[] = [];

  constructor(private adminService: AdminService, private errorService: ErrorService) {}

  ngOnInit(): void { this.loadDomains(); }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  loadDomains(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.getDomains().subscribe({
        next: (data) => { this.domains = data; this.loading = false; this.errorService.setLoading(false); },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load domains', err.status); },
      }),
    );
  }

  showDialog(): void { this.editingDomain = null; this.form = { key: '', name: '', description: '' }; this.dialogVisible = true; }
  editDomain(domain: DomainDto): void { this.editingDomain = domain; this.form = { key: domain.key, name: domain.name, description: domain.description }; this.dialogVisible = true; }

  saveDomain(): void {
    this.saving = true;
    this.errorService.setLoading(true);
    if (this.editingDomain) {
      this.subs.push(
        this.adminService.updateDomain(this.editingDomain.key, { name: this.form.name, description: this.form.description }).subscribe({
          next: () => { this.saving = false; this.errorService.setLoading(false); this.dialogVisible = false; this.loadDomains(); },
          error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to save domain', err.status); },
        }),
      );
    } else {
      this.subs.push(
        this.adminService.createDomain(this.form).subscribe({
          next: () => { this.saving = false; this.errorService.setLoading(false); this.dialogVisible = false; this.loadDomains(); },
          error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to create domain', err.status); },
        }),
      );
    }
  }

  archiveDomain(domain: DomainDto): void {
    this.subs.push(
      this.adminService.updateDomain(domain.key, { status: 'archived' }).subscribe({
        next: () => this.loadDomains(),
        error: (err) => this.errorService.showError('Failed to archive domain', err.status),
      }),
    );
  }
}
