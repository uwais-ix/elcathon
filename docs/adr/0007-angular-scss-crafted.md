# ADR 0007: Angular 21 + SCSS for Crafted Frontend

## Status

Superseded by ADR 0015.

## Context

The `frontend-crafted` app targets a polished, high-quality demo experience. Using PrimeNG for both frontends would couple the visual identity to the library's component set. The crafted app should demonstrate what a fully bespoke UI looks like, with richer presentation of traces, calculations, and gates.

## Decision

Use **Angular 21** with **hand-crafted SCSS** and no third-party UI component library. All components are built with custom templates, styles, and behaviours.

## Consequences

- Full control over visual design and animation — no fighting library defaults.
- Smaller total bundle size (no PrimeNG dependency).
- Each page component owns its SCSS: `stream-list`, `stream-detail`, `run-workspace`.
- Higher development effort per component compared to PrimeNG.
- Consistent look & feel across crafted pages relies on SCSS variables/mixins (not a design token system).
- The two frontends share the same HTTP service pattern (`api.service.ts`) and route structure but differ entirely in presentation.

## Related

- `apps/frontend-crafted/src/app/pages/`: stream-list, stream-detail, run-workspace
- `apps/frontend-crafted/src/app/services/api.service.ts`: HTTP client
