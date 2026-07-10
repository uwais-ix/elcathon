import type { Routes } from '@angular/router';

import { requireRole } from './core/route.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'streams' },
  {
    path: 'streams',
    title: 'Streams | Elcathon',
    loadComponent: () => import('./pages/streams.page').then((page) => page.StreamsPage),
  },
  {
    path: 'offers',
    title: 'Offers | Elcathon',
    loadComponent: () => import('./pages/offers.page').then((page) => page.OffersPage),
  },
  {
    path: 'offers/new',
    title: 'New offer | Elcathon',
    canActivate: [requireRole('AUTHOR')],
    loadComponent: () => import('./pages/offer-create.page').then((page) => page.OfferCreatePage),
  },
  {
    path: 'offers/:offerId/sources',
    title: 'Offer sources | Elcathon',
    canActivate: [requireRole('AUTHOR')],
    loadComponent: () => import('./pages/sources.page').then((page) => page.SourcesPage),
  },
  {
    path: 'offers/:offerId/workspace',
    title: 'Offer workspace | Elcathon',
    canActivate: [requireRole('AUTHOR', 'REVIEWER')],
    loadComponent: () => import('./pages/workspace.page').then((page) => page.WorkspacePage),
  },
  {
    path: 'offers/:offerId/revisions/:revisionId',
    title: 'Offer revision | Elcathon',
    loadComponent: () => import('./pages/revision.page').then((page) => page.RevisionPage),
  },
  {
    path: 'offers/:offerId/compare/:baseId/:candidateId',
    title: 'Compare revisions | Elcathon',
    canActivate: [requireRole('REVIEWER')],
    loadComponent: () => import('./pages/compare.page').then((page) => page.ComparePage),
  },
  {
    path: 'offers/:offerId/governance',
    title: 'Offer governance | Elcathon',
    canActivate: [requireRole('REVIEWER', 'APPROVER')],
    loadComponent: () => import('./pages/governance.page').then((page) => page.GovernancePage),
  },
  {
    path: 'offers/:offerId/exports',
    title: 'Offer exports | Elcathon',
    canActivate: [requireRole('APPROVER')],
    loadComponent: () => import('./pages/exports.page').then((page) => page.ExportsPage),
  },
  {
    path: 'offers/:offerId/trace',
    title: 'Offer trace | Elcathon',
    loadComponent: () => import('./pages/trace.page').then((page) => page.TracePage),
  },
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/streams' },
  {
    path: 'admin/streams',
    title: 'Manage streams | Elcathon',
    canActivate: [requireRole('ADMIN')],
    loadComponent: () =>
      import('./pages/admin-streams.page').then((page) => page.AdminStreamsPage),
  },
  {
    path: 'admin/streams/:streamKey/versions/:streamVersionId',
    title: 'Stream version | Elcathon',
    canActivate: [requireRole('ADMIN')],
    loadComponent: () =>
      import('./pages/admin-stream-version.page').then((page) => page.AdminStreamVersionPage),
  },
  {
    path: 'admin/users',
    title: 'Manage users | Elcathon',
    canActivate: [requireRole('ADMIN')],
    loadComponent: () => import('./pages/admin-users.page').then((page) => page.AdminUsersPage),
  },
  {
    path: 'admin/audit',
    title: 'Audit evidence | Elcathon',
    canActivate: [requireRole('ADMIN')],
    loadComponent: () => import('./pages/admin-audit.page').then((page) => page.AdminAuditPage),
  },
  {
    path: 'error',
    title: 'Service error | Elcathon',
    loadComponent: () => import('./pages/error.page').then((page) => page.ErrorPage),
  },
  { path: '**', redirectTo: 'streams' },
];
