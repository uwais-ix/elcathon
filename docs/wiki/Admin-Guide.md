# Admin Guide

## Scope

The canonical Admin surface manages stream versions, users/roles, and append-only audit evidence.
It does not include dashboards, global feedback analysis, automatic training, blueprint editing,
graph views, domain CRUD, or document configuration. Those prototype routes are retired.

Admin authority configures the system but does not bypass Reviewer or Approver duties.

## Access

Open the canonical Angular application at `http://localhost:4200` and select the Admin actor in the
local/E2E profile. Normal runtime derives identity from the authenticated JWT and persisted role
assignments.

| Route | Purpose |
| --- | --- |
| `/admin/streams` | List stream versions and create a stream or successor draft |
| `/admin/streams/:streamKey/versions/:streamVersionId` | Edit a draft, validate, publish, or retire |
| `/admin/users` | Inspect users and append grant/revoke role assignments |
| `/admin/audit` | Filter immutable mutation, decision, denial, and failure evidence |

Every route is protected by the `ADMIN` route guard for usability and by Spring authorization for
security.

## Stream Versions

A stream version pins required sources, deliverables, generation/citation policy, gates, and
versioned configuration references.

1. Create a new stream draft or a successor for an existing stream key.
2. Complete the draft fields and inspect all validation errors.
3. Publish only when the definition is complete. Publication freezes the version and its hash.
4. Create a successor for any future change; never mutate the published predecessor.
5. Retire a version with a reason to prevent new offer selection. Existing pinned offers remain
   readable and governed by that exact version.

Important API operations are `listAdminStreamVersions`, `createStreamDraft`,
`createStreamVersionDraft`, `updateStreamVersionDraft`, `publishStreamVersion`, and
`retireStreamVersion` under `/api/v1`.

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
- No route exposes legacy training, graph, blueprint, flow, analytics, or fabricated viewer data.

See `specs/003-offer-generation/retirement-inventory.md` for the complete retired surface.
