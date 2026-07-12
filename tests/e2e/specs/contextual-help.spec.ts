import { recordEvidence } from '../fixtures/evidence';
import {
  CANDIDATE_ID,
  OFFER_ID,
  REVISION_ID,
  STREAM_VERSION_ID,
  installRouteApi,
} from '../fixtures/route-state';
import { expect, test } from '../fixtures/test';

const routeTopics = [
  { path: '/streams', heading: 'Offer streams', topic: 'Offer Streams' },
  { path: '/offers', heading: 'Offers', topic: 'Offers' },
  { path: '/offers/new', heading: 'Create offer', topic: 'Create Offer' },
  { path: `/offers/${OFFER_ID}/overview`, heading: 'Offer overview', topic: 'Offer Overview' },
  { path: `/offers/${OFFER_ID}/sources`, heading: 'Source intake', topic: 'Source Intake' },
  { path: `/offers/${OFFER_ID}/workspace`, heading: 'Offer workspace', topic: 'Offer Workspace' },
  { path: `/offers/${OFFER_ID}/revisions/${REVISION_ID}`, heading: 'Offer revision', topic: 'Offer Revision' },
  {
    path: `/offers/${OFFER_ID}/compare/${REVISION_ID}/${CANDIDATE_ID}`,
    heading: 'Compare revisions',
    topic: 'Compare Revisions',
  },
  { path: `/offers/${OFFER_ID}/governance`, heading: 'Offer governance', topic: 'Review & Checks' },
  { path: `/offers/${OFFER_ID}/exports`, heading: 'Offer exports', topic: 'Offer Exports' },
  { path: `/offers/${OFFER_ID}/trace`, heading: 'Offer trace', topic: 'Offer Trace' },
  { path: '/admin/streams', heading: 'Manage streams', topic: 'Manage Streams' },
  {
    path: `/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`,
    heading: 'Stream Studio',
    topic: 'Stream Studio: Overview',
  },
  { path: '/admin/users', heading: 'Users and roles', topic: 'Users & Roles' },
  { path: '/admin/audit', heading: 'Audit evidence', topic: 'Audit Evidence' },
  {
    path: '/error?code=SERVICE_UNAVAILABLE',
    heading: 'Service unavailable',
    topic: 'Error & Access Recovery',
  },
] as const;

const studioTopics = [
  { step: 'overview', topic: 'Stream Studio: Overview' },
  { step: 'files', topic: 'Stream Studio: Files Needed' },
  { step: 'templates', topic: 'Stream Studio: Templates & Content' },
  { step: 'calculations', topic: 'Stream Studio: Calculations & Links' },
  { step: 'checks', topic: 'Stream Studio: Checks' },
  { step: 'ai', topic: 'Stream Studio: AI & Runtime' },
  { step: 'review', topic: 'Stream Studio: Review' },
] as const;

