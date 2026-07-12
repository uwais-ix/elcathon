import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Locator, Page } from '@playwright/test';

import type { ActorSubject } from '../fixtures/actors';
import { recordEvidence } from '../fixtures/evidence';
import {
  CANDIDATE_ID,
  CORRELATION_ID,
  OFFER_ID,
  REVISION_ID,
  STREAM_VERSION_ID,
  installRouteApi,
  type RouteApiOptions,
  type RouteView,
} from '../fixtures/route-state';
import { expect, test } from '../fixtures/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

type RouteCase = {
  evidence: string;
  actor: ActorSubject;
  path: string;
  heading: string;
};

type LoadingCase = RouteCase & {
  loadingLabel: string;
  delayPath: RegExp;
  view?: RouteView;
  loaded: (page: Page) => Locator;
};

const loadingCases: LoadingCase[] = [
  {
    evidence: 'PW-RT-01-L', actor: 'author.alex', path: '/streams', heading: 'Offer streams',
    loadingLabel: 'Loading published streams', delayPath: /\/api\/v1\/streams$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No published streams' }),
  },
  {
    evidence: 'PW-RT-02-L', actor: 'author.alex', path: '/offers/new', heading: 'Create offer',
    loadingLabel: 'Loading stream versions', delayPath: /\/api\/v1\/streams$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No selectable stream versions' }),
  },
  {
    evidence: 'PW-RT-03-L', actor: 'author.alex', path: `/offers/${OFFER_ID}/sources`, heading: 'Source intake',
    loadingLabel: 'Loading source requirements', delayPath: /\/api\/v1\/offers\/[^/]+$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No source versions uploaded' }),
  },
  {
    evidence: 'PW-RT-04-L', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/workspace`, heading: 'Offer workspace',
    loadingLabel: 'Loading offer workspace', delayPath: /\/api\/v1\/offers\/[^/]+$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No active revision' }),
  },
  {
    evidence: 'PW-RT-05-L', actor: 'author.alex', path: `/offers/${OFFER_ID}/revisions/${REVISION_ID}`, heading: 'Offer revision',
    loadingLabel: 'Loading immutable revision', delayPath: /\/api\/v1\/revisions\/[^/]+$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No content units' }),
  },
  {
    evidence: 'PW-RT-06-L', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/compare/${REVISION_ID}/${CANDIDATE_ID}`, heading: 'Compare revisions',
    loadingLabel: 'Building revision comparison', delayPath: /\/api\/v1\/revision-comparisons$/,
    view: 'empty', loaded: (page) => page.getByText('No material content changes.'),
  },
  {
    evidence: 'PW-RT-07-L', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/governance`, heading: 'Offer governance',
    loadingLabel: 'Loading gate and approval evidence', delayPath: /\/api\/v1\/offers\/[^/]+$/,
    loaded: (page) => page.getByRole('heading', { name: 'No gate evaluations' }),
  },
  {
    evidence: 'PW-RT-08-L', actor: 'approver.morgan', path: `/offers/${OFFER_ID}/exports`, heading: 'Offer exports',
    loadingLabel: 'Loading export package history', delayPath: /\/api\/v1\/offers\/[^/]+$/,
    view: 'approved-empty', loaded: (page) => page.getByRole('heading', { name: 'No export attempts' }),
  },
  {
    evidence: 'PW-RT-09-L', actor: 'author.alex', path: `/offers/${OFFER_ID}/trace`, heading: 'Offer trace',
    loadingLabel: 'Loading complete offer lineage', delayPath: /\/api\/v1\/offers\/[^/]+\/trace$/,
    loaded: (page) => page.getByRole('heading', { name: 'Offer created' }),
  },
  {
    evidence: 'PW-RT-10-L', actor: 'admin.sam', path: '/admin/streams', heading: 'Manage streams',
    loadingLabel: 'Loading stream definitions', delayPath: /\/api\/v1\/admin\/streams$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No stream definitions' }),
  },
  {
    evidence: 'PW-RT-11-L', actor: 'admin.sam', path: `/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`, heading: 'Stream Studio',
    loadingLabel: 'Loading guided stream configuration', delayPath: /\/api\/v1\/admin\/streams$/,
    view: 'blank-stream-version', loaded: (page) => page.getByRole('button', { name: 'Save draft' }),
  },
  {
    evidence: 'PW-RT-12-L', actor: 'admin.sam', path: '/admin/users', heading: 'Users and roles',
    loadingLabel: 'Loading users and role assignments', delayPath: /\/api\/v1\/admin\/users$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No users match this search' }),
  },
  {
    evidence: 'PW-RT-13-L', actor: 'author.alex', path: '/offers', heading: 'Offers',
    loadingLabel: 'Loading offers', delayPath: /\/api\/v1\/offers$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No offers found' }),
  },
  {
    evidence: 'PW-RT-14-L', actor: 'admin.sam', path: '/admin/audit', heading: 'Audit evidence',
    loadingLabel: 'Loading audit events', delayPath: /\/api\/v1\/audit-events$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'No audit events match' }),
  },
  {
    evidence: 'PW-RT-16-L', actor: 'author.alex', path: `/offers/${OFFER_ID}/overview`, heading: 'Offer overview',
    loadingLabel: 'Loading offer overview', delayPath: /\/api\/v1\/offers\/[^/]+\/dashboard$/,
    view: 'empty', loaded: (page) => page.getByRole('heading', { name: 'Start with source files' }),
  },
];

for (const routeCase of loadingCases) {
  test(`${routeCase.evidence} exposes a stable accessible loading state`, async ({ page, asActor }, testInfo) => {
    recordEvidence(testInfo, [routeCase.evidence]);
    await asActor(routeCase.actor);
    const api = await installRouteApi(page, {
      actor: routeCase.actor,
      view: routeCase.view,
      delay: { path: routeCase.delayPath },
    });

    await page.goto(routeCase.path);
    await expect(page.getByRole('heading', { name: routeCase.heading, exact: true })).toBeVisible();
    const loadingStatus = page.getByRole('status').filter({ hasText: routeCase.loadingLabel });
    await expect(loadingStatus).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);

    api.releaseDelay();
    await expect(loadingStatus).toHaveCount(0);
    await expect(routeCase.loaded(page)).toBeVisible();
    api.assertNoUnhandled();
  });
}

type EmptyCase = RouteCase & {
  view: RouteView;
  failure?: RouteApiOptions['failure'];
  check: (page: Page) => Promise<void>;
};

const emptyCases: EmptyCase[] = [
  {
    evidence: 'PW-RT-01-E', actor: 'author.alex', path: '/streams', heading: 'Offer streams', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No published streams' })).toBeVisible();
      await expect(page.getByRole('table', { name: 'Published offer streams' })).toHaveCount(0);
    },
  },
  {
    evidence: 'PW-RT-02-E', actor: 'author.alex', path: '/offers/new', heading: 'Create offer', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No selectable stream versions' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Create offer', exact: true })).toHaveCount(0);
    },
  },
  {
    evidence: 'PW-RT-03-E', actor: 'author.alex', path: `/offers/${OFFER_ID}/sources`, heading: 'Source intake', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('table', { name: 'Source input requirements' })).toBeVisible();
      await expect(page.getByText('Not supplied')).toHaveCount(2);
      await expect(page.getByRole('heading', { name: 'No source versions uploaded' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Upload source' }).first()).toBeDisabled();
    },
  },
  {
    evidence: 'PW-RT-04-E', actor: 'author.alex', path: `/offers/${OFFER_ID}/workspace`, heading: 'Offer workspace', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No active revision' })).toBeVisible();
      await expect(page.getByText('No revisions recorded.')).toBeVisible();
      await expect(page.getByText('No generation attempts recorded.')).toBeVisible();
      await expect(page.getByRole('radio', { name: 'Replay' })).not.toBeChecked();
      await expect(page.getByRole('radio', { name: 'Live' })).not.toBeChecked();
      await expect(page.getByRole('button', { name: 'Generate revision' })).toBeDisabled();
    },
  },
  {
    evidence: 'PW-RT-05-E', actor: 'author.alex', path: `/offers/${OFFER_ID}/revisions/${REVISION_ID}`, heading: 'Offer revision', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No content units' })).toBeVisible();
      await expect(page.getByText('This retained revision has no structured content units or citations.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'No feedback' })).toBeVisible();
    },
  },
  {
    evidence: 'PW-RT-06-E', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/compare/${REVISION_ID}/${CANDIDATE_ID}`, heading: 'Compare revisions', view: 'empty',
    check: async (page) => {
      await expect(page.getByText('No material content changes.')).toBeVisible();
      await expect(page.getByText('No citation changes.')).toBeVisible();
      await expect(page.getByText('No projected gate impact changes.')).toBeVisible();
      await expect(page.getByText(REVISION_ID)).toBeVisible();
      await expect(page.getByText(CANDIDATE_ID)).toBeVisible();
    },
  },
  {
    evidence: 'PW-RT-07-E', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/governance`, heading: 'Offer governance', view: 'default',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No gate evaluations' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'No approval decisions' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Evaluate gates' })).toBeEnabled();
    },
  },
  {
    evidence: 'PW-RT-08-E', actor: 'approver.morgan', path: `/offers/${OFFER_ID}/exports`, heading: 'Offer exports', view: 'approved-empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No export attempts' })).toBeVisible();
      await expect(page.getByText('DOCX, XLSX, and traceability manifest from one approved revision.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start final export' })).toBeEnabled();
    },
  },
  {
    evidence: 'PW-RT-09-E', actor: 'author.alex', path: `/offers/${OFFER_ID}/trace`, heading: 'Offer trace', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'Offer created' })).toBeVisible();
      await expect(page.getByText('No later source, generation, or decision evidence exists yet.')).toBeVisible();
      await expect(page.getByText(
        'No successful export package matches the active revision. Historical packages remain in the lineage.',
      )).toBeVisible();
    },
  },
  {
    evidence: 'PW-RT-10-E', actor: 'admin.sam', path: '/admin/streams', heading: 'Manage streams', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No stream definitions' })).toBeVisible();
      await expect(page.getByText('Start blank or duplicate a published stream when one becomes available.')).toBeVisible();
      await page.getByRole('button', { name: 'Start blank' }).first().click();
      await expect(page.getByRole('heading', { name: 'Start a blank stream' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Open guided studio' })).toBeEnabled();
    },
  },
  {
    evidence: 'PW-RT-11-E', actor: 'admin.sam', path: `/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`, heading: 'Stream Studio', view: 'blank-stream-version',
    check: async (page) => {
      await expect(page.getByLabel('Stream name')).toHaveValue('');
      await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled();
      await page.getByRole('button', { name: 'Files Needed' }).click();
      await expect(page).toHaveURL(/\?step=files$/);
      await expect(page.getByRole('heading', { name: 'No files required yet' })).toBeVisible();
      await page.getByRole('button', { name: 'Review' }).click();
      await expect(page).toHaveURL(/\?step=review$/);
      await expect(page.getByRole('heading', { name: /issues need attention/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Publish stream' })).toBeDisabled();
      await expect(page.getByText('DRAFT', { exact: true })).toBeVisible();
      await expect(page.getByText('PUBLISHED', { exact: true })).toHaveCount(0);
    },
  },
  {
    evidence: 'PW-RT-12-E', actor: 'admin.sam', path: '/admin/users', heading: 'Users and roles', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No users match this search' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'No role assignments' })).toBeVisible();
      await expect(page.getByLabel('Search users')).toBeVisible();
    },
  },
  {
    evidence: 'PW-RT-13-E', actor: 'author.alex', path: '/offers', heading: 'Offers', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No offers found' })).toBeVisible();
      await expect(page.getByText('No offers are visible to this actor.')).toBeVisible();
      await expect(page.getByLabel('No offers found').getByRole('link', { name: 'Create offer' })).toBeVisible();
    },
  },
  {
    evidence: 'PW-RT-14-E', actor: 'admin.sam', path: '/admin/audit', heading: 'Audit evidence', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'No audit events match' })).toBeVisible();
      await expect(page.getByLabel('Offer ID')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Apply filters' })).toBeEnabled();
    },
  },
  {
    evidence: 'PW-RT-16-E', actor: 'author.alex', path: `/offers/${OFFER_ID}/overview`, heading: 'Offer overview', view: 'empty',
    check: async (page) => {
      await expect(page.getByRole('heading', { name: 'Start with source files' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Add source files' })).toBeVisible();
      await expect(page.getByText('0 of 2 ready')).toBeVisible();
    },
  },
];

for (const routeCase of emptyCases) {
  test(`${routeCase.evidence} renders a truthful empty state`, async ({ page, asActor, diagnostics }, testInfo) => {
    recordEvidence(testInfo, [routeCase.evidence]);
    await asActor(routeCase.actor);
    if (routeCase.failure) diagnostics.allowHttpFailure(routeCase.failure.path, routeCase.failure.status);
    const api = await installRouteApi(page, {
      actor: routeCase.actor,
      view: routeCase.view,
      failure: routeCase.failure,
    });

    await page.goto(routeCase.path);
    await expect(page.getByRole('heading', { name: routeCase.heading, exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await routeCase.check(page);
    api.assertNoUnhandled();
  });
}

type DenialCase = RouteCase & {
  denyPath?: RegExp;
  protectedContent: (page: Page) => Locator;
};

const denialCases: DenialCase[] = [
  {
    evidence: 'PW-RT-01-D', actor: 'author.alex', path: '/streams', heading: 'Offer streams',
    denyPath: /\/api\/v1\/streams$/, protectedContent: (page) => page.getByRole('table', { name: 'Published offer streams' }),
  },
  {
    evidence: 'PW-RT-02-D', actor: 'reviewer.riley', path: '/offers/new', heading: 'Create offer',
    protectedContent: (page) => page.getByRole('heading', { name: 'Create offer' }),
  },
  {
    evidence: 'PW-RT-03-D', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/sources`, heading: 'Source intake',
    protectedContent: (page) => page.getByRole('heading', { name: 'Source intake' }),
  },
  {
    evidence: 'PW-RT-04-D', actor: 'admin.sam', path: `/offers/${OFFER_ID}/workspace`, heading: 'Offer workspace',
    protectedContent: (page) => page.getByRole('heading', { name: 'Offer workspace' }),
  },
  {
    evidence: 'PW-RT-05-D', actor: 'author.alex', path: `/offers/${OFFER_ID}/revisions/${REVISION_ID}`, heading: 'Offer revision',
    denyPath: /\/api\/v1\/revisions\/[^/]+$/, protectedContent: (page) => page.getByRole('heading', { name: 'Content and source support' }),
  },
  {
    evidence: 'PW-RT-06-D', actor: 'author.alex', path: `/offers/${OFFER_ID}/compare/${REVISION_ID}/${CANDIDATE_ID}`, heading: 'Compare revisions',
    protectedContent: (page) => page.getByRole('heading', { name: 'Compare revisions' }),
  },
  {
    evidence: 'PW-RT-07-D', actor: 'admin.sam', path: `/offers/${OFFER_ID}/governance`, heading: 'Offer governance',
    protectedContent: (page) => page.getByRole('heading', { name: 'Offer governance' }),
  },
  {
    evidence: 'PW-RT-08-D', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/exports`, heading: 'Offer exports',
    protectedContent: (page) => page.getByRole('heading', { name: 'Offer exports' }),
  },
  {
    evidence: 'PW-RT-09-D', actor: 'author.alex', path: `/offers/${OFFER_ID}/trace`, heading: 'Offer trace',
    denyPath: /\/api\/v1\/offers\/[^/]+\/trace$/, protectedContent: (page) => page.getByRole('heading', { name: 'Integrity summary' }),
  },
  {
    evidence: 'PW-RT-10-D', actor: 'author.alex', path: '/admin/streams', heading: 'Manage streams',
    protectedContent: (page) => page.getByRole('heading', { name: 'Manage streams' }),
  },
  {
    evidence: 'PW-RT-11-D', actor: 'reviewer.riley', path: `/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`, heading: 'Stream version',
    protectedContent: (page) => page.getByRole('heading', { name: 'Stream version' }),
  },
  {
    evidence: 'PW-RT-12-D', actor: 'author.alex', path: '/admin/users', heading: 'Users and roles',
    protectedContent: (page) => page.getByRole('heading', { name: 'Users and roles' }),
  },
  {
    evidence: 'PW-RT-13-D', actor: 'author.alex', path: '/offers', heading: 'Offers',
    denyPath: /\/api\/v1\/offers$/, protectedContent: (page) => page.getByRole('table', { name: 'Offers' }),
  },
  {
    evidence: 'PW-RT-14-D', actor: 'author.alex', path: '/admin/audit', heading: 'Audit evidence',
    protectedContent: (page) => page.getByRole('heading', { name: 'Audit evidence' }),
  },
  {
    evidence: 'PW-RT-16-D', actor: 'author.alex', path: `/offers/${OFFER_ID}/overview`, heading: 'Offer overview',
    denyPath: /\/api\/v1\/offers\/[^/]+\/dashboard$/,
    protectedContent: (page) => page.getByRole('heading', { name: 'Progress' }),
  },
];

for (const routeCase of denialCases) {
  test(`${routeCase.evidence} blocks protected content for the wrong actor`, async ({ page, asActor, diagnostics }, testInfo) => {
    recordEvidence(testInfo, [routeCase.evidence]);
    await asActor(routeCase.actor);
    if (routeCase.denyPath) diagnostics.allowHttpFailure(routeCase.denyPath, 403);
    const api = await installRouteApi(page, {
      actor: routeCase.actor,
      deny: routeCase.denyPath ? { path: routeCase.denyPath } : undefined,
    });

    await page.goto(routeCase.path);
    if (routeCase.denyPath) {
      await expect(page.getByRole('alert')).toContainText('not authorized');
      await expect(page).toHaveURL(new RegExp(`${routeCase.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
    } else {
      await expect(page).toHaveURL(/\/error\?code=ACCESS_DENIED/);
      await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Return to streams' })).toBeVisible();
    }
    await expect(routeCase.protectedContent(page)).toHaveCount(0);
    api.assertNoUnhandled();
  });
}

