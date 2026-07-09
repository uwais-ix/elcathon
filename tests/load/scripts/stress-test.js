import http from 'k6/http';
import { check } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '1m', target: 20 },
    { duration: '2m', target: 50 },
    { duration: '1m', target: 50 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(90)<2000', 'p(95)<3000'],
    http_req_failed: ['rate<0.10'],
  },
};

export default function () {
  const endpoints = ['/api/domains', '/api/streams', '/api/admin/users', '/api/admin/audit', '/api/admin/feedback'];
  const ep = endpoints[Math.floor(Math.random() * endpoints.length)];
  const res = http.get(`${API_BASE}${ep}`);
  check(res, { [`GET ${ep} ok`]: (r) => r.status === 200 });
}
