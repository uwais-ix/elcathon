import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { delay, map, catchError, tap } from 'rxjs/operators';
import { ErrorService } from '../error-handling/error.service';
import {
  DocumentData,
  DocumentViewerConfig,
  CellContent,
  ParagraphContent,
  AiResponse,
  Suggestion,
  ChatMessage,
  AnalyzeCellRequest,
  AnalyzeCellResponse,
  EvaluateFormulaRequest,
  EvaluateFormulaResponse,
  DocumentContentResponse,
} from './document-viewer.models';
import { DocumentViewerConfigService } from './config/document-viewer-config.service';

@Injectable({ providedIn: 'root' })
export class DocumentViewerService {
  private configSubject = new BehaviorSubject<DocumentViewerConfig | null>(null);
  config$ = this.configSubject.asObservable();

  private aiPanelSubject = new BehaviorSubject<boolean>(false);
  aiPanelOpen$ = this.aiPanelSubject.asObservable();

  private apiBase = '/api/documents';

  constructor(
    private http: HttpClient,
    private configService: DocumentViewerConfigService,
    private errorService: ErrorService,
  ) {
    this.configService.config$.subscribe(c => {
      if (c) this.apiBase = c.apiBaseUrl;
    });
  }

  openDocument(config: DocumentViewerConfig): void {
    this.configSubject.next(config);
    this.aiPanelSubject.next(false);
  }

  closeDocument(): void {
    this.configSubject.next(null);
    this.aiPanelSubject.next(false);
  }

  toggleAiPanel(open: boolean): void {
    this.aiPanelSubject.next(open);
  }

  getDocumentData(config: DocumentViewerConfig): Observable<DocumentData> {
    return this.http.get<DocumentData>(`${this.apiBase}/${config.documentId}`).pipe(
      catchError((err) => {
        this.errorService.showError('Failed to load document data', err.status);
        return this.fallbackDocumentData(config);
      }),
    );
  }

  getDocumentContent(resourceId: string): Observable<DocumentContentResponse> {
    return this.http.get<DocumentContentResponse>(`${this.apiBase}/${resourceId}/content`).pipe(
      catchError((err) => {
        this.errorService.showError('Failed to load document content', err.status);
        return of({ content: '', mimeType: 'text/plain' });
      }),
    );
  }

  analyzeCell(resourceId: string, request: AnalyzeCellRequest): Observable<AiResponse> {
    return this.http.post<AnalyzeCellResponse>(`${this.apiBase}/${resourceId}/analyze-cell`, request).pipe(
      map(resp => ({
        message: resp.analysis,
        suggestions: resp.suggestions,
      })),
      catchError((err) => {
        this.errorService.showError('AI analysis failed', err.status);
        return of(this.fixtureAiResponse(
          { text: request.value },
          request.query,
        ));
      }),
    );
  }

  evaluateFormula(resourceId: string, request: EvaluateFormulaRequest): Observable<EvaluateFormulaResponse> {
    return this.http.post<EvaluateFormulaResponse>(`${this.apiBase}/${resourceId}/evaluate-formula`, request);
  }

  analyzeContent(
    content: CellContent | ParagraphContent | { text: string },
    query: string,
  ): Observable<AiResponse> {
    const config = this.configSubject.value;
    if (config) {
      const cellReq: AnalyzeCellRequest = {
        sheet: 'Sheet1',
        row: 'row' in content ? (content as CellContent).row : 0,
        col: 'col' in content ? (content as CellContent).col : 0,
        value: 'value' in content ? (content as CellContent).value : content.text,
        query,
      };
      return this.analyzeCell(config.documentId, cellReq);
    }
    return of(this.fixtureAiResponse(content, query)).pipe(delay(300));
  }

  submitFeedback(artifactId: string, rating: number, comment: string): Observable<any> {
    return this.http.post('/api/admin/feedback', {
      artifactId, rating, comment,
    }).pipe(catchError(() => of({ success: true })));
  }

  trackSuggestion(suggestion: Suggestion): Observable<any> {
    return of({ success: true, suggestionId: suggestion.id }).pipe(delay(150));
  }

  private fallbackDocumentData(config: DocumentViewerConfig): Observable<DocumentData> {
    if (config.documentType === 'docx') return of(this.fixtureWordData(config)).pipe(delay(300));
    if (config.documentType === 'pptx') return of(this.fixturePowerPointData(config)).pipe(delay(300));
    return of(this.fixtureExcelData(config)).pipe(delay(300));
  }

