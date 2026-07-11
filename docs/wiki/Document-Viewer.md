# Source And Revision Evidence

## Status

The prototype `/document-viewer/:id` route and `shared/document-viewer/**` components are retired.
They rendered local/fabricated document data, called a suggestion engine with fixture fallback, and
sent ratings toward global training. That behavior conflicts with immutable source versions,
explicit LIVE/REPLAY attempts, and governed feedback.

## Current Evidence Workflow

Document evidence is available through the offer workflow:

| Route | Evidence |
| --- | --- |
| `/offers/:offerId/sources` | Source requirement, immutable version, media type, SHA-256, status, failure, replacement |
| `/offers/:offerId/revisions/:revisionId` | Stable content units, support status, structured citations, source locators |
| `/offers/:offerId/workspace` | Generation mode, attempt status, retrieval provenance, revision history, feedback |
| `/offers/:offerId/trace` | Source, retrieval snapshot, generation, revision, decision, gate, approval, export, and audit lineage |
| `/offers/:offerId/exports` | DOCX, XLSX, and manifest attempts, checksums, failure, retry, and authorized download |

Spring extracts supported TXT, DOCX, XLSX, and PDF inputs into ordered chunks with typed locators.
A citation identifies the exact source version and selected chunk used by the generation attempt.
The UI exposes locator, bounded excerpt, support type, and integrity evidence and supports navigation
between a content unit and its source evidence.

## AI Feedback

AI interaction occurs only through an explicit LIVE or REPLAY generation attempt. Reviewer feedback
targets an exact revision and optional content unit, creates a new immutable candidate, and requires
explicit comparison plus promotion or rejection. Feedback never silently retrains a model or
changes shared prompt/template behavior.

## Export Viewing

DOCX and XLSX outputs are generated only after approval. The browser downloads them through an
authorized Spring endpoint that verifies the recorded checksum. The web offer and trace manifest
remain the in-application inspection surfaces; there is no client-side OOXML editor in the current
scope.
