import http from 'k6/http';
import { check } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  scenarios: {
    pagination: {
      executor: 'per-vu-iterations',
      vus: 5,
      iterations: 20,
    },
  },
};

export default function () {
  const pageSizes = [10, 20, 50, 100];
  const size = pageSizes[Math.floor(Math.random() * pageSizes.length)];

  const res = http.get(`${API_BASE}/api/admin/users?page=0&size=${size}`);
  check(res, {
    [`users page size ${size} ok`]: (r) => r.status === 200,
    [`users page size ${size} < 2s`]: (r) => r.timings.duration < 2000,
  });
}
