import { ApiFailure } from './api.service';
import { AsyncResource } from './async-resource';

describe('AsyncResource', () => {
  it('publishes async success without manual change detection hooks', async () => {
    const resource = new AsyncResource<string[]>();

    const result = await resource.load(async () => ['stream-v1']);

    expect(result).toEqual(['stream-v1']);
    expect(resource.data()).toEqual(['stream-v1']);
    expect(resource.loading()).toBe(false);
    expect(resource.error()).toBeNull();
  });

  it('keeps typed failure evidence and clears the loading state', async () => {
    const resource = new AsyncResource<string[]>();
    const failure = new ApiFailure(503, 'STREAMS_UNAVAILABLE', 'correlation-1', 'Retry later.', [], 'Unavailable');

    const result = await resource.load(() => Promise.reject(failure));

    expect(result).toBeNull();
    expect(resource.data()).toBeNull();
    expect(resource.error()).toBe(failure);
    expect(resource.loading()).toBe(false);
  });
});
