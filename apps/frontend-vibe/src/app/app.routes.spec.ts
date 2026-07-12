import { routes } from './app.routes';

describe('release route manifest', () => {
  it('contains exactly the sixteen approved page routes', () => {
    const pageRoutes = routes.filter((route) => route.loadComponent).map((route) => `/${route.path}`);

    expect(pageRoutes).toEqual([
      '/streams',
      '/offers',
      '/offers/new',
      '/offers/:offerId/overview',
      '/offers/:offerId/sources',
      '/offers/:offerId/workspace',
      '/offers/:offerId/revisions/:revisionId',
      '/offers/:offerId/compare/:baseId/:candidateId',
      '/offers/:offerId/governance',
      '/offers/:offerId/exports',
      '/offers/:offerId/trace',
      '/admin/streams',
      '/admin/streams/:streamKey/versions/:streamVersionId',
      '/admin/users',
      '/admin/audit',
      '/error',
    ]);
  });

  it('keeps compatibility redirects deterministic', () => {
    expect(routes.find((route) => route.path === '')?.redirectTo).toBe('streams');
    expect(routes.find((route) => route.path === 'admin')?.redirectTo).toBe('admin/streams');
    expect(routes.find((route) => route.path === '**')?.redirectTo).toBe('streams');
  });
});
