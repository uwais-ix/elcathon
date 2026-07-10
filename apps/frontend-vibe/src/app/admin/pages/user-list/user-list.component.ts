import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { AdminService } from '../../services/admin.service';
import { PaginatedResult, UserDto, CreateUserRequest } from '../../models';
import { ErrorService } from '../../../shared/error-handling/error.service';

@Component({
  selector: 'app-admin-user-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule, TableModule, TagModule, BadgeModule,
    ButtonModule, InputTextModule, DialogModule, SelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header">
      <h2>Users</h2>
      <button pButton icon="pi pi-plus" label="Add User" (click)="showAddDialog()"></button>
    </div>

    <div class="search-bar">
      <input pInputText [(ngModel)]="searchQuery" (input)="onSearchInput()"
        placeholder="Search..." class="search-input" />
    </div>

    <!-- Desktop table -->
    <div class="desktop-table">
      <p-table [value]="users" [loading]="loading" [paginator]="true" [rows]="20"
        [rowsPerPageOptions]="[10, 20, 50]" [totalRecords]="totalRecords" [lazy]="true"
        (onPage)="onPageChange($event)" styleClass="p-datatable-striped">
        <ng-template pTemplate="header">
          <tr><th pSortableColumn="username">Username <p-sortIcon field="username" /></th>
            <th pSortableColumn="email">Email <p-sortIcon field="email" /></th>
            <th pSortableColumn="role">Role <p-sortIcon field="role" /></th>
            <th pSortableColumn="status">Status <p-sortIcon field="status" /></th>
            <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th>
            <th>Actions</th></tr>
        </ng-template>
        <ng-template pTemplate="body" let-user>
          <tr class="cursor-pointer" (click)="goToUser(user)">
            <td>{{ user.username }}</td><td>{{ user.email }}</td>
            <td><p-tag [value]="user.role" [severity]="roleSeverity(user.role)" /></td>
            <td><p-tag [value]="user.status === 'ACTIVE' ? 'Active' : 'Inactive'" [severity]="user.status === 'ACTIVE' ? 'success' : 'warn'" /></td>
            <td>{{ user.createdAt | date: 'medium' }}</td>
            <td>
              <button pButton icon="pi pi-pencil" class="p-button-text p-button-sm"
                (click)="$event.stopPropagation(); goToUser(user)"></button>
            </td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="6" class="text-center p-4">{{ loading ? 'Loading...' : 'No users found.' }}</td></tr>
        </ng-template>
      </p-table>
    </div>

    <!-- Mobile cards -->
    <div class="mobile-cards">
      <div *ngFor="let user of users" class="user-card" (click)="goToUser(user)">
        <div class="user-card__header">
          <strong>{{ user.username }}</strong>
          <p-tag [value]="user.role" [severity]="roleSeverity(user.role)" />
        </div>
        <div class="user-card__email">{{ user.email }}</div>
        <div class="user-card__footer">
          <p-tag [value]="user.status === 'ACTIVE' ? 'Active' : 'Inactive'" [severity]="user.status === 'ACTIVE' ? 'success' : 'warn'" />
          <span>{{ user.createdAt | date: 'shortDate' }}</span>
        </div>
      </div>
      <div *ngIf="users.length === 0 && !loading" class="empty-mobile">No users found.</div>
      <div *ngIf="loading" class="empty-mobile">Loading...</div>
    </div>

    <p-dialog header="Add User" [(visible)]="addDialogVisible" [style]="{ width: '450px' }" [modal]="true">
      <div class="dialog-form">
        <div class="field"><label>Username</label><input pInputText [(ngModel)]="newUser.username" class="w-full" /></div>
        <div class="field"><label>Email</label><input pInputText [(ngModel)]="newUser.email" class="w-full" /></div>
        <div class="field"><label>Role</label>
          <p-select [(ngModel)]="newUser.role" [options]="roleOptions" optionLabel="label" optionValue="value" class="w-full" /></div>
        <div class="field"><label>Password</label><input pInputText type="password" [(ngModel)]="newUser.password" class="w-full" /></div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="addDialogVisible = false"></button>
        <button pButton label="Create" [loading]="saving" (click)="createUser()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h2 { margin: 0; font-weight: 600; font-size: 1.5rem; }
    .search-bar { margin-bottom: 1rem; }
    .search-input { width: 100%; max-width: 400px; }
    .desktop-table { display: block; }
    .mobile-cards { display: none; }
    @media (max-width: 768px) {
      .desktop-table { display: none; }
      .mobile-cards { display: flex; flex-direction: column; gap: 0.5rem; }
      .page-header h2 { font-size: 1.25rem; }
    }
    .user-card {
      background: #eff1f5; border: 1px solid #ccd0da; border-radius: 8px;
      padding: 0.875rem 1rem; cursor: pointer; transition: border-color 0.15s;
      display: flex; flex-direction: column; gap: 0.375rem;
    }
    .user-card:hover { border-color: #1e66f5; }
    .user-card__header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .user-card__header strong { font-size: 0.9375rem; color: #4c4f69; }
    .user-card__email { font-size: 0.8125rem; color: #9ca0b0; }
    .user-card__footer { display: flex; align-items: center; gap: 0.75rem; font-size: 0.75rem; color: #9ca0b0; padding-top: 0.375rem; border-top: 1px solid #ccd0da; }
    .empty-mobile { text-align: center; padding: 2rem; color: #9ca0b0; }
    .cursor-pointer { cursor: pointer; }
    .dialog-form { display: flex; flex-direction: column; gap: 1rem; }
    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field label { font-weight: 600; font-size: 0.85rem; color: #9ca0b0; }
    .w-full { width: 100%; }
    .text-center { text-align: center; }
    .p-4 { padding: 1rem; }
  `],
})
export class AdminUserListComponent implements OnInit, OnDestroy {
  users: UserDto[] = [];
  loading = true;
  saving = false;
  totalRecords = 0;
  searchQuery = '';
  page = 0;
  size = 20;
  addDialogVisible = false;
  private subs: Subscription[] = [];

  roleOptions = [
    { label: 'Admin', value: 'ADMIN' },
    { label: 'Stream Admin', value: 'STREAM_ADMIN' },
    { label: 'Viewer', value: 'VIEWER' },
  ];

  newUser: CreateUserRequest = { username: '', email: '', role: 'VIEWER' };
  private searchSubject = new Subject<string>();

  constructor(private adminService: AdminService, private router: Router, private errorService: ErrorService) {}

  ngOnInit(): void {
    this.loadUsers();
    this.subs.push(
      this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
        this.page = 0;
        this.loadUsers();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  onSearchInput(): void { this.searchSubject.next(this.searchQuery); }

  loadUsers(): void {
    this.loading = true;
    this.errorService.setLoading(true);
    const params: Record<string, string | number> = { page: this.page, size: this.size };
    if (this.searchQuery.trim()) params['q'] = this.searchQuery.trim();
    this.subs.push(
      this.adminService.getUsers(params).subscribe({
        next: (res: PaginatedResult<UserDto>) => { this.users = res.content; this.totalRecords = res.totalElements; this.loading = false; this.errorService.setLoading(false); },
        error: (err) => { this.loading = false; this.errorService.setLoading(false); this.errorService.showError('Failed to load users', err.status); },
      }),
    );
  }

  onPageChange(event: any): void { this.page = event.first / event.rows; this.size = event.rows; this.loadUsers(); }
  goToUser(user: UserDto): void { this.router.navigate(['/admin/users', user.id]); }
  showAddDialog(): void { this.newUser = { username: '', email: '', role: 'VIEWER', password: '' }; this.addDialogVisible = true; }

  createUser(): void {
    this.saving = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.adminService.createUser(this.newUser).subscribe({
        next: () => { this.saving = false; this.errorService.setLoading(false); this.addDialogVisible = false; this.loadUsers(); },
        error: (err) => { this.saving = false; this.errorService.setLoading(false); this.errorService.showError('Failed to create user', err.status); },
      }),
    );
  }

  roleSeverity(role: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (role) { case 'ADMIN': return 'danger'; case 'STREAM_ADMIN': return 'info'; case 'VIEWER': return 'secondary'; default: return 'info'; }
  }
}
