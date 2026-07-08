# ADR 0006: Angular 21 + PrimeNG for Vibe Frontend

## Status

Accepted.

## Context

The `frontend-vibe` app targets rapid demo iteration. It needs a rich component library to build stream/run screens, artifact/gate/export panels quickly without writing custom HTML/CSS for every widget. The project uses the Catppuccin Mocha colour palette across all tools, so the chosen library must support custom theming.

## Decision

Use **Angular 21** with **PrimeNG** (latest) for the vibe frontend. The Catppuccin Mocha colour palette is delivered as a PrimeNG token preset via `packages/theme-catppuccin/src/preset.ts`.

## Consequences

- PrimeNG provides 90+ UI components (tables, forms, dialogs, steppers, panels) out of the box, accelerating demo construction.
- Catppuccin Mocha colours are encoded in a custom PrimeNG design token preset, not CSS overrides.
- The npm dependency footprint is larger than a no-library approach.
- PrimeNG's learning curve applies for developers unfamiliar with it.
- Theme is co-located in the monorepo as a shared package so it can be versioned independently.

## Related

- `packages/theme-catppuccin/src/preset.ts`: PrimeNG token preset for Catppuccin Mocha
- `apps/frontend-vibe/`: consumes the preset
- `angular.json`: PrimeNG styles are imported in build config
