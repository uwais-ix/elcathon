# ADR-0010: Document Viewer Architecture

Date: 2026-07-08
Status: Amended by ADR-0016 and ADR-0017

## Context

Users need to view generated Excel (.xlsx), Word (.docx), and PowerPoint (.pptx) files directly in the browser. Downloading every file is poor UX. The viewer must also support AI-powered analysis on document elements.

## Decision

- Build document viewer as a **shared Angular component** in `frontend-vibe` only
- Parse and render file types entirely in-browser (no server-side rendering)
- Use `sheet-viewer` for Excel grids with interactive cells and sheet tabs
- Use `doc-viewer` for Word paragraphs with styled headings and comments
- Use `slide-viewer` for PowerPoint with slide navigation and thumbnail strip
- Add `ai-chat-panel` sidebar for AI analysis on clicked elements
- Add `suggestion-chip` for user feedback on AI responses
- Route: `/document-viewer/:id`
- Backend provides document metadata + AI analysis via existing `SuggestionEngine` + `AiSkillService`

## Consequences

- No server-side document parsing — reduces backend complexity
- File type routing is simple path-based detection
- AI chat is integrated at the element level
- Feedback loop trains the suggestion engine
- Viewer is only in Vibe frontend; Crafted uses direct download

## Related

- `apps/frontend-vibe/src/app/shared/document-viewer/` — all components
- `app.routes.ts` — `/document-viewer/:id` route
