# ADR 0008: Fixture-Backed Skills in Phase 1

## Status

Superseded by ADR 0009 and ADR 0017.

## Context

The Offer Engine defines skills (analysis, calculation, gates) that will eventually be powered by Spring AI, RAG with pgvector, configurable formula engines, and approval chains. Building all of those AI/parsing integrations before the first vertical slice works end-to-end would block frontend and integration development.

The MVP needs a demonstrable, working flow from seed data → stream run → skill execution → export, even with canned intelligence.

## Decision

In Phase 1, skills return **canned/fixture responses** from `FixtureSkillService.java`. The Spring Boot API, Angular frontends, FastAPI docgen, and MinIO/PostgreSQL storage all operate on real data, but the "intelligence" layer is replaced by pre-baked fixture content.

The fixture data is loaded at startup by `SeedDataLoader` and served by `FixtureSkillService` in place of a real AI call.

## Consequences

- The first vertical slice works end-to-end without Ollama, an AI API key, or a real RAG pipeline.
- Frontends can be built and tested against real API responses without mocking.
- `FixtureSkillService` has the same interface as the future `AiSkillService` — switching providers is a dependency injection change.
- No effort is wasted tuning AI prompts before the integration seams are validated.
- Fixture data must be curated carefully to match realistic domain content.
- Real AI/parsing is deferred to a later phase (Phase 2 or 3).

## Future Provider Swap

```java
// Phase 1
@Service
public class FixtureSkillService implements SkillService { ... }

// Phase 2
@Service
@ConditionalOnMissingBean(FixtureSkillService.class)
public class AiSkillService implements SkillService { ... }
```

## Related

- `apps/api-spring/src/main/java/.../skill/FixtureSkillService.java`
- `apps/api-spring/src/main/java/.../common/SeedDataLoader.java`
- Phase 1 vertical slice definition in `docs/wiki/Architecture.md`
