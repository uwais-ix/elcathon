import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './admin-layout.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/realtime-dashboard.component').then((m) => m.RealtimeDashboardComponent),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./pages/analytics/analytics-page.component').then((m) => m.AnalyticsPageComponent),
      },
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
      {
        path: 'flows',
        loadComponent: () =>
          import('./pages/flows/flow-dashboard.component').then((m) => m.FlowDashboardComponent),
      },
      {
        path: 'flows/stream/:key',
        loadComponent: () =>
          import('./pages/flows/stream-execution-flow.component').then((m) => m.StreamExecutionFlowComponent),
      },
      {
        path: 'flows/run/:id',
        loadComponent: () =>
          import('./pages/flows/run-detail-flow.component').then((m) => m.RunDetailFlowComponent),
      },
      {
        path: 'flows/architecture',
        loadComponent: () =>
          import('./pages/flows/system-architecture-flow.component').then((m) => m.SystemArchitectureFlowComponent),
      },
      {
        path: 'flows/pipeline',
        loadComponent: () =>
          import('./pages/flows/stream-execution-flow.component').then((m) => m.StreamExecutionFlowComponent),
      },
      {
        path: 'flows/training',
        loadComponent: () =>
          import('./pages/flows/stream-execution-flow.component').then((m) => m.StreamExecutionFlowComponent),
      },
      {
        path: 'document-config',
        loadComponent: () =>
          import('./pages/document-config/document-config.component').then((m) => m.DocumentConfigComponent),
      },
    ],
  },
];
