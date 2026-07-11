import { inject, Injectable } from '@angular/core';

import {
  createOfferApiClient,
  type components,
  type OfferApiClient,
} from '@elcathon/api-client';

import { AuthStore } from './auth.store';

type Problem = components['schemas']['Problem'];
type SourceVersion = components['schemas']['SourceVersion'];

interface ApiResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly correlationId: string | null,
    readonly recovery: string | null,
    readonly violations: readonly { field: string; message: string }[],
    message: string,
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly auth = inject(AuthStore);
  readonly client: OfferApiClient = createOfferApiClient({
    getAccessToken: () => this.auth.accessToken(),
    getTestActor: () => this.auth.testActor(),
  });

  async request<T>(request: Promise<ApiResult<T>>): Promise<T> {
    const result = await request;
    if (result.data !== undefined) {
      return result.data;
    }
    throw this.failure(result.response, result.error);
  }

  async pollUntil<T>(
    load: () => Promise<T>,
    terminal: (value: T) => boolean,
    onUpdate: (value: T) => void,
    options: { intervalMs?: number; maxAttempts?: number } = {},
  ): Promise<T> {
    const intervalMs = options.intervalMs ?? 750;
    const maxAttempts = options.maxAttempts ?? 160;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const value = await load();
      onUpdate(value);
      if (terminal(value)) return value;
      await new Promise((resolve) => window.setTimeout(resolve, intervalMs));
    }
    throw new ApiFailure(
      408,
      'OPERATION_TIMEOUT',
      null,
      'The operation is still persisted. Reload this page to resume status checks.',
      [],
      'The operation did not reach a terminal state before the status check timed out.',
    );
  }

  async uploadSource(
    offerId: string,
    inputDefinitionKey: string,
    logicalName: string,
    file: File,
    sourceResourceId?: string,
  ): Promise<SourceVersion> {
    return this.request(
      this.client.POST('/api/v1/offers/{offerId}/source-versions', {
        params: { path: { offerId }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: {
          inputDefinitionKey,
          logicalName,
          file: file as unknown as string,
          sourceResourceId,
        },
        bodySerializer(body) {
          const form = new FormData();
          form.set('inputDefinitionKey', body.inputDefinitionKey);
          form.set('logicalName', body.logicalName);
          form.set('file', file, file.name);
          if (body.sourceResourceId) {
            form.set('sourceResourceId', body.sourceResourceId);
          }
          return form;
        },
      }),
    );
  }

  async downloadExportAsset(assetId: string, fileName: string): Promise<void> {
    const result = await this.client.GET('/api/v1/export-assets/{exportAssetId}/content', {
      params: { path: { exportAssetId: assetId } },
      parseAs: 'blob',
    });
    if (!result.data) {
      throw this.failure(result.response, result.error);
    }
    const blob = result.data instanceof Blob ? result.data : new Blob([result.data]);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  private failure(response: Response, body: unknown): ApiFailure {
    const problem = this.isProblem(body) ? body : null;
    return new ApiFailure(
      response.status,
      problem?.code ?? 'REQUEST_FAILED',
      problem?.correlationId ?? response.headers.get('X-Correlation-ID'),
      problem?.recovery ?? null,
      problem?.violations ?? [],
      problem?.detail ?? problem?.title ?? `Request failed with status ${response.status}`,
    );
  }

  private isProblem(value: unknown): value is Problem {
    return Boolean(
      value &&
        typeof value === 'object' &&
        'code' in value &&
        'status' in value &&
        'title' in value,
    );
  }
}
