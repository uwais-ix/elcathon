# Load Testing

## Prerequisites
- [k6](https://k6.io/docs/get-started/installation/) installed
- Backend running: `http://localhost:8080`

## Quick Start
```bash
# Smoke test (1 user, 30s)
API_BASE=http://localhost:8080 npm run test:smoke

# Load test (10 users, 3 min)
API_BASE=http://localhost:8080 npm run test:load

# Stress test (50 users, 5 min)
API_BASE=http://localhost:8080 npm run test:stress

# Spike test (100 concurrent)
API_BASE=http://localhost:8080 npm run test:spike

# Soak test (20 users, 30 min)
API_BASE=http://localhost:8080 npm run test:soak
```

## Test Types
| Test | VUs | Duration | Purpose |
|------|-----|----------|---------|
| Smoke | 1 | 30s | Quick validation all endpoints work |
| Load | 10 | 3m | Normal sustained traffic |
| Stress | 50 | 5m | Find breaking point |
| Spike | 100 | 30s | Sudden traffic burst |
| Soak | 20 | 30m | Memory leak detection |

## Thresholds
- p(95) response time < 1s (load), < 2s (stress)
- Error rate < 5%
