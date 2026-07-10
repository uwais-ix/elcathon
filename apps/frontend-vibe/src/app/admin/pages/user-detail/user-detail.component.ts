import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { AdminService } from '../../services/admin.service';
import { UserDto, UpdateUserRequest, AuditLogDto } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-user-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, CardModule, ButtonModule, TagModule, InputTextModule, SelectModule, ToggleSwitchModule, TableModule, DialogModule],
  template: `
    <button pButton icon="pi pi-arrow-left" label="Back to Users" class="p-button-text mb-3" (click)="goBack()"></button>

    <ng-container *ngIf="!loading && user; else loadingOrError">
      <div class="detail-grid">
        <p-card><ng-template pTemplate="title">User Details</ng-template>
          <ng-template pTemplate="subtitle">{{ user.username }}</ng-template>
          <div class="detail-form">
            <div class="field"><label>Username</label><input pInputText [value]="user.username" disabled class="w-full" /></div>
            <div class="field"><label>Email</label><input pInputText [(ngModel)]="editForm.email" class="w-full" /></div>
            <div class="field"><label>Role</label>
              <p-select [(ngModel)]="editForm.role" [options]="roleOptions" optionLabel="label" optionValue="value" class="w-full" /></div>
            <div class="field"><label>Active</label><p-toggleswitch [(ngModel)]="editForm.active" /></div>
            <div class="form-actions">
              <button pButton label="Save Changes" [loading]="saving" (click)="saveUser()"></button>
              <button pButton label="Deactivate" severity="danger" class="p-button-outlined"
                [disabled]="!editForm.active" (click)="showDeactivate = true"></button>
            </div>
          </div>
        </p-card>

        <p-card><ng-template pTemplate="title">Audit Trail</ng-template>
          <div class="table-scroll">
            <p-table [value]="auditLogs" [loading]="auditLoading" styleClass="p-datatable-striped">
              <ng-template pTemplate="header"><tr><th>Time</th><th>Action</th><th>IP</th></tr></ng-template>
              <ng-template pTemplate="body" let-log>
                <tr><td>{{ log.timestamp | date: 'medium' }}</td>
                  <td><p-tag [value]="log.action" severity="info" /></td>
                  <td>{{ log.ipAddress || '-' }}</td></tr>
              </ng-template>
              <ng-template pTemplate="emptymessage"><tr><td colspan="3" class="text-center p-4">No entries.</td></tr></ng-template>
            </p-table>
          </div>
        </p-card>
      </div>
    </ng-container>

    <ng-template #loadingOrError>
      <p-card *ngIf="error"><p>{{ error }}</p></p-card>
      <p-card *ngIf="loading"><p>Loading user...</p></p-card>
    </ng-template>

    <p-dialog header="Confirm Deactivation" [(visible)]="showDeactivate" [style]="{ width: '400px' }" [modal]="true">
      <p>This will deactivate <strong>{{ user?.username }}</strong>.</p>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="showDeactivate = false"></button>
        <button pButton label="Deactivate" severity="danger" [loading]="saving" (click)="doDeactivate()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .detail-grid { max-width: 900px; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 768px) { .detail-grid { grid-template-columns: 1fr; } }
    .detail-form { display: flex; flex-direction: column; gap: 1rem; }
    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field label { font-weight: 600; font-size: 0.85rem; color: #9ca0b0; }
    .w-full { width: 100%; }
    .form-actions { display: flex; gap: 0.75rem; padding-top: 0.5rem; flex-wrap: wrap; }
    .mb-3 { margin-bottom: 1rem; }
    .table-scroll { overflow-x: auto; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
  `],
})
export class AdminUserDetailComponent implements OnInit, OnDestroy {
  user: UserDto | null = null;
  loading = true;
  saving = false;
  error: string | null = null;
  auditLogs: AuditLogDto[] = [];
  auditLoading = false;
  showDeactivate = false;
  editForm: UpdateUserRequest = {};
  private subs: Subscription[] = [];

  roleOptions = [
    { label: 'Admin', value: 'ADMIN' }, { label: 'Operator', value: 'OPERATOR' }, { label: 'Viewer', value: 'VIEWER' },
  ];

  constructor(
    private route: ActivatedRoute,
    private adminService: AdminService,
    private router: Router,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.loadUser(id);
    else { this.error = 'No user ID.'; this.loading = false; }
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  loadUser(id: string): void {
    this.loading = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.getUser(id).subscribe({
        next: (data) => { this.user = data; this.editForm = { email: data.email, role: data.role, active: data.active }; this.loading = false; this.errorService.setLoading(false); this.loadAudit(id); },
        error: (err) => { this.error = 'Failed to load user.'; this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load user', err.status); },
      }),
    );
  }

  loadAudit(id: string): void {
    this.auditLoading = true;
    this.subs.push(
      this.adminService.getEntityAudit('user', id).subscribe({
        next: (data) => { this.auditLogs = data; this.auditLoading = false; },
        error: (err) => { this.auditLoading = false; this.errorService.showError('Failed to load audit log', err.status); },
      }),
    );
  }

  saveUser(): void {
    if (!this.user) return;
    this.saving = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.updateUser(this.user.id, this.editForm).subscribe({
        next: (data) => { this.user = data; this.saving = false; this.errorService.setLoading(false); },
        error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to save user', err.status); },
      }),
    );
  }

  doDeactivate(): void {
    if (!this.user) return;
    this.saving = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.deactivateUser(this.user.id).subscribe({
        next: () => { this.saving = false; this.errorService.setLoading(false); this.showDeactivate = false; if (this.user) this.loadUser(this.user.id); },
        error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to deactivate user', err.status); },
      }),
    );
  }

  goBack(): void { this.router.navigate(['/admin/users']); }
}
