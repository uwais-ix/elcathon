import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../services/admin.service';
import { UserDto, AuditLogDto } from '../../models';
import { switchMap, catchError, of } from 'rxjs';

@Component({
  selector: 'admin-user-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule],
  template: `
    <div class="admin-page">
      <a routerLink="/admin/users" class="back-link">&larr; Users</a>

      @if (user) {
        <div class="user-detail-grid">
          <div class="card">
            <div class="user-info-header">
              <div class="avatar-initials" style="width:56px;height:56px;font-size:1.25rem">{{ getInitials(user.username) }}</div>
              <div class="user-info-primary">
                <h2>{{ user.username }}</h2>
                <p class="text-muted">{{ user.email }}</p>
              </div>
            </div>

            <div class="user-info-fields">
              <div class="field-row">
                <label>Role</label>
                <select class="admin-select" [(ngModel)]="editRole" [disabled]="!editing">
                  <option value="VIEWER">Viewer</option>
                  <option value="STREAM_ADMIN">Stream Admin</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div class="field-row">
                <label>Status</label>
                <div class="status-toggle">
                  <button
                    class="btn btn-sm"
                    [class.btn-secondary]="editStatus !== 'ACTIVE'"
                    [class.btn-primary]="editStatus === 'ACTIVE'"
                    (click)="editStatus = 'ACTIVE'"
                    [disabled]="!editing"
                  >Active</button>
                  <button
                    class="btn btn-sm"
                    [class.btn-secondary]="editStatus !== 'INACTIVE'"
                    [class.btn-danger]="editStatus === 'INACTIVE'"
                    (click)="editStatus = 'INACTIVE'"
                    [disabled]="!editing"
                  >Inactive</button>
                </div>
              </div>
              <div class="field-row">
                <label>Created</label>
                <span class="text-muted">{{ user.createdAt | date:'medium' }}</span>
              </div>
              <div class="field-row">
                <label>Updated</label>
                <span class="text-muted">{{ user.updatedAt | date:'medium' }}</span>
              </div>
            </div>

            <div class="user-actions" style="margin-top:1rem;padding-top:1rem;border-top:1px solid var(--color-surface-2)">
              @if (!editing) {
                <button class="btn btn-primary btn-sm" (click)="startEdit()">Edit</button>
                <button
                  class="btn btn-danger btn-sm"
                  (click)="toggleStatus()"
                >{{ user.status === 'ACTIVE' ? 'Deactivate' : 'Activate' }}</button>
              } @else {
                <button class="btn btn-primary btn-sm" (click)="saveUser()" [disabled]="saving">
                  {{ saving ? 'Saving...' : 'Save' }}
                </button>
                <button class="btn btn-secondary btn-sm" (click)="cancelEdit()">Cancel</button>
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Recent Activity</h3>
              <a routerLink="/admin/audit" class="text-blue" style="font-size:0.8125rem">Full audit</a>
            </div>
            @if (activity.length === 0) {
              <div class="text-muted" style="padding:1rem 0;text-align:center">No activity found.</div>
            }
            <div class="activity-timeline">
              @for (e of activity; track e.id) {
                <div class="tl-item">
                  <span class="tl-dot" [class]="e.action.toLowerCase()"></span>
                  <div class="tl-content">
                    <span class="action-badge" [class]="e.action.toLowerCase()">{{ e.action }}</span>
                    <span class="tl-entity">{{ e.entityType }} #{{ e.entityId }}</span>
                    <span class="tl-time text-muted">{{ e.timestamp | date:'short' }}</span>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      } @else {
        <div class="card" style="text-align:center;padding:3rem">
          <p class="text-muted">User not found.</p>
          <a routerLink="/admin/users" class="btn btn-secondary btn-sm mt-4">Back to Users</a>
        </div>
      }
    </div>
  `,
  styles: [`
    .back-link {
      display: inline-block;
      margin-bottom: 1rem;
      font-size: 0.875rem;
      color: var(--color-overlay-0);
    }
    .back-link:hover { color: var(--color-text); }
    .user-detail-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 800px) {
      .user-detail-grid { grid-template-columns: 1fr; }
    }
    .user-info-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .user-info-primary h2 {
      margin-bottom: 0.125rem;
    }
    .user-info-fields {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .field-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      font-size: 0.875rem;
    }
    .field-row label {
      font-weight: 600;
      color: var(--color-overlay-0);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .status-toggle {
      display: flex;
      gap: 0.375rem;
    }
    .user-actions {
      display: flex;
      gap: 0.5rem;
    }
    .activity-timeline {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .tl-item {
      display: flex;
      gap: 0.75rem;
      font-size: 0.8125rem;
    }
    .tl-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-top: 0.375rem;
      flex-shrink: 0;
    }
    .tl-dot.create { background: var(--color-green); }
    .tl-dot.update { background: var(--color-blue); }
    .tl-dot.delete { background: var(--color-red); }
    .tl-dot.login { background: var(--color-mauve); }
    .tl-content {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      flex: 1;
    }
    .tl-entity {
      font-weight: 500;
    }
    .tl-time {
      font-size: 0.75rem;
      margin-left: auto;
    }
  `],
})
export class AdminUserDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private admin = inject(AdminService);

  user: UserDto | null = null;
  activity: AuditLogDto[] = [];
  editing = false;
  saving = false;
  editRole = '';
  editStatus: 'ACTIVE' | 'INACTIVE' = 'ACTIVE';

  ngOnInit() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = Number(params.get('id'));
          return this.admin.getUser(id).pipe(
            switchMap((u) => {
              this.user = u;
              this.editRole = u.role;
              this.editStatus = u.status;
              return this.admin.getAuditLogs({ page: 0, size: 20 }).pipe(
                catchError(() => of({ content: [] as AuditLogDto[], totalElements: 0, totalPages: 0, page: 0, size: 20 })),
              );
            }),
            catchError(() => of(null)),
          );
        }),
      )
      .subscribe((result) => {
        if (result && 'content' in result) {
          this.activity = (result as { content: AuditLogDto[] }).content.filter(
            (e) => e.user === this.user?.username,
          );
        }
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

  startEdit() {
    this.editing = true;
    this.editRole = this.user!.role;
    this.editStatus = this.user!.status;
  }

  cancelEdit() {
    this.editing = false;
    this.editRole = this.user!.role;
    this.editStatus = this.user!.status;
  }

  saveUser() {
    if (!this.user) return;
    this.saving = true;
    this.admin
      .updateUser(this.user.id, { role: this.editRole as UserDto['role'], status: this.editStatus })
      .subscribe({
        next: (updated) => {
          this.user = updated;
          this.editing = false;
          this.saving = false;
        },
        error: () => (this.saving = false),
      });
  }

  toggleStatus() {
    if (!this.user) return;
    const newStatus = this.user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.admin.updateUser(this.user.id, { status: newStatus }).subscribe((updated) => {
      this.user = updated;
    });
  }
}