test('contextual help covers every route and studio step while preserving keyboard and mobile state', async ({
  page,
  asActor,
}, testInfo) => {
  recordEvidence(testInfo, [
    'PW-SS-FR-027',
    'PW-SS-FR-028',
    'PW-SS-US6-AS1',
    'PW-SS-US6-AS2',
    'PW-SS-SC-008',
  ]);
  await asActor('multi.taylor');
  const api = await installRouteApi(page, { actor: 'multi.taylor' });

  for (const route of routeTopics) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { name: route.heading, exact: true })).toBeVisible();
    const trigger = page.getByRole('button', { name: `Help for ${route.topic}` });
    await expect(trigger, `help trigger for ${route.path}`).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: route.topic, exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Purpose' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'What you can do here' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Recovery', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close help' }).click();
    await expect(trigger).toBeFocused();
  }

  const studioPath = `/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`;
  for (const studio of studioTopics) {
    await page.goto(`${studioPath}?step=${studio.step}`);
    const trigger = page.getByRole('button', { name: `Help for ${studio.topic}` });
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: studio.topic, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(trigger).toBeFocused();
  }

  const workspacePath = `/offers/${OFFER_ID}/workspace`;
  await asActor('author.alex');
  await page.goto(workspacePath);
  await page.getByRole('button', { name: 'Help for Offer Workspace' }).click();
  const authorHelp = page.getByRole('dialog');
  await expect(authorHelp.getByText('Guidance for Author', { exact: true })).toBeVisible();
  await expect(authorHelp.getByText('Generate a revision in explicit Live or Replay mode.')).toBeVisible();
  await expect(authorHelp.getByText('Submit targeted feedback and request a candidate.')).toHaveCount(0);
  await authorHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('reviewer.riley');
  await page.goto(workspacePath);
  await page.getByRole('button', { name: 'Help for Offer Workspace' }).click();
  const reviewerHelp = page.getByRole('dialog');
  await expect(reviewerHelp.getByText('Guidance for Reviewer', { exact: true })).toBeVisible();
  await expect(reviewerHelp.getByText('Submit targeted feedback and request a candidate.')).toBeVisible();
  await expect(reviewerHelp.getByText('Generate a revision in explicit Live or Replay mode.')).toHaveCount(0);
  await reviewerHelp.getByRole('button', { name: 'Close help' }).click();

  await page.goto(`/offers/${OFFER_ID}/governance`);
  await page.getByRole('button', { name: 'Help for Review & Checks' }).click();
  const reviewerGovernanceHelp = page.getByRole('dialog');
  await expect(reviewerGovernanceHelp.getByText('Run checks or acknowledge advisory warnings.')).toBeVisible();
  await expect(reviewerGovernanceHelp.getByText('Approve or request changes after checks complete.')).toHaveCount(0);
  await reviewerGovernanceHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('approver.morgan');
  await page.goto(`/offers/${OFFER_ID}/governance`);
  await page.getByRole('button', { name: 'Help for Review & Checks' }).click();
  const approverHelp = page.getByRole('dialog');
  await expect(approverHelp.getByText('Guidance for Approver', { exact: true })).toBeVisible();
  await expect(approverHelp.getByText('Approve or request changes after checks complete.')).toBeVisible();
  await expect(approverHelp.getByText('Run checks or acknowledge advisory warnings.')).toHaveCount(0);
  await approverHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('admin.sam');
  await page.goto('/admin/streams');
  await page.getByRole('button', { name: 'Help for Manage Streams' }).click();
  const adminHelp = page.getByRole('dialog');
  await expect(adminHelp.getByText('Guidance for Admin', { exact: true })).toBeVisible();
  await expect(adminHelp.getByText('Duplicate the closest published stream as the primary reuse path.')).toBeVisible();
  await expect(adminHelp.getByText('Create an offer from a published stream.')).toHaveCount(0);
  await adminHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('author.alex');
  await page.goto('/streams');
  await page.getByRole('button', { name: 'Help for Offer Streams' }).click();
  const authorStreamsHelp = page.getByRole('dialog');
  await expect(authorStreamsHelp.getByText('Create an offer from a published stream.')).toBeVisible();
  await expect(authorStreamsHelp.getByText('Manage stream definitions.')).toHaveCount(0);
  await authorStreamsHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('multi.taylor');
  await page.goto('/streams');
  await page.getByRole('button', { name: 'Help for Offer Streams' }).click();
  const multiRoleHelp = page.getByRole('dialog');
  await expect(multiRoleHelp.getByText('Create an offer from a published stream.')).toBeVisible();
  await expect(multiRoleHelp.getByText('Manage stream definitions.')).toBeVisible();
  await multiRoleHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('author.alex');
  await page.goto('/admin/streams');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await page.getByRole('button', { name: 'Help for Error & Access Recovery' }).click();
  const deniedHelp = page.getByRole('dialog');
  await expect(deniedHelp.getByText('Duplicate the closest published stream as the primary reuse path.')).toHaveCount(0);
  await expect(deniedHelp.getByText('Return to Streams to choose an available workflow.')).toBeVisible();
  await deniedHelp.getByRole('button', { name: 'Close help' }).click();

  await asActor('multi.taylor');
  await page.goto(`${studioPath}?step=overview`);
  const name = page.getByLabel('Stream name');
  await name.fill('Unsaved help state');
  const keyboardTrigger = page.getByRole('button', { name: 'Help for Stream Studio: Overview' });
  await keyboardTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(keyboardTrigger).toBeFocused();
  await expect(name).toHaveValue('Unsaved help state');
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await keyboardTrigger.click();
  const mobileDialog = page.getByRole('dialog');
  await expect(mobileDialog).toBeVisible();
  const bounds = await mobileDialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.width).toBeLessThanOrEqual(390);
  await mobileDialog.getByRole('button', { name: 'Close contextual help' }).click();
  await expect(keyboardTrigger).toBeFocused();
  await expect(name).toHaveValue('Unsaved help state');

  await page.goto(`${studioPath}?step=ai`);
  const activeMobileStep = page.getByRole('navigation', { name: 'Stream Studio steps' })
    .getByRole('button', { name: 'AI & Runtime' });
  await expect(activeMobileStep).toHaveAttribute('aria-current', 'step');
  await expect.poll(async () => {
    const activeBounds = await activeMobileStep.boundingBox();
    return activeBounds !== null && activeBounds.x >= 0 && activeBounds.x + activeBounds.width <= 390;
  }).toBe(true);

  api.assertNoUnhandled();
});
