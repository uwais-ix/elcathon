# Research: AI Stream Studio

## Decisions

### Guided typed studio instead of JSON or a graph canvas

Use task-oriented steps and typed builders. Raw JSON is efficient only for developers and provides no
domain validation. The retired graph editor encouraged general workflow execution, while this product has
a fixed governed lifecycle. The studio configures definitions inside that lifecycle.

### Canonical fields mediate template links

Do not create pairwise DOCX-to-XLSX links. Every template region maps to a stable typed canonical field.
Calculations produce fields; web components and output bindings consume fields. This makes fan-out visible,
validatable, and reusable without a free-form graph engine.

### AI creates proposals, never mutations

AI output is untrusted. Persist the attempt first, schema-validate the response, display grouped proposed
changes, and require an explicit selective decision against an expected draft revision. Failure and stale
application preserve the draft.

### Spring-profile runtime defaults resolve to pinned snapshots

The UI defaults to the active server preset and drafts retain its selection key plus bounded parameters, but a
published stream cannot store a dynamic `DEFAULT` marker. Spring re-resolves provider, model, bounded
parameters, adapter/preset version, and hash at publication. Historical execution verifies that pinned snapshot
without consulting the current profile. Secrets, URLs, and credentials never enter the browser or definition.

### Validation is an audited read model over one draft revision

Review uses an idempotent server validation command backed by the exact publication validator. The immutable
response is grouped by Studio step, hashed against one optimistic draft revision, and retained inside the audit
event. Client validation remains immediate editing guidance, not the publication authority.

### Safe declarative calculations

Initial operations are `INPUT`, `CONSTANT`, `ADD`, `SUBTRACT`, `MULTIPLY`, `DIVIDE`, `SUM`, `PERCENT`,
`ROUND`, `MIN`, `MAX`, and `IF`. Dependencies must be acyclic and typed. Office formula text is evidence and
a suggestion source; unsupported formulas never execute.

### Web representation is canonical

Use a fixed component registry: `RICH_TEXT`, `KEY_VALUE`, `METRIC`, `TABLE`, `PRICING_TABLE`, `TIMELINE`,
and `SOURCE_REFERENCE`. Angular renders structured data and citations; it never renders arbitrary HTML.
DOCX/XLSX exports consume the same canonical fields and approved revision.

### Help is global and implemented last

Every non-redirect route declares a help topic, and studio steps refine it. A global native dialog avoids
per-screen duplication, preserves page state, restores focus, and allows a static completeness test.

## Rejected Alternatives

- Editable JSON with AI-generated blobs: fast but unsafe, inaccessible, and impossible to validate incrementally.
- Restore legacy `calculation_*` APIs or blueprint graph: retired architecture and excessive execution surface.
- Browser calls provider/storage directly: violates security, traceability, and ownership boundaries.
- Store only `SYSTEM_DEFAULT`: changes historical behavior after profile changes.
- Pairwise template links: grows quadratically and hides the canonical web model.
