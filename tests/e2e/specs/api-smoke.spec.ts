import { test, expect } from '@playwright/test';

const API = 'http://localhost:8080';

test('GET /api/domains returns seeded domains', async ({ request }) => {
  const res = await request.get(`${API}/api/domains`);
  expect(res.ok()).toBeTruthy();
  const data = await res.json();
  expect(data.length).toBeGreaterThanOrEqual(2);
  expect(data.some((d: any) => d.key === 'light')).toBeTruthy();
});

test('GET /api/streams returns seeded streams', async ({ request }) => {
  const res = await request.get(`${API}/api/streams`);
  expect(res.ok()).toBeTruthy();
  const data = await res.json();
  expect(data.some((s: any) => s.key === 'light_maintenance_response')).toBeTruthy();
});

test('POST /api/runs creates a run', async ({ request }) => {
  const res = await request.post(`${API}/api/runs`, {
    data: { streamKey: 'light_maintenance_response' }
  });
  expect(res.ok()).toBeTruthy();
  const run = await res.json();
  expect(run.id).toBeDefined();
  expect(run.streamKey).toBe('light_maintenance_response');
});

test('full vertical slice smoke test', async ({ request }) => {
  const runRes = await request.post(`${API}/api/runs`, {
    data: { streamKey: 'light_maintenance_response' }
  });
  expect(runRes.ok()).toBeTruthy();
  const run = await runRes.json();

  const artRes = await request.get(`${API}/api/runs/${run.id}/artifacts`);
  expect(artRes.ok()).toBeTruthy();
  const artifacts = await artRes.json();
  expect(artifacts.length).toBeGreaterThan(0);

  const gatesRes = await request.get(`${API}/api/runs/${run.id}/gates`);
  expect(gatesRes.ok()).toBeTruthy();
  const gates = await gatesRes.json();
  expect(gates.length).toBeGreaterThan(0);
});

test('GET /api/admin/users returns seeded users', async ({ request }) => {
  const res = await request.get(`${API}/api/admin/users`);
  expect(res.ok()).toBeTruthy();
  const data = await res.json();
  expect(data.content.some((u: any) => u.username === 'admin')).toBeTruthy();
});

test('GET /api/admin/audit returns entries', async ({ request }) => {
  const res = await request.get(`${API}/api/admin/audit`);
  expect(res.ok()).toBeTruthy();
});

test('POST /api/admin/feedback creates feedback', async ({ request }) => {
  const runRes = await request.post(`${API}/api/runs`, {
    data: { streamKey: 'light_maintenance_response' }
  });
  const run = await runRes.json();

  const res = await request.post(`${API}/api/admin/feedback`, {
    data: { runId: run.id, artifactId: null, rating: 4, comment: 'Great analysis' }
  });
  expect(res.ok()).toBeTruthy();
  const fb = await res.json();
  expect(fb.rating).toBe(4);
});

test('POST /api/admin/suggestions/generate generates suggestions', async ({ request }) => {
  const runRes = await request.post(`${API}/api/runs`, {
    data: { streamKey: 'light_maintenance_response' }
  });
  const run = await runRes.json();

  const res = await request.post(`${API}/api/admin/suggestions/generate/${run.id}`);
  expect(res.ok()).toBeTruthy();
});
