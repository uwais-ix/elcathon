import { signal } from '@angular/core';

import { ApiFailure } from './api.service';

export class AsyncResource<T> {
  readonly data = signal<T | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiFailure | null>(null);

  async load(work: () => Promise<T>): Promise<T | null> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const value = await work();
      this.data.set(value);
      return value;
    } catch (error) {
      this.error.set(
        error instanceof ApiFailure
          ? error
          : new ApiFailure(0, 'NETWORK_ERROR', null, 'Check the service and retry.', [], String(error)),
      );
      return null;
    } finally {
      this.loading.set(false);
    }
  }
}
