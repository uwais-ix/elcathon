import type { Routes } from '@angular/router';

import { confirmPendingChanges } from './core/pending-changes.guard';
import { requireRole } from './core/route.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'streams' },
  {
    path: 'streams',
    title: 'Streams | Elcathon',
    data: { helpTopic: 'streams' },
    loadComponent: () => import('./pages/streams.page').then((page) => page.StreamsPage),
  },
  {
    path: 'offers',
    title: 'Offers | Elcathon',
    data: { helpTopic: 'offers' },
    loadComponent: () => import('./pages/offers.page').then((page) => page.OffersPage),
  },
  {
    path: 'offers/new',
    title: 'New offer | Elcathon',
    data: { helpTopic: 'offer-create' },
    canActivate: [requireRole('AUTHOR')],
    loadComponent: () => import('./pages/offer-create.page').then((page) => page.OfferCreatePage),
  },
  {
    path: 'offers/:offerId/overview',
    title: 'Offer overview | Elcathon',
    data: { helpTopic: 'offer-overview' },
    loadComponent: () => import('./pages/offer-overview.page').then((page) => page.OfferOverviewPage),
  },
  {
    path: 'offers/:offerId/sources',
    title: 'Offer sources | Elcathon',
    data: { helpTopic: 'offer-sources' },
    canActivate: [requireRole('AUTHOR')],
    loadComponent: () => import('./pages/sources.page').then((page) => page.SourcesPage),
  },
  {
    path: 'offers/:offerId/workspace',
    title: 'Offer workspace | Elcathon',
    data: { helpTopic: 'offer-workspace' },
    canActivate: [requireRole('AUTHOR', 'REVIEWER')],
    loadComponent: () => import('./pages/workspace.page').then((page) => page.WorkspacePage),
  },
  {
    path: 'offers/:offerId/revisions/:revisionId',
    title: 'Offer revision | Elcathon',
    data: { helpTopic: 'revision' },
    loadComponent: () => import('./pages/revision.page').then((page) => page.RevisionPage),
  },
  {
    path: 'offers/:offerId/compare/:baseId/:candidateId',
    title: 'Compare revisions | Elcathon',
    data: { helpTopic: 'compare' },
    canActivate: [requireRole('REVIEWER')],
    loadComponent: () => import('./pages/compare.page').then((page) => page.ComparePage),
  },
  {
    path: 'offers/:offerId/governance',
    title: 'Offer governance | Elcathon',
    data: { helpTopic: 'governance' },
    canActivate: [requireRole('REVIEWER', 'APPROVER')],
    loadComponent: () => import('./pages/governance.page').then((page) => page.GovernancePage),
  },
  {
    path: 'offers/:offerId/exports',
    title: 'Offer exports | Elcathon',
    data: { helpTopic: 'exports' },
    canActivate: [requireRole('APPROVER')],
    loadComponent: () => import('./pages/exports.page').then((page) => page.ExportsPage),
  },
  {
    path: 'offers/:offerId/trace',
    title: 'Offer trace | Elcathon',
    data: { helpTopic: 'trace' },
    loadComponent: () => import('./pages/trace.page').then((page) => page.TracePage),
  },
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/streams' },
  {
    path: 'admin/streams',
    title: 'Manage streams | Elcathon',
    data: { helpTopic: 'admin-streams' },
    canActivate: [requireRole('ADMIN')],
    loadComponent: () =>
      import('./pages/admin-streams.page').then((page) => page.AdminStreamsPage),
  },
  {
    path: 'admin/streams/:streamKey/versions/:streamVersionId',
    title: 'Stream version | Elcathon',
    data: { helpTopic: 'admin-stream-studio' },
    canActivate: [requireRole('ADMIN')],
    canDeactivate: [confirmPendingChanges],
    loadComponent: () =>
      import('./pages/admin-stream-version.page').then((page) => page.AdminStreamVersionPage),
  },
  {
    path: 'admin/users',
    title: 'Manage users | Elcathon',
    data: { helpTopic: 'admin-users' },
    canActivate: [requireRole('ADMIN')],
    loadComponent: () => import('./pages/admin-users.page').then((page) => page.AdminUsersPage),
  },
  {
    path: 'admin/audit',
    title: 'Audit evidence | Elcathon',
    data: { helpTopic: 'admin-audit' },
    canActivate: [requireRole('ADMIN')],
    loadComponent: () => import('./pages/admin-audit.page').then((page) => page.AdminAuditPage),
  },
  {
    path: 'error',
    title: 'Service error | Elcathon',
    data: { helpTopic: 'error' },
    loadComponent: () => import('./pages/error.page').then((page) => page.ErrorPage),
  },
  { path: '**', redirectTo: 'streams' },
];
