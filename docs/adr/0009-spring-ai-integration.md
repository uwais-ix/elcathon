# ADR-0009: Spring AI Integration

Date: 2026-07-08
Status: Superseded by ADR-0017. The provider-neutral Spring AI choice is retained there.

## Context

The Offer Engine needs real AI capability for skill execution (analysis, calculations, gates). Building a custom AI abstraction would duplicate effort. Spring AI provides a provider-neutral abstraction over Ollama (local) and OpenAI (cloud), letting us switch providers without changing business logic.

## Decision

- Use Spring AI 1.0.0-M6 with BOM import
- Support 3 providers via `AI_PROVIDER` env var:
  - `ollama` — default, uses `spring-ai-ollama-spring-boot-starter`
  - `openai` — optional, uses `spring-ai-openai-spring-boot-starter`
  - `fixture` — fallback with canned responses
- Create `SkillService` interface with methods: `analyze`, `calculate`, `evaluateGates`
- Create `SkillServiceFactory` that selects provider on startup
- `AiSkillService` uses Spring AI `ChatClient` for real AI calls
- `FixtureSkillService` returns pre-baked fixture data
- All AI calls have 10s timeout
- `fallback-to-fixture: true` ensures graceful degradation
- Prompt templates live in `AiPromptTemplates.java`

## Consequences

- No AI API key needed for local development (fixture or Ollama)
- Easy provider swap: change one env var
- Fixture fallback ensures the app never breaks on AI failure
- Supersedes ADR-0008 (fixture-only skills) by adding real AI paths

## Related

- `apps/api-spring/src/main/java/.../skill/` — interface, services, templates, factory
- `apps/api-spring/src/main/resources/application.yml` — AI provider config
