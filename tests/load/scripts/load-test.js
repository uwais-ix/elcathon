import http from 'k6/http';
import { check, sleep, randomIntBetween } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '2m', target: 10 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    http_req_failed: ['rate<0.05'],
  },
};

export default function () {
  const r = Math.random();

  if (r < 0.3) {
    const res = http.get(`${API_BASE}/api/streams`);
    check(res, { 'streams ok': (r) => r.status === 200 });
  } else if (r < 0.5) {
    const res = http.get(`${API_BASE}/api/admin/users`);
    check(res, { 'users ok': (r) => r.status === 200 });
  } else if (r < 0.65) {
    const run = http.post(`${API_BASE}/api/runs`,
      JSON.stringify({ streamKey: 'light_maintenance_response' }),
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (run.status === 200) {
      const runId = JSON.parse(run.body).id;
      http.get(`${API_BASE}/api/runs/${runId}/artifacts`);
      http.get(`${API_BASE}/api/runs/${runId}/gates`);
    }
  } else if (r < 0.8) {
    http.get(`${API_BASE}/api/admin/dashboard/summary`);
    http.get(`${API_BASE}/api/admin/dashboard/timeline?days=7`);
  } else {
    http.get(`${API_BASE}/api/admin/feedback`);
    http.get(`${API_BASE}/api/admin/audit?page=0&size=20`);
  }

  sleep(randomIntBetween(0.5, 2));
}
