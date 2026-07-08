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
    path: '**',
    redirectTo: '',
  },
];
