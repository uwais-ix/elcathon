import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
  },
  {
    path: 'users',
    loadComponent: () =>
      import('./pages/user-list/admin-user-list.component').then((m) => m.AdminUserListComponent),
  },
  {
    path: 'users/:id',
    loadComponent: () =>
      import('./pages/user-detail/admin-user-detail.component').then((m) => m.AdminUserDetailComponent),
  },
  {
    path: 'audit',
    loadComponent: () =>
      import('./pages/audit/admin-audit-log.component').then((m) => m.AdminAuditLogComponent),
  },
  {
    path: 'feedback',
    loadComponent: () =>
      import('./pages/feedback/admin-feedback.component').then((m) => m.AdminFeedbackComponent),
  },
];
