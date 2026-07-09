import http from 'k6/http';
import { check } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '10s', target: 100 },
    { duration: '10s', target: 100 },
    { duration: '10s', target: 0 },
  ],
};

export default function () {
  const res = http.get(`${API_BASE}/api/streams`);
  check(res, { 'streams ok': (r) => r.status === 200 });
}
