import http from 'k6/http';
import { check, sleep } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const endpoints = [
    '/api/domains',
    '/api/streams',
    '/api/admin/users',
    '/api/admin/audit',
    '/api/admin/feedback',
    '/api/admin/dashboard/summary',
  ];

  for (const ep of endpoints) {
    const res = http.get(`${API_BASE}${ep}`);
    check(res, {
      [`GET ${ep} status is 200`]: (r) => r.status === 200,
      [`GET ${ep} duration < 500ms`]: (r) => r.timings.duration < 500,
    });
  }

  const runRes = http.post(`${API_BASE}/api/runs`,
    JSON.stringify({ streamKey: 'light_maintenance_response' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(runRes, {
    'POST /api/runs status is 200/201': (r) => r.status === 200 || r.status === 201,
  });

  sleep(1);
}