type GenericFailureCase = RouteCase & {
  failurePath: RegExp;
  recovered: (page: Page) => Locator;
};

const genericFailureCases: GenericFailureCase[] = [
  {
    evidence: 'PW-RT-01-F', actor: 'author.alex', path: '/streams', heading: 'Offer streams',
    failurePath: /\/api\/v1\/streams$/, recovered: (page) => page.getByRole('heading', { name: 'No published streams' }),
  },
  {
    evidence: 'PW-RT-04-F', actor: 'author.alex', path: `/offers/${OFFER_ID}/workspace`, heading: 'Offer workspace',
    failurePath: /\/api\/v1\/offers\/[^/]+$/, recovered: (page) => page.getByRole('heading', { name: 'No active revision' }),
  },
  {
    evidence: 'PW-RT-05-F', actor: 'author.alex', path: `/offers/${OFFER_ID}/revisions/${REVISION_ID}`, heading: 'Offer revision',
    failurePath: /\/api\/v1\/revisions\/[^/]+$/, recovered: (page) => page.getByRole('heading', { name: 'No content units' }),
  },
  {
    evidence: 'PW-RT-06-F', actor: 'reviewer.riley', path: `/offers/${OFFER_ID}/compare/${REVISION_ID}/${CANDIDATE_ID}`, heading: 'Compare revisions',
    failurePath: /\/api\/v1\/revision-comparisons$/, recovered: (page) => page.getByText('No material content changes.'),
  },
  {
    evidence: 'PW-RT-09-F', actor: 'author.alex', path: `/offers/${OFFER_ID}/trace`, heading: 'Offer trace',
    failurePath: /\/api\/v1\/offers\/[^/]+\/trace$/, recovered: (page) => page.getByRole('heading', { name: 'Offer created' }),
  },
  {
    evidence: 'PW-RT-10-F', actor: 'admin.sam', path: '/admin/streams', heading: 'Manage streams',
    failurePath: /\/api\/v1\/admin\/streams$/, recovered: (page) => page.getByRole('heading', { name: 'No stream definitions' }),
  },
  {
    evidence: 'PW-RT-12-F', actor: 'admin.sam', path: '/admin/users', heading: 'Users and roles',
    failurePath: /\/api\/v1\/admin\/users$/, recovered: (page) => page.getByRole('heading', { name: 'No users match this search' }),
  },
  {
    evidence: 'PW-RT-13-F', actor: 'author.alex', path: '/offers', heading: 'Offers',
    failurePath: /\/api\/v1\/offers$/, recovered: (page) => page.getByRole('heading', { name: 'No offers found' }),
  },
  {
    evidence: 'PW-RT-14-F', actor: 'admin.sam', path: '/admin/audit', heading: 'Audit evidence',
    failurePath: /\/api\/v1\/audit-events$/, recovered: (page) => page.getByRole('heading', { name: 'No audit events match' }),
  },
  {
    evidence: 'PW-RT-16-F', actor: 'author.alex', path: `/offers/${OFFER_ID}/overview`, heading: 'Offer overview',
    failurePath: /\/api\/v1\/offers\/[^/]+\/dashboard$/,
    recovered: (page) => page.getByRole('heading', { name: 'Start with source files' }),
  },
];

