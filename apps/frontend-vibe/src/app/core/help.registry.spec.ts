import { routes } from '../app.routes';
import { HELP_TOPICS, resolveHelpTopic, STUDIO_HELP_STEPS } from './help.registry';

describe('contextual help registry', () => {
  it('covers every active route and every Stream Studio step', () => {
    const activeRoutes = routes.filter((route) => route.loadComponent);
    const missingRouteTopics = activeRoutes
      .map((route) => String(route.data?.['helpTopic'] ?? ''))
      .filter((topic) => !topic || topic === 'admin-stream-studio' ? false : !HELP_TOPICS[topic]);

    expect(activeRoutes.every((route) => Boolean(route.data?.['helpTopic']))).toBe(true);
    expect(missingRouteTopics).toEqual([]);
    expect(STUDIO_HELP_STEPS.every((step) => Boolean(HELP_TOPICS[`admin-stream-studio-${step}`]))).toBe(true);
  });

  it('filters actions to the current role and resolves the studio step', () => {
    const reviewer = resolveHelpTopic('offer-workspace', null, ['REVIEWER']);
    expect(reviewer.actions.map((action) => action.label)).toContain('Submit targeted feedback and request a candidate.');
    expect(reviewer.actions.map((action) => action.label)).not.toContain('Generate a revision in explicit Live or Replay mode.');

    const approver = resolveHelpTopic('governance', null, ['APPROVER']);
    expect(approver.actions.map((action) => action.label)).toEqual([
      'Approve or request changes after checks complete.',
    ]);
    const admin = resolveHelpTopic('streams', null, ['ADMIN']);
    expect(admin.actions.map((action) => action.label)).toContain('Manage stream definitions.');
    expect(admin.actions.map((action) => action.label)).not.toContain('Create an offer from a published stream.');
    const multiRole = resolveHelpTopic('streams', null, ['AUTHOR', 'REVIEWER', 'APPROVER', 'ADMIN']);
    expect(multiRole.actions.map((action) => action.label)).toEqual([
      'Open the offer list.',
      'Create an offer from a published stream.',
      'Manage stream definitions.',
    ]);

    expect(resolveHelpTopic('admin-stream-studio', 'templates', ['ADMIN']).title).toContain('Templates & Content');
    expect(resolveHelpTopic('admin-stream-studio', null, ['ADMIN']).title).toBe('Stream Studio: Overview');
    expect(resolveHelpTopic('admin-stream-studio', 'unknown', ['ADMIN']).title).toBe('Stream Studio: Overview');
  });
});
