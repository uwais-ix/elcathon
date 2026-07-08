import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './admin-layout.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', redirectTo: 'users', pathMatch: 'full' },
      {
        path: 'users',
        loadComponent: () =>
          import('./pages/user-list/user-list.component').then((m) => m.AdminUserListComponent),
      },
      {
        path: 'users/:id',
        loadComponent: () =>
          import('./pages/user-detail/user-detail.component').then((m) => m.AdminUserDetailComponent),
      },
      {
        path: 'domains',
        loadComponent: () =>
          import('./pages/domains/domains.component').then((m) => m.AdminDomainListComponent),
      },
      {
        path: 'streams',
        loadComponent: () =>
          import('./pages/streams/streams.component').then((m) => m.AdminStreamListComponent),
      },
      {
        path: 'audit',
        loadComponent: () =>
          import('./pages/audit/audit.component').then((m) => m.AdminAuditLogComponent),
      },
      {
        path: 'feedback',
        loadComponent: () =>
          import('./pages/feedback/feedback.component').then((m) => m.AdminFeedbackComponent),
      },
      {
        path: 'training',
        loadComponent: () =>
          import('./pages/training/training.component').then((m) => m.AdminTrainingComponent),
      },
      {
        path: 'blueprints',
        loadComponent: () =>
          import('./pages/blueprints/blueprint-list.component').then((m) => m.AdminBlueprintListComponent),
      },
      {
        path: 'blueprints/:id',
        loadComponent: () =>
          import('./pages/blueprints/blueprint-editor-page.component').then((m) => m.AdminBlueprintEditorPageComponent),
      },
      {
        path: 'graph',
        loadComponent: () =>
          import('./pages/graph/graph-page.component').then((m) => m.AdminGraphPageComponent),
      },
    ],
  },
];
