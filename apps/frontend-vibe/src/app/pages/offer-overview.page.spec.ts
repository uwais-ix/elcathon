import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { OfferOverviewPage } from './offer-overview.page';

type OfferDashboard = components['schemas']['OfferDashboard'];

const dashboard: OfferDashboard = {
  offer: {
    id: '00000000-0000-4000-8000-000000000001', reference: 'OFF-1', title: 'Maintenance offer',
    streamVersionId: '00000000-0000-4000-8000-000000000002', streamKey: 'maintenance',
    streamVersionNumber: 1, state: 'DRAFT', lockVersion: 0, createdAt: '2026-07-11T10:00:00Z',
    createdBy: '00000000-0000-4000-8000-000000000003',
  },
  progress: [{ key: 'SOURCES', label: 'Sources', status: 'NOT_STARTED' }],
  sources: { required: 1, ready: 0, processing: 0, failed: 0 },
  revisions: { total: 0, candidates: 0 },
  feedback: { total: 0, blocking: 0 },
  gates: { blockingFailures: 0, advisoryWarnings: 0, eligibleForApproval: false },
  approval: { status: 'NOT_READY' },
  exports: { status: 'NOT_READY', requiredAssets: 3, availableAssets: 0, failedAssets: 0 },
  recentActivity: [],
  nextAction: { key: 'ADD_SOURCES', label: 'Add source files', href: '/offers/offer-1/sources', allowedRoles: ['AUTHOR'] },
  views: [{ key: 'OVERVIEW', label: 'Overview', href: '/offers/offer-1/overview', visible: true }],
};

describe('OfferOverviewPage', () => {
  it('renders the new-offer action and source starting point', async () => {
    const api = {
      client: { GET: vi.fn().mockResolvedValue({ data: dashboard, response: {} }) },
      request: vi.fn(async (request: Promise<{ data: OfferDashboard }>) => (await request).data),
    };
    await TestBed.configureTestingModule({
      imports: [OfferOverviewPage],
      providers: [provideRouter([]), { provide: ApiService, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(OfferOverviewPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Offer overview');
    expect(fixture.nativeElement.textContent).toContain('Start with source files');
    expect(fixture.nativeElement.textContent).toContain('Add source files');
  });
});
