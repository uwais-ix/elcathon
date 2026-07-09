# E2E Tests

## Prerequisites
- Backend running: `cd apps/api-spring && ./mvnw spring-boot:run`
- Frontend vibe: `cd apps/frontend-vibe && npx ng serve`
- (optional) Frontend crafted: `cd apps/frontend-crafted && npx ng serve`

## Install
```bash
cd tests/e2e
npm install
npx playwright install chromium
```

## Run
```bash
cd tests/e2e
npm test              # headless
npm run test:headed   # visible browser
```
