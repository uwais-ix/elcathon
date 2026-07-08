import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { AdminService } from '../../services/admin.service';
import { PaginatedResult, UserDto, CreateUserRequest } from '../../models';

@Component({
  selector: 'app-admin-user-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TagModule,
    BadgeModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    SelectModule,
  ],
  template: `
    <div class="page-header">
      <h2>Users</h2>
      <button pButton icon="pi pi-plus" label="Add User" (click)="showAddDialog()"></button>
    </div>

    <div class="search-bar">
      <input
        pInputText
        [(ngModel)]="searchQuery"
        (input)="onSearchInput()"
        placeholder="Search by username or email..."
        class="search-input"
      />
    </div>

    <p-table
      [value]="users"
      [loading]="loading"
      [paginator]="true"
      [rows]="20"
      [rowsPerPageOptions]="[10, 20, 50]"
      [totalRecords]="totalRecords"
      [lazy]="true"
      (onPage)="onPageChange($event)"
      styleClass="p-datatable-striped"
    >
      <ng-template pTemplate="header">
        <tr>
          <th pSortableColumn="username">Username <p-sortIcon field="username" /></th>
          <th pSortableColumn="email">Email <p-sortIcon field="email" /></th>
          <th pSortableColumn="role">Role <p-sortIcon field="role" /></th>
          <th pSortableColumn="active">Status <p-sortIcon field="active" /></th>
          <th pSortableColumn="createdAt">Created <p-sortIcon field="createdAt" /></th>
          <th>Actions</th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-user>
        <tr class="cursor-pointer" (click)="goToUser(user)">
          <td>{{ user.username }}</td>
          <td>{{ user.email }}</td>
          <td>
            <p-tag [value]="user.role" [severity]="roleSeverity(user.role)" />
          </td>
          <td>
            <p-tag
              [value]="user.active ? 'Active' : 'Inactive'"
              [severity]="user.active ? 'success' : 'warn'"
            />
          </td>
          <td>{{ user.createdAt | date: 'medium' }}</td>
          <td>
            <button
              pButton
              icon="pi pi-pencil"
              class="p-button-text p-button-sm"
              (click)="$event.stopPropagation(); goToUser(user)"
            ></button>
            <button
              pButton
              icon="pi pi-ban"
              class="p-button-text p-button-sm p-button-danger"
              [disabled]="!user.active"
              (click)="$event.stopPropagation(); confirmDeactivate(user)"
              pTooltip="Deactivate"
            ></button>
          </td>
        </tr>
      </ng-template>
      <ng-template pTemplate="emptymessage">
        <tr>
          <td colspan="6" class="text-center p-4">
            {{ loading ? 'Loading...' : 'No users found.' }}
          </td>
        </tr>
      </ng-template>
    </p-table>

    <p-dialog
      header="Add User"
      [(visible)]="addDialogVisible"
      [style]="{ width: '450px' }"
      [modal]="true"
    >
      <div class="dialog-form">
        <div class="field">
          <label>Username</label>
          <input pInputText [(ngModel)]="newUser.username" class="w-full" />
        </div>
        <div class="field">
          <label>Email</label>
          <input pInputText [(ngModel)]="newUser.email" class="w-full" />
        </div>
        <div class="field">
          <label>Role</label>
          <p-select
            [(ngModel)]="newUser.role"
            [options]="roleOptions"
            optionLabel="label"
            optionValue="value"
            class="w-full"
          />
        </div>
        <div class="field">
          <label>Password</label>
          <input pInputText type="password" [(ngModel)]="newUser.password" class="w-full" />
        </div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="addDialogVisible = false"></button>
        <button pButton label="Create" [loading]="saving" (click)="createUser()"></button>
      </ng-template>
    </p-dialog>

    <p-dialog
      header="Confirm Deactivation"
      [(visible)]="deactivateDialogVisible"
      [style]="{ width: '400px' }"
      [modal]="true"
    >
      <p>Are you sure you want to deactivate user <strong>{{ deactivateTarget?.username }}</strong>?</p>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" class="p-button-text" (click)="deactivateDialogVisible = false"></button>
        <button pButton label="Deactivate" severity="danger" [loading]="saving" (click)="deactivateUser()"></button>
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
      .search-bar {
        margin-bottom: 1rem;
      }
      .search-input {
        width: 100%;
        max-width: 400px;
      }
      .cursor-pointer {
        cursor: pointer;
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
    `,
  ],
})
export class AdminUserListComponent implements OnInit {
  users: UserDto[] = [];
  loading = true;
  saving = false;
  totalRecords = 0;
  searchQuery = '';
  page = 0;
  size = 20;

  addDialogVisible = false;
  deactivateDialogVisible = false;
  deactivateTarget: UserDto | null = null;

  roleOptions = [
    { label: 'Admin', value: 'ADMIN' },
    { label: 'Operator', value: 'OPERATOR' },
    { label: 'Viewer', value: 'VIEWER' },
  ];

  newUser: CreateUserRequest = {
    username: '',
    email: '',
    role: 'VIEWER',
    password: '',
  };

  private searchSubject = new Subject<string>();

  constructor(
    private adminService: AdminService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.loadUsers();
    this.searchSubject.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
      this.page = 0;
      this.loadUsers();
    });
  }

  onSearchInput(): void {
    this.searchSubject.next(this.searchQuery);
  }

  loadUsers(): void {
    this.loading = true;
    const params: Record<string, string | number> = {
      page: this.page,
      size: this.size,
    };
    if (this.searchQuery.trim()) {
      params['q'] = this.searchQuery.trim();
    }
    this.adminService.getUsers(params).subscribe({
      next: (res: PaginatedResult<UserDto>) => {
        this.users = res.content;
        this.totalRecords = res.totalElements;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  onPageChange(event: any): void {
    this.page = event.first / event.rows;
    this.size = event.rows;
    this.loadUsers();
  }

  goToUser(user: UserDto): void {
    this.router.navigate(['/admin/users', user.id]);
  }

  showAddDialog(): void {
    this.newUser = { username: '', email: '', role: 'VIEWER', password: '' };
    this.addDialogVisible = true;
  }

  createUser(): void {
    this.saving = true;
    this.adminService.createUser(this.newUser).subscribe({
      next: () => {
        this.saving = false;
        this.addDialogVisible = false;
        this.loadUsers();
      },
      error: () => (this.saving = false),
    });
  }

  confirmDeactivate(user: UserDto): void {
    this.deactivateTarget = user;
    this.deactivateDialogVisible = true;
  }

  deactivateUser(): void {
    if (!this.deactivateTarget) return;
    this.saving = true;
    this.adminService.deactivateUser(this.deactivateTarget.id).subscribe({
      next: () => {
        this.saving = false;
        this.deactivateDialogVisible = false;
        this.deactivateTarget = null;
        this.loadUsers();
      },
      error: () => (this.saving = false),
    });
  }

  roleSeverity(role: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (role) {
      case 'ADMIN':
        return 'danger';
      case 'OPERATOR':
        return 'info';
      case 'VIEWER':
        return 'secondary';
      default:
        return 'info';
    }
  }
}
