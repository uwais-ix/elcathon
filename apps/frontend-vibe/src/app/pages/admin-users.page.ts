import { DatePipe } from '@angular/common';
import type { OnInit} from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiFailure, ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type Role = components['schemas']['Role'];
type RoleAssignment = components['schemas']['RoleAssignment'];
type User = components['schemas']['User'];

interface UserAdminData { users: User[]; assignments: RoleAssignment[] }

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Users and roles</h1><p>Authoritative identities and append-only role assignments.</p></div>
        <div class="page-actions">
          <a class="button secondary" routerLink="/admin/streams">Streams</a>
          <a class="button secondary" routerLink="/admin/audit">Audit</a>
        </div>
      </header>

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading users and role assignments"
        [error]="resource.error() || actionError()"
        (retry)="load()"
      />

      @if (resource.data(); as data) {
        <section class="section">
          <div class="toolbar">
            <div class="field">
              <label for="user-search">Search users</label>
              <input id="user-search" type="search" [value]="search()" (input)="search.set($any($event.target).value)" />
            </div>
          </div>
          @if (filteredUsers().length) {
            <div class="table-wrap">
              <table aria-label="Platform users">
                <thead><tr><th scope="col">User</th><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">Effective roles</th></tr></thead>
                <tbody>
                  @for (user of filteredUsers(); track user.id) {
                    <tr>
                      <td><strong>{{ user.displayName }}</strong><div class="muted">{{ user.email || 'No email' }}</div></td>
                      <td class="technical">{{ user.subject }}</td>
                      <td><app-status-badge [value]="user.active ? 'ACTIVE' : 'INACTIVE'" /></td>
                      <td>{{ activeAssignments(data.assignments, user.id).map(roleName).join(', ') || 'None' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <section class="empty-state"><h2>No users match this search</h2><p>Change the search value to view other accounts.</p></section>
          }
        </section>

        <section class="section split">
          <div>
            <div class="section-header"><h2>Role assignment history</h2></div>
            @if (data.assignments.length) {
              <div class="table-wrap">
                <table aria-label="Role assignment history">
                  <thead><tr><th scope="col">User</th><th scope="col">Role</th><th scope="col">Scope</th><th scope="col">Granted</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                  <tbody>
                    @for (assignment of orderedAssignments(data.assignments); track assignment.id) {
                      <tr>
                        <td>{{ userName(data.users, assignment.userId) }}</td>
                        <td><strong>{{ assignment.role }}</strong></td>
                        <td>{{ assignment.scopeType }} @if (assignment.scopeId) { <div class="technical">{{ assignment.scopeId }}</div> }</td>
                        <td>{{ assignment.grantedAt | date:'medium' }}</td>
                        <td><app-status-badge [value]="assignment.revokedAt ? 'REVOKED' : 'ACTIVE'" /></td>
                        <td>
                          @if (!assignment.revokedAt) {
                            <button
                              type="button"
                              class="button danger"
                              [disabled]="revokeReason.invalid || runningAction() !== null"
                              (click)="revoke(assignment.id)"
                              [attr.aria-label]="'Revoke ' + assignment.role + ' from ' + userName(data.users, assignment.userId)"
                            >Revoke</button>
                          } @else { <span class="muted">{{ assignment.revokeReason }}</span> }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <div class="field panel"><label for="revoke-role-reason">Revocation reason</label><textarea id="revoke-role-reason" [formControl]="revokeReason"></textarea></div>
            } @else {
              <section class="empty-state"><h2>No role assignments</h2><p>No role history is recorded.</p></section>
            }
          </div>

          <form class="panel stack" [formGroup]="grantForm" (ngSubmit)="grant()">
            <h2>Grant role</h2>
            <div class="field">
              <label for="grant-user">User</label>
              <select id="grant-user" formControlName="userId">
                <option value="">Select a user</option>
                @for (user of data.users; track user.id) { <option [value]="user.id">{{ user.displayName }}</option> }
              </select>
            </div>
            <div class="field"><label for="grant-role">Role</label><select id="grant-role" formControlName="role">@for (role of roles; track role) { <option [value]="role">{{ role }}</option> }</select></div>
            <div class="field"><label for="grant-scope">Scope</label><select id="grant-scope" formControlName="scopeType">@for (scope of scopes; track scope) { <option [value]="scope">{{ scope }}</option> }</select></div>
            @if (grantForm.controls.scopeType.value !== 'GLOBAL') {
              <div class="field"><label for="grant-scope-id">Scope ID</label><input id="grant-scope-id" formControlName="scopeId" /></div>
            }
            <button class="button" type="submit" [disabled]="grantForm.invalid || runningAction() !== null">
              @if (runningAction() === 'grant') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Granting }
              @else { <i class="pi pi-user-plus" aria-hidden="true"></i> Grant role }
            </button>
          </form>
        </section>
      }
    </div>
  `,
})
export class AdminUsersPage implements OnInit {
  private readonly api = inject(ApiService);
  readonly resource = new AsyncResource<UserAdminData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly runningAction = signal<'grant' | 'revoke' | null>(null);
  readonly search = signal('');
  readonly filteredUsers = computed(() => {
    const users = this.resource.data()?.users ?? [];
    const query = this.search().trim().toLowerCase();
    return query ? users.filter((user) => `${user.displayName} ${user.subject} ${user.email ?? ''}`.toLowerCase().includes(query)) : users;
  });
  readonly roles: readonly Role[] = ['AUTHOR', 'REVIEWER', 'APPROVER', 'ADMIN'];
  readonly scopes = ['GLOBAL', 'DOMAIN', 'STREAM', 'OFFER'] as const;
  readonly revokeReason = new FormControl('', { nonNullable: true, validators: Validators.required });
  readonly grantForm = new FormGroup({
    userId: new FormControl('', { nonNullable: true, validators: Validators.required }),
    role: new FormControl<Role>('AUTHOR', { nonNullable: true }),
    scopeType: new FormControl<'GLOBAL' | 'DOMAIN' | 'STREAM' | 'OFFER'>('GLOBAL', { nonNullable: true }),
    scopeId: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void { void this.load(); }

  load(): Promise<UserAdminData | null> {
    return this.resource.load(async () => {
      const [users, assignments] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/admin/users')),
        this.api.request(this.api.client.GET('/api/v1/admin/role-assignments')),
      ]);
      return { users, assignments };
    });
  }

  async grant(): Promise<void> {
    this.grantForm.markAllAsTouched();
    if (this.grantForm.invalid || this.runningAction()) return;
    const value = this.grantForm.getRawValue();
    if (value.scopeType !== 'GLOBAL' && !value.scopeId) {
      this.actionError.set(new ApiFailure(0, 'SCOPE_REQUIRED', null, null, [], 'Enter a scope ID.'));
      return;
    }
    await this.runAction('grant', () => this.api.request(this.api.client.POST('/api/v1/admin/role-assignments', {
      params: { header: { 'Idempotency-Key': crypto.randomUUID() } },
      body: { userId: value.userId, role: value.role, scopeType: value.scopeType, scopeId: value.scopeId || undefined },
    })));
  }

  async revoke(roleAssignmentId: string): Promise<void> {
    this.revokeReason.markAsTouched();
    if (this.revokeReason.invalid || this.runningAction()) return;
    await this.runAction('revoke', () => this.api.request(this.api.client.POST('/api/v1/admin/role-assignments/{roleAssignmentId}/revoke', {
      params: { path: { roleAssignmentId }, header: { 'Idempotency-Key': crypto.randomUUID() } }, body: { reason: this.revokeReason.value },
    })));
    this.revokeReason.reset('');
  }

  activeAssignments(assignments: RoleAssignment[], userId: string): RoleAssignment[] {
    return assignments.filter((assignment) => assignment.userId === userId && !assignment.revokedAt);
  }
  readonly roleName = (assignment: RoleAssignment): string => assignment.role;
  userName(users: User[], id: string): string { return users.find((user) => user.id === id)?.displayName ?? id; }
  orderedAssignments(assignments: RoleAssignment[]): RoleAssignment[] { return [...assignments].sort((a, b) => b.grantedAt.localeCompare(a.grantedAt)); }

  private async runAction<T>(name: 'grant' | 'revoke', work: () => Promise<T>): Promise<void> {
    this.runningAction.set(name);
    this.actionError.set(null);
    try { await work(); await this.load(); }
    catch (error) { this.actionError.set(error as ApiFailure); }
    finally { this.runningAction.set(null); }
  }
}
