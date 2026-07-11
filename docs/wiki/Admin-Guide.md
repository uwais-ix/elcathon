# Admin Guide

## Scope

The canonical Admin surface manages guided stream configuration, immutable template evidence,
users/roles, and append-only audit evidence. Offer dashboards are role-aware workflow projections,
not an Admin analytics or training surface. Legacy global feedback analysis, automatic training,
blueprint editing, graph views, and domain CRUD remain retired.

Admin authority configures the system but does not bypass Reviewer or Approver duties.

## Access

Open the canonical Angular application at `http://localhost:4200` and select the Admin actor in the
local/E2E profile. Normal runtime derives identity from the authenticated JWT and persisted role
assignments.

| Route | Purpose |
| --- | --- |
| `/admin/streams` | Search grouped stream versions; start blank, duplicate, or create a successor |
| `/admin/streams/:streamKey/versions/:streamVersionId` | Guided stream studio, validation, proposal review, publication, or retirement |
| `/admin/users` | Inspect users and append grant/revoke role assignments |
| `/admin/audit` | Filter immutable mutation, decision, denial, and failure evidence |

Every route is protected by the `ADMIN` route guard for usability and by Spring authorization for
security.

## Stream Versions

A stream version pins required sources, canonical fields, templates and mappings, calculations,
web views, deliverables, generation/citation policy, gates, and a concrete AI runtime snapshot.

1. Start blank, duplicate a similar published stream, or create a successor for an existing key.
2. Work through **Overview**, **Files Needed**, **Templates & Content**, **Calculations & Links**,
   **Checks**, **AI & Runtime**, and **Review**. No JSON or UUID editing is required.
3. Upload supported DOCX/XLSX templates and inspect extracted headings, tables, placeholders, cells,
   formulas, and warnings. Template versions are immutable and hash-addressed.
4. Define friendly canonical fields, then link source regions, generated content, web sections,
   calculations, and output regions to those fields.
5. Keep **Application default** to use the safe runtime preset resolved from the active Spring
   profile, or choose another administrator-approved preset. Provider endpoints and secrets are not
   browser configuration.
6. Optionally ask AI to propose configuration from a plain-language brief and selected templates.
   Choose explicit `LIVE` or `REPLAY`, review grouped changes, and apply selected groups or dismiss
   the proposal. AI cannot publish or change a draft directly.
7. Resolve every Review blocker and publish. Publication freezes the compiled definition, templates,
   runtime snapshot, and hashes.
8. Create a successor for future change; never mutate the published predecessor.
9. Retire a version with a reason to prevent new offer selection. Existing pinned offers remain
   readable and governed by that exact version.

Important API operations are `listAdminStreamVersions`, `createStreamDraft`,
`createStreamVersionDraft`, `updateStreamVersionDraft`, `publishStreamVersion`, and
`retireStreamVersion`, plus `duplicateStreamVersion`, `uploadStreamTemplate`,
`listAiRuntimeOptions`, and the configuration-proposal operations under `/api/v1`.

## Offer Overview

`/offers/:offerId/overview` summarizes the exact offer state, source readiness, revisions, feedback,
gates, approval, exports, recent trace activity, web views, and the signed-in actor's next legal
action. Focused source, workspace, review, governance, export, and trace pages remain available from
the shared offer navigation. The dashboard is computed from durable ledger evidence and does not
create a parallel workflow state.

## Contextual Help

Use the help control on any active screen for a plain-language explanation of the current task and
the next relevant action. Stream Studio help changes with the selected step. The dialog preserves
unsaved page state, restores keyboard focus when closed, and is available on narrow/mobile layouts.

## Users And Roles

The release roles are:

| Role | Capability |
| --- | --- |
| `AUTHOR` | Create offers, manage sources, generate, and correct content |
| `REVIEWER` | Submit feedback, compare candidates, decide promotion/rejection, acknowledge advisories |
| `APPROVER` | Approve or reject eligible independent revisions and start export |
| `ADMIN` | Manage streams, role assignments, and audit evidence |

Grant and revoke operations append role-assignment history. They do not rewrite earlier grants.
Holding several roles does not bypass actor-level rules: an actor who authored or promoted a
revision cannot approve it.

The public operations are `listUsers`, `listRoleAssignments`, `createRoleAssignment`, and
`revokeRoleAssignment`.

## Audit Evidence

The audit page exposes persisted events with actor or system process, initiator, timestamp, action,
entity, correlation ID, outcome, reason, and event hash. Filters include offer, entity type, and
entity ID. Events are chronological, append-only, and hash-linked.

Expected denied commands and failed automated work are evidence too. An error response is not a
reason to omit the associated audit outcome.

## Explicit Non-Capabilities

- Admin cannot promote or reject offer candidates unless independently assigned Reviewer.
- Admin cannot acknowledge an advisory unless independently assigned Reviewer.
- Admin cannot approve or export unless independently assigned Approver and all separation rules
  pass.
- No Admin action changes global model behavior from offer feedback.
- No AI configuration proposal mutates or publishes a stream without an explicit Admin decision.
- No browser route exposes provider credentials, tokens, secrets, or arbitrary runtime endpoints.
- No route exposes legacy training, graph, blueprint, flow, analytics, or fabricated viewer data.

See `specs/003-offer-generation/retirement-inventory.md` for the complete retired surface.
