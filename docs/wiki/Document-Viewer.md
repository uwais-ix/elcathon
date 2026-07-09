# AI Document Viewer

## Overview

The document viewer renders Excel (.xlsx), Word (.docx), and PowerPoint (.pptx) files as interactive HTML with AI-powered analysis on every element. Located in `frontend-vibe/src/app/shared/document-viewer/`.

**Route:** `/document-viewer/:id`

## Features

### Excel (.xlsx)
- Sheet tabs for multi-sheet workbooks
- Interactive cell grid rendering
- Inline cell editing
- Formula tooltips on hover
- Cell comments display

### Word (.docx)
- Styled paragraphs (H1–H3, body)
- Comment side notes in the margin
- Table rendering with borders
- Basic formatting preservation

### PowerPoint (.pptx)
- Slide navigation (prev/next)
- Element selection on slides
- Thumbnail strip for quick navigation

## AI Integration

Click any cell, paragraph, or slide element to:

1. Open the AI chat panel
2. Ask AI to explain the content
3. Get improvement suggestions
4. Request calculations or analysis
5. Get general document analysis

The AI chat panel (`ai-chat-panel.component.ts`) sends requests to the backend's `SuggestionEngine` which uses Spring AI (Ollama/OpenAI) or fixture fallback.

## Feedback

Each AI suggestion displays a `suggestion-chip.component.ts` with thumbs up/down buttons. Ratings are sent to the backend's `FeedbackController` to train the suggestion engine.

## Components

| Component | File | Purpose |
|-----------|------|---------|
| `DocumentViewerComponent` | `document-viewer.component.ts` | Main container, routes by file type |
| `DocViewerComponent` | `doc-viewer.component.ts` | Generic document rendering |
| `SheetViewerComponent` | `sheet-viewer.component.ts` | Excel grid with interactive cells |
| `SlideViewerComponent` | `slide-viewer.component.ts` | PPTX slide navigation |
| `AiChatPanelComponent` | `ai-chat-panel.component.ts` | AI analysis sidebar |
| `SuggestionChipComponent` | `suggestion-chip.component.ts` | Feedback rating UI |
| `DocumentViewerService` | `document-viewer.service.ts` | API calls for document data |
| `DocumentViewerModels` | `document-viewer.models.ts` | Type definitions |

## Styles

Located in `shared/document-viewer/styles/`:

- `_index.scss` — Entry point
- `_document-viewer-theme.scss` — Theme variables
- `_excel-grid.scss` — Sheet grid styling
- `_ai-panel.scss` — Chat panel styling

## Backend Integration

The document viewer is a **frontend-only** shared component. It receives document data through `DocumentViewerService` and renders it entirely in the browser. The backend provides:

- Document metadata and content via the stream run API
- AI analysis via `SuggestionEngine`/`AiSkillService`
- Feedback recording via `FeedbackController`

Future: Generated documents (XLSX via FastAPI docgen) will be viewable directly in the document viewer after export.
