# ADR-0021: Guided Stream Configuration Studio

Date: 2026-07-11
Status: Accepted

## Context

Stream definitions connect source requirements, Office templates, canonical offer data,
calculations, web presentation, generation policy, gates, and final deliverables. Editing that
definition as raw JSON exposes storage details to administrators, makes similar streams expensive to
create, and gives an AI assistant no safe review boundary. Runtime provider settings also include
deployment-owned values that must not be exposed to the browser.

## Decision

- Administrators configure stream drafts through one guided studio: overview, required files,
  templates and content, calculations and links, checks, AI runtime, and review. Raw JSON is not a
  product editing surface.
- The stream payload remains a schema-versioned compiled document in the relational ledger. The
  guided UI edits typed fields, mappings, expression trees, web sections, and policies; Spring
  validates and compiles them before publication.
- Canonical fields are the stable vocabulary between uploaded DOCX/XLSX regions, extracted inputs,
  calculations, generated offer content, web views, and output template bindings.
- Office template bytes and their analysis are immutable, hash-addressed evidence. The analyzer may
  identify headings, tables, cells, formulas, placeholders, and warnings, but it never executes
  macros or arbitrary spreadsheet code.
- AI-assisted stream design is an explicit `LIVE` or `REPLAY` attempt against one draft revision.
  Its result is an immutable proposal. An Admin reviews and applies selected groups or dismisses the
  proposal; AI never mutates or publishes a stream directly.
- The active Spring profile supplies the default AI runtime preset. The browser receives only a
  sanitized catalog of preset key, display name, provider, model, and allowlisted parameters.
  Publication resolves and pins one concrete runtime snapshot and hash; secrets, endpoints, and
  credentials remain server-side.
- Duplicate creates a new draft with derivation provenance and shared references to immutable
  templates. The duplicate has independent mutable configuration and must pass normal validation
  before publication.
- Offer content is web-native. A typed web-view definition renders the same canonical fields and
  generated content used by review and export. DOCX/XLSX are final representations, not the only
  way to inspect an offer.
- Schema-two LIVE generation may attach direct citations only through an explicit field-to-chunk
  evidence map whose IDs belong to the frozen retrieval snapshot. Missing or foreign evidence leaves
  the generated value visible but unsupported and blocking; prompt context alone is not a citation.
- Manual corrections are canonical-field commands, not replacement documents. Spring derives the
  scalar diff, rejects structural or calculated-field edits, recomputes dependent calculations, and
  invalidates citations only for affected web sections while retaining immutable before/after lineage.
- The offer dashboard is a computed read model over existing evidence. It summarizes progress,
  sources, revisions, feedback, gates, approval, exports, trace activity, and the actor's next legal
  action without creating a second lifecycle. Gate, approval, and Review projections are scoped to
  the active immutable revision so historical readiness cannot leak into a successor.
- Contextual help is registered for every active route and every studio step. Help explains the
  current decision in plain language and links to the relevant next action; it does not replace
  validation or authorization.
- This is a typed configuration studio, not a general workflow engine. The governed offer state
  machine in ADR-0016 remains authoritative.

## Consequences

- Nontechnical administrators can build a stream without UUID or JSON editing while the server
  retains a deterministic, versioned representation.
- AI assistance is auditable, replayable, concurrency-safe, and reversible before publication.
- Adding a template analyzer or AI provider requires a versioned adapter and safe catalog entry; it
  does not change the browser contract to expose deployment configuration.
- Canonical-field and calculation validation adds up-front work but prevents disconnected document,
  spreadsheet, web, and export definitions.
- Duplication accelerates closely related streams without weakening immutable publication rules.
- A future free-form workflow designer, macro execution environment, or client-supplied provider
  endpoint requires a separate ADR and threat model.

## Amends

- Amends ADR-0015 with the guided Stream Studio, offer dashboard, and global help surfaces.
- Amends ADR-0016 with schema-versioned compiled stream configuration and immutable proposal evidence.
- Amends ADR-0017 with profile-derived safe runtime presets for configuration-design attempts.
- Amends ADR-0018 by making the web representation a first-class consumer of canonical offer content.

## Related

- `specs/004-ai-stream-studio/spec.md`
- `specs/004-ai-stream-studio/plan.md`
- `specs/004-ai-stream-studio/data-model.md`
- `docs/architecture.md`