for (const routeCase of genericFailureCases) {
  test(`${routeCase.evidence} renders a typed failure and a working retry`, async ({ page, asActor, diagnostics }, testInfo) => {
    recordEvidence(testInfo, [routeCase.evidence]);
    diagnostics.allowHttpFailure(routeCase.failurePath, 503);
    await asActor(routeCase.actor);
    const detail = `${routeCase.heading} data is temporarily unavailable.`;
    const api = await installRouteApi(page, {
      actor: routeCase.actor,
      view: 'empty',
      failure: { path: routeCase.failurePath, detail },
    });

    await page.goto(routeCase.path);
    await expect(page.getByRole('heading', { name: routeCase.heading, exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText(detail);
    await expect(page.getByRole('alert')).toContainText(CORRELATION_ID);
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(routeCase.recovered(page)).toBeVisible();
    api.assertNoUnhandled();
  });
}

test('offer creation failure preserves inputs and retries the same command', async ({ page, asActor, diagnostics }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-02-F']);
  diagnostics.allowHttpFailure(/\/api\/v1\/offers$/, 503);
  await asActor('author.alex');
  const api = await installRouteApi(page, {
    actor: 'author.alex',
    failure: { path: /\/api\/v1\/offers$/, method: 'POST', detail: 'Offer creation is temporarily unavailable.' },
  });

  await page.goto('/offers/new');
  await page.getByLabel('Offer title').fill('Retained maintenance offer');
  await page.getByLabel('Published stream version').selectOption(STREAM_VERSION_ID);
  await page.getByRole('button', { name: 'Create offer', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Offer creation is temporarily unavailable.');
  await expect(page.getByLabel('Offer title')).toHaveValue('Retained maintenance offer');
  await expect(page.getByLabel('Published stream version')).toHaveValue(STREAM_VERSION_ID);

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page).toHaveURL(new RegExp(`/offers/${OFFER_ID}/sources$`));
  api.assertNoUnhandled();
});

test('failed source processing names the source and exposes replacement recovery', async ({ page, asActor }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-03-F']);
  await asActor('author.alex');
  const api = await installRouteApi(page, { actor: 'author.alex', view: 'source-failure' });

  await page.goto(`/offers/${OFFER_ID}/sources`);
  await expect(page.getByText('Extractor could not read requirements.txt.')).toBeVisible();
  await expect(page.getByText('requirements.txt').first()).toBeVisible();
  await page.getByLabel('Replacement file').setInputFiles({
    name: 'requirements-v2.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('replacement requirements'),
  });
  await expect(page.getByRole('button', { name: 'Replace source' })).toBeEnabled();
  api.assertNoUnhandled();
});

test('gate command failure remains local and leaves evaluation state unchanged', async ({ page, asActor, diagnostics }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-07-F']);
  diagnostics.allowHttpFailure(/\/api\/v1\/revisions\/[^/]+\/gate-evaluations$/, 503);
  await asActor('reviewer.riley');
  const api = await installRouteApi(page, {
    actor: 'reviewer.riley',
    failure: {
      path: /\/api\/v1\/revisions\/[^/]+\/gate-evaluations$/,
      method: 'POST',
      detail: 'Gate evaluation is temporarily unavailable.',
    },
  });

  await page.goto(`/offers/${OFFER_ID}/governance`);
  await page.getByRole('button', { name: 'Evaluate gates' }).click();
  await expect(page.getByRole('alert')).toContainText('Gate evaluation is temporarily unavailable.');
  await expect(page.getByRole('heading', { name: 'No gate evaluations' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Evaluate gates' })).toBeEnabled();
  await expect(page.getByText('A successful gate evaluation is required before approval.')).toBeVisible();
  api.assertNoUnhandled();
});

test('partial export failure retains real assets and exposes a valid retry', async ({ page, asActor }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-08-F']);
  await asActor('approver.morgan');
  const api = await installRouteApi(page, { actor: 'approver.morgan', view: 'partial-export' });

  await page.goto(`/offers/${OFFER_ID}/exports`);
  await expect(page.getByText('XLSX rendering failed after the DOCX asset was stored.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download DOCX' })).toBeVisible();
  await expect(page.getByText('The renderer rejected the pricing workbook.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download XLSX' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start final export' })).toBeEnabled();
  api.assertNoUnhandled();
});

test('stream draft validation failure retains edits and permits a corrected retry', async ({ page, asActor, diagnostics }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-11-F']);
  diagnostics.allowHttpFailure(/\/api\/v1\/admin\/stream-versions\/[^/]+$/, 422);
  await asActor('admin.sam');
  const api = await installRouteApi(page, {
    actor: 'admin.sam',
    failure: {
      path: /\/api\/v1\/admin\/stream-versions\/[^/]+$/,
      method: 'PUT',
      status: 422,
      code: 'STREAM_VERSION_INVALID',
      detail: 'The stream version contains invalid definitions.',
      violations: [
        { field: 'inputs[0].acceptedMediaTypes', message: 'At least one media type is required.' },
        { field: 'deliverables', message: 'DOCX and XLSX are required.' },
      ],
    },
  });

  await page.goto(`/admin/streams/light_maintenance_response/versions/${STREAM_VERSION_ID}`);
  await page.getByLabel('Stream name').fill('Retained draft edit');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('alert')).toContainText('The stream version contains invalid definitions.');
  await expect(page.getByRole('alert')).toContainText('At least one media type is required.');
  await expect(page.getByRole('alert')).toContainText('DOCX and XLSX are required.');
  await expect(page.getByLabel('Stream name')).toHaveValue('Retained draft edit');
  await expect(page.getByRole('button', { name: 'Save draft' })).toBeEnabled();

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  api.assertNoUnhandled();
});

test('typed bootstrap failure renders correlation-aware safe recovery', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-15-S']);
  const api = await installRouteApi(page);

  await page.goto(`/error?code=BOOTSTRAP_FAILED&correlationId=${CORRELATION_ID}&returnUrl=/streams`);
  await expect(page.getByRole('heading', { name: 'Service unavailable' })).toBeVisible();
  await expect(page.getByText(`Correlation ${CORRELATION_ID}`)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Return to streams' })).toHaveAttribute('href', '/streams');
  await expect(page.getByRole('button', { name: 'Check access' })).toBeEnabled();
  api.assertNoUnhandled();
});

test('error recovery probe exposes labeled bounded progress', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-15-L']);
  const api = await installRouteApi(page, {
    delay: { path: /\/api\/v1\/session$/, after: 1 },
  });

  await page.goto('/error?code=BOOTSTRAP_FAILED&returnUrl=/streams');
  await page.getByRole('button', { name: 'Check access' }).click();
  await expect(page.getByRole('button', { name: 'Checking access' })).toBeDisabled();
  api.releaseDelay();
  await expect(page).toHaveURL(/\/streams$/);
  await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
  api.assertNoUnhandled();
});

test('direct error route remains neutral without fabricated context', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-15-E']);
  const api = await installRouteApi(page);

  await page.goto('/error');
  await expect(page.getByRole('heading', { name: 'No active error' })).toBeVisible();
  await expect(page.getByText('There is no retained navigation or bootstrap failure to display.')).toBeVisible();
  await expect(page.locator('main').getByText(/Correlation/)).toHaveCount(0);
  api.assertNoUnhandled();
});

test('authentication denial error reveals no protected prior-route evidence', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-15-D']);
  const api = await installRouteApi(page);

  await page.goto(`/error?code=ACCESS_DENIED&returnUrl=/offers/${OFFER_ID}/revisions/${REVISION_ID}`);
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByText(OFFER_ID)).toHaveCount(0);
  await expect(page.getByText(REVISION_ID)).toHaveCount(0);
  await expect(page.locator('main').getByText(/Correlation/)).toHaveCount(0);
  api.assertNoUnhandled();
});

test('failed recovery remains truthful without redirect loops or success claims', async ({ page, diagnostics }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-15-F']);
  diagnostics.allowHttpFailure(/\/api\/v1\/session$/, 503);
  const api = await installRouteApi(page, {
    failure: { path: /\/api\/v1\/session$/, always: true, detail: 'Session recovery is unavailable.' },
  });

  await page.goto('/error?code=BOOTSTRAP_FAILED&returnUrl=/streams');
  await page.getByRole('button', { name: 'Check access' }).click();
  await expect(page.getByText('Recovery probe failed. The service remains unavailable.')).toBeVisible();
  await expect(page.getByText('Service access is available again.')).toHaveCount(0);
  await expect(page).toHaveURL(/\/error\?/);
  await expect(page.getByRole('button', { name: 'Check access' })).toBeEnabled();
  api.assertNoUnhandled();
});

test('root redirects once to the canonical stream catalog', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-COMPAT-001']);
  const api = await installRouteApi(page, { view: 'empty' });

  await page.goto('/');
  await expect(page).toHaveURL(/\/streams$/);
  await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
  const catalogReads = api.requests.filter((request) => new URL(request.url()).pathname === '/api/v1/streams');
  expect(catalogReads).toHaveLength(1);
  api.assertNoUnhandled();
});

test('admin compatibility redirect is guarded before reaching canonical administration', async ({ page, switchActor }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-COMPAT-002']);
  const api = await installRouteApi(page, { actor: 'author.alex', view: 'empty' });

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/error\?code=ACCESS_DENIED/);
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();

  await switchActor('admin.sam');
  await expect(page.getByLabel('Current user')).toContainText('Sam Admin');
  await expect(page.getByRole('heading', { name: 'No published streams' })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/streams$/);
  await expect(page.getByRole('heading', { name: 'Manage streams' })).toBeVisible();
  api.assertNoUnhandled();
});

test('wildcard navigation reaches the canonical shell without a blank route or loop', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-COMPAT-003']);
  const api = await installRouteApi(page, { view: 'empty' });

  await page.goto('/this-route-does-not-exist');
  await expect(page).toHaveURL(/\/streams$/);
  await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
  await expect(page.locator('main')).not.toBeEmpty();
  api.assertNoUnhandled();
});

