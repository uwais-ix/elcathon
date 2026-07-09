import http from 'k6/http';
import { check, sleep } from 'k6';

const API_BASE = __ENV.API_BASE || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '5m', target: 20 },
    { duration: '20m', target: 20 },
    { duration: '5m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.05'],
  },
};

export default function () {
  const run = http.post(`${API_BASE}/api/runs`,
    JSON.stringify({ streamKey: 'light_maintenance_response' }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (run.status === 200) {
    const id = JSON.parse(run.body).id;
    http.get(`${API_BASE}/api/runs/${id}/artifacts`);
    http.get(`${API_BASE}/api/runs/${id}/gates`);
    http.post(`${API_BASE}/api/runs/${id}/export`,
      JSON.stringify({}),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  sleep(5);
}
