import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../services/admin.service';
import { UserDto } from '../../models';
import { FormsModule } from '@angular/forms';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'admin-user-list',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="admin-page">
      <div class="admin-page-heading">
        <div>
          <h1>Users</h1>
          <p>{{ users.length }} registered users</p>
        </div>
        <div>
          <button class="btn btn-primary btn-sm" (click)="showAddForm = !showAddForm">
            {{ showAddForm ? 'Cancel' : '+ Add User' }}
          </button>
        </div>
      </div>

      <div class="admin-filter-bar">
        <label>Search</label>
        <input
          class="admin-input"
          placeholder="Search by name or email..."
          [(ngModel)]="searchQuery"
          (input)="filterUsers()"
          style="flex:1;min-width:200px"
        />
        <label>Role</label>
        <select class="admin-select" [(ngModel)]="roleFilter" (change)="filterUsers()">
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="STREAM_ADMIN">Stream Admin</option>
          <option value="VIEWER">Viewer</option>
        </select>
        <label>Status</label>
        <select class="admin-select" [(ngModel)]="statusFilter" (change)="filterUsers()">
          <option value="">All</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      @if (showAddForm) {
        <div class="card" style="margin-bottom:1rem;border-color:var(--color-blue)">
          <h3 style="margin-bottom:0.75rem">New User</h3>
          <div class="add-form">
            <input class="admin-input" placeholder="Username" [(ngModel)]="newUser.username" />
            <input class="admin-input" placeholder="Email" [(ngModel)]="newUser.email" />
            <select class="admin-select" [(ngModel)]="newUser.role">
              <option value="VIEWER">Viewer</option>
              <option value="STREAM_ADMIN">Stream Admin</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button class="btn btn-primary btn-sm" (click)="addUser()" [disabled]="!newUser.username || !newUser.email">
              Create
            </button>
          </div>
        </div>
      }

      @if (filteredUsers.length === 0) {
        <div class="card" style="text-align:center;padding:3rem">
          <p class="text-muted">No users found.</p>
        </div>
      }

      <div class="user-grid">
        @for (u of filteredUsers; track u.id) {
          <a [routerLink]="'/admin/users/' + u.id" class="user-card card">
            <div class="user-card-top">
              <div class="avatar-initials">{{ getInitials(u.username) }}</div>
              <div class="user-card-info">
                <strong>{{ u.username }}</strong>
                <span class="text-muted" style="font-size:0.8125rem">{{ u.email }}</span>
              </div>
            </div>
            <div class="user-card-meta">
              <span class="role-badge" [class]="u.role.toLowerCase()">{{ u.role }}</span>
              <span class="user-status">
                <span class="status-dot" [class.active]="u.status === 'ACTIVE'" [class.inactive]="u.status !== 'ACTIVE'"></span>
                {{ u.status }}
              </span>
            </div>
          </a>
        }
      </div>
    </div>
  `,
  styles: [`
    .user-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 0.75rem;
    }
    .user-card {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      text-decoration: none;
      color: inherit;
      cursor: pointer;
      transition: transform var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast);
    }
    .user-card:hover {
      transform: translateY(-2px);
      border-color: var(--color-blue);
      box-shadow: 0 4px 20px rgba(137, 180, 250, 0.12);
    }
    .user-card-top {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .user-card-info {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
      overflow: hidden;
    }
    .user-card-info strong {
      font-size: 0.9375rem;
    }
    .user-card-info span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .user-card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 0.625rem;
      border-top: 1px solid var(--color-surface-2);
    }
    .user-status {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--color-overlay-0);
    }
    .add-form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: flex-end;
    }
    .add-form .admin-input {
      flex: 1;
      min-width: 160px;
    }
  `],
})
export class AdminUserListComponent implements OnInit {
  private admin = inject(AdminService);

  users: UserDto[] = [];
  filteredUsers: UserDto[] = [];
  searchQuery = '';
  roleFilter = '';
  statusFilter = '';
  showAddForm = false;

  newUser: Partial<UserDto> = { username: '', email: '', role: 'VIEWER' };

  ngOnInit() {
    this.admin.getUsers().subscribe((data) => {
      this.users = data;
      this.filteredUsers = data;
    });
  }

  filterUsers() {
    this.filteredUsers = this.users.filter((u) => {
      const q = this.searchQuery.toLowerCase();
      if (q && !u.username.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      if (this.roleFilter && u.role !== this.roleFilter) return false;
      if (this.statusFilter && u.status !== this.statusFilter) return false;
      return true;
    });
  }

  getInitials(name: string): string {
    return name
      .split(/[_\s.-]/)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  addUser() {
    if (!this.newUser.username || !this.newUser.email) return;
    this.admin.createUser(this.newUser).subscribe({
      next: () => {
        this.showAddForm = false;
        this.newUser = { username: '', email: '', role: 'VIEWER' };
        this.ngOnInit();
      },
    });
  }
}
