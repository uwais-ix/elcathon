import { expect, type TestInfo } from '@playwright/test';

export function recordEvidence(testInfo: TestInfo, ids: readonly string[]): void {
  expect(ids, 'a test must own at least one stable evidence ID').not.toHaveLength(0);
  expect(new Set(ids).size, 'evidence IDs owned by one test must be unique').toBe(ids.length);
  testInfo.annotations.push({ type: 'evidence', description: ids.join(',') });
}