type RetiredRouteCase = {
  evidence: string;
  paths: string[];
  forbiddenRequest: RegExp;
};

const retiredRouteCases: RetiredRouteCase[] = [
  { evidence: 'PW-RT-RETIRE-001', paths: ['/stream/light', '/runs/legacy-run'], forbiddenRequest: /\/(stream|runs)\// },
  { evidence: 'PW-RT-RETIRE-002', paths: ['/document-viewer/legacy-document'], forbiddenRequest: /document-viewer|documents\/legacy/ },
  { evidence: 'PW-RT-RETIRE-003', paths: ['/admin/dashboard', '/admin/analytics', '/admin/domains'], forbiddenRequest: /dashboard|analytics|domains/ },
  { evidence: 'PW-RT-RETIRE-004', paths: ['/admin/feedback', '/admin/training'], forbiddenRequest: /global-feedback|training/ },
  { evidence: 'PW-RT-RETIRE-005', paths: ['/admin/blueprints', '/admin/blueprints/legacy', '/admin/graph'], forbiddenRequest: /blueprint|graph/ },
  { evidence: 'PW-RT-RETIRE-006', paths: ['/admin/flows', '/admin/flows/stream/light', '/admin/flows/run/legacy'], forbiddenRequest: /\/flows|flow-/ },
  { evidence: 'PW-RT-RETIRE-007', paths: ['/admin/flows/architecture', '/admin/flows/pipeline', '/admin/flows/training'], forbiddenRequest: /architecture-flow|pipeline-flow|training-flow/ },
  { evidence: 'PW-RT-RETIRE-008', paths: ['/admin/document-config'], forbiddenRequest: /document-config/ },
  { evidence: 'PW-RT-RETIRE-009', paths: ['/admin/users/legacy-user'], forbiddenRequest: /\/admin\/users\/legacy-user/ },
];

for (const routeCase of retiredRouteCases) {
  test(`${routeCase.evidence} keeps retired routes and APIs absent`, async ({ page }, testInfo) => {
    recordEvidence(testInfo, [routeCase.evidence]);
    const api = await installRouteApi(page, { view: 'empty' });
    const requestedApiPaths: string[] = [];
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if (pathname.startsWith('/api/')) requestedApiPaths.push(pathname);
    });

    for (const path of routeCase.paths) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/streams$/);
      await expect(page.getByRole('heading', { name: 'Offer streams' })).toBeVisible();
    }
    expect(requestedApiPaths.some((path) => routeCase.forbiddenRequest.test(path))).toBe(false);
    await expect(page.getByRole('heading', { name: /Document viewer|Blueprint|Graph|Training|Analytics|Flow/i })).toHaveCount(0);
    api.assertNoUnhandled();
  });
}

test('the retired crafted runtime has no application, build target, or Playwright project', async ({ page }, testInfo) => {
  recordEvidence(testInfo, ['PW-RT-RETIRE-010']);
  const packageJson = readFileSync(join(root, 'package.json'), 'utf8');
  const playwrightConfig = readFileSync(join(root, 'tests/e2e/playwright.config.ts'), 'utf8');
  const api = await installRouteApi(page, { view: 'empty' });

  expect(existsSync(join(root, 'apps/frontend-crafted'))).toBe(false);
  expect(packageJson).not.toContain('frontend-crafted');
  expect(playwrightConfig).not.toContain('frontend-crafted');
  await page.goto('/crafted');
  await expect(page).toHaveURL(/\/streams$/);
  await expect(page.getByRole('link', { name: 'Elcathon offer operations' })).toBeVisible();
  await expect(page.getByText(/crafted/i)).toHaveCount(0);
  api.assertNoUnhandled();
});