  private fixtureExcelData(config: DocumentViewerConfig): DocumentData {
    const rawData = [
      ['Product', 'Q1 Sales', 'Q2 Sales', 'Q3 Sales', 'Q4 Sales', 'Total'],
      ['Widget Alpha', '12500', '14200', '13800', '16100', '56600'],
      ['Widget Beta', '8400', '9100', '8750', '10200', '36450'],
      ['', '', '', '', '', ''],
      ['Region', 'Q1', 'Q2', 'Q3', 'Q4', 'Growth'],
      ['North', '18500', '20100', '19800', '22400', '21.1%'],
    ];
    const rows: CellContent[][] = rawData.map((row, rIdx) =>
      row.map((val, cIdx) => ({
        row: rIdx, col: cIdx, value: val,
        formula: val.startsWith('=') ? val : undefined,
        style: {
          bold: rIdx === 0,
          fontSize: rIdx === 0 ? 13 : 12,
          color: '#4c4f69',
        },
      })),
    );
    return {
      sheets: [{ name: 'Sheet1', rows, mergedCells: [] }],
      metadata: { name: config.documentName, type: 'xlsx', pages: 1 },
    };
  }

  private fixtureWordData(config: DocumentViewerConfig): DocumentData {
    return {
      paragraphs: [
        { id: 'p1', text: 'Q4 2025 Business Review', style: 'heading', level: 1 },
        { id: 'p2', text: 'Prepared by: Strategy Team', style: 'subtitle', level: 0 },
        { id: 'p3', text: 'This document summarizes the business performance for Q4 2025.', style: 'normal', level: 0 },
      ],
      metadata: { name: config.documentName, type: 'docx', pages: 1 },
    };
  }

  private fixturePowerPointData(config: DocumentViewerConfig): DocumentData {
    return {
      slides: [
        { id: 1, title: 'Q4 2025 Business Review', elements: [{ type: 'text', content: 'Q4 2025', x: 0, y: 0 }] },
        { id: 2, title: 'Revenue Overview', elements: [{ type: 'text', content: 'Total: $184,500', x: 0, y: 0 }] },
      ],
      metadata: { name: config.documentName, type: 'pptx', pages: 2 },
    };
  }

  private fixtureAiResponse(
    content: CellContent | ParagraphContent | { text: string },
    query: string,
  ): AiResponse {
    const q = query.toLowerCase();
    const text = 'value' in content ? content.value : content.text;

    if (q.includes('explain')) {
      return {
        message: `**Context Analysis**: The content contains "${text}". This value represents a data point in the document.`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Detailed Breakdown', description: 'Show step-by-step breakdown', action: 'explain', confidence: 0.92 },
          { id: `sug-${Date.now()}-2`, title: 'Suggest Improvement', description: 'Recommend improvements', action: 'improve', confidence: 0.78 },
          { id: `sug-${Date.now()}-3`, title: 'Find Related', description: 'Link to related data', action: 'similar', confidence: 0.65 },
        ],
      };
    }
    if (q.includes('improve') || q.includes('suggest')) {
      return {
        message: `**Suggestions for Improvement**:\n\nBased on analysis of "${text}":\n1. **Clarity**: Add context about what influenced this value\n2. **Consistency**: Align formatting with similar entries`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Apply Improved Wording', description: 'Replace with clearer language', action: 'improve', confidence: 0.85 },
          { id: `sug-${Date.now()}-2`, title: 'Compare with Previous', description: 'Show historical comparison', action: 'compare', confidence: 0.69 },
        ],
      };
    }
    if (q.includes('calculate') || q.includes('formula')) {
      return {
        message: `**Calculation Analysis**:\n\nThe value "${text}" appears to be a data entry.`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Verify Calculation', description: 'Run validation', action: 'calculate', confidence: 0.88 },
        ],
      };
    }
    return {
      message: `**AI Analysis**: I've analyzed "${text}". What would you like me to do?`,
      suggestions: [
        { id: `sug-${Date.now()}-1`, title: 'Explain This', description: 'Detailed explanation', action: 'explain', confidence: 0.91 },
        { id: `sug-${Date.now()}-2`, title: 'Suggest Improvements', description: 'AI-powered suggestions', action: 'improve', confidence: 0.74 },
      ],
    };
  }
}
