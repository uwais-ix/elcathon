import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/stream-list/stream-list.component').then(
        (m) => m.StreamListComponent,
      ),
  },
  {
    path: 'stream/:key',
    loadComponent: () =>
      import('./pages/stream-detail/stream-detail.component').then(
        (m) => m.StreamDetailComponent,
      ),
  },
  {
    path: 'runs/:id',
    loadComponent: () =>
      import('./pages/run-workspace/run-workspace.component').then(
        (m) => m.RunWorkspaceComponent,
      ),
  },
  {
    path: 'document-viewer/:id',
    loadComponent: () =>
      import('./shared/document-viewer/document-viewer.component').then(
        (m) => m.DocumentViewerComponent,
      ),
  },
  {
    path: 'admin',
    loadChildren: () =>
      import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'dev/responsive',
    loadComponent: () =>
      import('./shared/responsive/responsive-test.component').then(
        (m) => m.ResponsiveTestComponent,
      ),
  },
  {
    path: 'error',
    loadComponent: () =>
      import('./pages/error/error-page.component').then(
        (m) => m.ErrorPageComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
