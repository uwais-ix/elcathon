import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { ApiService } from '../core/api.service';
import { AuthStore } from '../core/auth.store';
import { StreamsPage } from './streams.page';

type StreamSummary = components['schemas']['StreamSummary'];

const STREAM: StreamSummary = {
  streamKey: 'light_maintenance_response',
  name: 'Light maintenance response',
  description: 'Maintenance response offer',
  versionId: '00000000-0000-0000-0000-000000000001',
  versionNumber: 1,
  definitionHash: 'a'.repeat(64),
};

describe('StreamsPage', () => {
  it('renders async stream data in the OnPush view', async () => {
    const api = {
      client: { GET: vi.fn().mockResolvedValue({ data: [STREAM], response: new Response() }) },
      request: async (request: Promise<{ data: StreamSummary[] }>) => (await request).data,
    };
    const auth = { hasRole: (role: string) => role === 'AUTHOR' };
    await TestBed.configureTestingModule({
      imports: [StreamsPage],
      providers: [provideRouter([]), { provide: ApiService, useValue: api }, { provide: AuthStore, useValue: auth }],
    }).compileComponents();

    const fixture = TestBed.createComponent(StreamsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const table = fixture.nativeElement.querySelector('table') as HTMLTableElement;
    expect(table.getAttribute('aria-label')).toBe('Published offer streams');
    expect(table.textContent).toContain('Light maintenance response');
    expect(fixture.nativeElement.textContent).toContain('Create offer');
  });
});
