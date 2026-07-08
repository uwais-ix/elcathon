import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  DocumentData,
  DocumentViewerConfig,
  CellContent,
  ParagraphContent,
  AiResponse,
  Suggestion,
  ChatMessage,
} from './document-viewer.models';

@Injectable({ providedIn: 'root' })
export class DocumentViewerService {
  private configSubject = new BehaviorSubject<DocumentViewerConfig | null>(null);
  config$ = this.configSubject.asObservable();

  private aiPanelSubject = new BehaviorSubject<boolean>(false);
  aiPanelOpen$ = this.aiPanelSubject.asObservable();

  constructor(private http: HttpClient) {}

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
    if (config.documentType === 'xlsx') {
      return of(this.fixtureExcelData(config)).pipe(delay(300));
    }
    if (config.documentType === 'docx') {
      return of(this.fixtureWordData(config)).pipe(delay(300));
    }
    if (config.documentType === 'pptx') {
      return of(this.fixturePowerPointData(config)).pipe(delay(300));
    }
    return of(this.fixtureExcelData(config)).pipe(delay(300));
  }

  analyzeContent(
    content: CellContent | ParagraphContent | { text: string },
    query: string,
  ): Observable<AiResponse> {
    return of(this.fixtureAiResponse(content, query)).pipe(delay(500 + Math.random() * 1000));
  }

  submitFeedback(artifactId: string, rating: number, comment: string): Observable<any> {
    return of({ success: true, artifactId, rating }).pipe(delay(200));
  }

  trackSuggestion(suggestion: Suggestion): Observable<any> {
    return of({ success: true, suggestionId: suggestion.id }).pipe(delay(150));
  }

  private fixtureExcelData(config: DocumentViewerConfig): DocumentData {
    const rawData = [
      ['Product', 'Q1 Sales', 'Q2 Sales', 'Q3 Sales', 'Q4 Sales', 'Total'],
      ['Widget Alpha', '12500', '14200', '13800', '16100', '56600'],
      ['Widget Beta', '8400', '9100', '8750', '10200', '36450'],
      ['Widget Gamma', '6200', '5800', '7300', '6900', '26200'],
      ['Widget Delta', '15300', '16700', '14900', '18200', '65100'],
      ['', '', '', '', '', ''],
      ['Regional Breakdown', '', '', '', '', ''],
      ['Region', 'Q1', 'Q2', 'Q3', 'Q4', 'Growth'],
      ['North', '18500', '20100', '19800', '22400', '21.1%'],
      ['South', '12200', '13100', '12800', '14500', '18.9%'],
      ['East', '9800', '10400', '11200', '11900', '21.4%'],
      ['West', '7900', '8200', '8050', '9600', '21.5%'],
    ];

    const rows: CellContent[][] = rawData.map((row, rIdx) =>
      row.map((val, cIdx) => ({
        row: rIdx,
        col: cIdx,
        value: val,
        formula: val.startsWith('=') ? val : undefined,
        style: {
          bold: rIdx === 0 || rIdx === 6 || cIdx === 5,
          bgColor: rIdx === 0 ? '#45475a' : rIdx === 6 ? '#45475a' : undefined,
          fontSize: rIdx === 0 ? 13 : 12,
          color: rIdx === 0 ? '#cdd6f4' : '#cdd6f4',
        },
      })),
    );

    const sheet2Rows: CellContent[][] = [
      ['Category', 'Budget', 'Actual', 'Variance', 'Status'].map((val, cIdx) => ({
        row: 0, col: cIdx, value: val,
        style: { bold: true, bgColor: '#45475a', fontSize: 13 },
      })),
      ['R&D', '50000', '48750', '-2.5%', 'On Track'].map((val, cIdx) => ({
        row: 1, col: cIdx, value: val,
        style: { color: cIdx === 4 ? '#a6e3a1' : '#cdd6f4' },
      })),
      ['Marketing', '35000', '38200', '+9.1%', 'Over Budget'].map((val, cIdx) => ({
        row: 2, col: cIdx, value: val,
        style: { color: cIdx === 4 ? '#f38ba8' : '#cdd6f4' },
      })),
      ['Operations', '25000', '24100', '-3.6%', 'On Track'].map((val, cIdx) => ({
        row: 3, col: cIdx, value: val,
        style: { color: cIdx === 4 ? '#a6e3a1' : '#cdd6f4' },
      })),
      ['Sales', '60000', '62300', '+3.8%', 'On Track'].map((val, cIdx) => ({
        row: 4, col: cIdx, value: val,
        style: { color: cIdx === 4 ? '#a6e3a1' : '#cdd6f4' },
      })),
    ];

    return {
      sheets: [
        { name: 'Sales Overview', rows, mergedCells: [] },
        { name: 'Budget vs Actual', rows: sheet2Rows, mergedCells: [] },
      ],
      metadata: { name: config.documentName, type: 'xlsx', pages: 2 },
    };
  }

  private fixtureWordData(config: DocumentViewerConfig): DocumentData {
    return {
      paragraphs: [
        { id: 'p1', text: 'Q4 2025 Business Review', style: 'heading', level: 1 },
        { id: 'p2', text: 'Prepared by: Strategy Team', style: 'subtitle', level: 0 },
        { id: 'p3', text: '', style: 'normal', level: 0 },
        { id: 'p4', text: 'This document summarizes the business performance for the fourth quarter of 2025. Overall revenue grew by 19.2% year-over-year, driven primarily by the Widget Delta product line which saw a 23% increase in sales. Market expansion in the Eastern region contributed significantly to this growth.', style: 'normal', level: 0 },
        { id: 'p5', text: '', style: 'normal', level: 0 },
        { id: 'p6', text: 'Revenue Highlights', style: 'heading', level: 2 },
        { id: 'p7', text: 'Total consolidated revenue for Q4 2025 reached $184,500, up from $154,800 in Q4 2024. All four product categories showed positive growth, with Widget Alpha maintaining its position as the highest-grossing product at $56,600 in annual sales.', style: 'normal', level: 0 },
        { id: 'p8', text: 'Widget Beta showed particular strength in the South region, where a new distribution partnership contributed to an 18.9% growth rate. Widget Gamma, while smaller in absolute terms, demonstrated the highest customer satisfaction scores across all product lines.', style: 'normal', level: 0, comments: ['Consider investing more in Gamma marketing — high NPS scores suggest strong word-of-mouth potential.'] },
        { id: 'p9', text: '', style: 'normal', level: 0 },
        { id: 'p10', text: 'Regional Performance', style: 'heading', level: 2 },
        { id: 'p11', text: 'The North region continues to lead in absolute revenue with $22,400 in Q4, representing a 21.1% growth rate. The East region showed the strongest year-over-year improvement at 21.4%, driven by the recent expansion of the sales team in Q2.', style: 'normal', level: 0, comments: ['East team headcount grew from 4 to 12 reps — ROI is materializing.'] },
        { id: 'p12', text: '', style: 'normal', level: 0 },
        { id: 'p13', text: 'Budget Analysis', style: 'heading', level: 2 },
        { id: 'p14', text: 'The Marketing department exceeded its Q4 budget by 9.1%, primarily due to an unplanned digital campaign that yielded a 3.2x ROAS. The R&D department came in 2.5% under budget due to delayed hiring. Operations remained on track at 3.6% under budget.', style: 'normal', level: 0, comments: ['Marketing overspend was approved — the campaign generated $122K in attributed revenue.'] },
      ],
      metadata: { name: config.documentName, type: 'docx', pages: 3 },
    };
  }

  private fixturePowerPointData(config: DocumentViewerConfig): DocumentData {
    return {
      slides: [
        {
          id: 1, title: 'Q4 2025 Business Review',
          elements: [
            { type: 'text', content: 'Q4 2025 Business Review', x: 0, y: 0 },
            { type: 'text', content: 'Strategy Team — January 2026', x: 0, y: 1 },
            { type: 'text', content: 'Confidential', x: 0, y: 2 },
          ],
        },
        {
          id: 2, title: 'Revenue Overview',
          elements: [
            { type: 'text', content: 'Revenue Overview', x: 0, y: 0 },
            { type: 'text', content: 'Total Revenue: $184,500 (+19.2% YoY)', x: 0, y: 1 },
            { type: 'text', content: 'Widget Delta: $65,100 (35.3% of total)', x: 0, y: 2 },
            { type: 'text', content: 'Widget Alpha: $56,600 (30.7% of total)', x: 0, y: 3 },
            { type: 'table', content: JSON.stringify({ headers: ['Product', 'Q4', 'YoY'], rows: [['Widget Alpha', '$16,100', '+16.2%'], ['Widget Beta', '$10,200', '+14.6%'], ['Widget Gamma', '$6,900', '+11.3%'], ['Widget Delta', '$18,200', '+19.0%']] }), x: 0, y: 4 },
          ],
        },
        {
          id: 3, title: 'Regional Breakdown',
          elements: [
            { type: 'text', content: 'Regional Breakdown', x: 0, y: 0 },
            { type: 'text', content: 'North: $22,400 (21.1% growth) — Top performer', x: 0, y: 1 },
            { type: 'text', content: 'South: $14,500 (18.9% growth)', x: 0, y: 2 },
            { type: 'text', content: 'East: $11,900 (21.4% growth) — Fastest growing', x: 0, y: 3 },
            { type: 'text', content: 'West: $9,600 (21.5% growth)', x: 0, y: 4 },
          ],
        },
        {
          id: 4, title: 'Budget vs Actual',
          elements: [
            { type: 'text', content: 'Budget vs Actual', x: 0, y: 0 },
            { type: 'text', content: 'R&D: Under budget by 2.5% ✓', x: 0, y: 1 },
            { type: 'text', content: 'Marketing: Over budget by 9.1% (approved)', x: 0, y: 2 },
            { type: 'text', content: 'Operations: Under budget by 3.6% ✓', x: 0, y: 3 },
            { type: 'text', content: 'Sales: Over budget by 3.8% (revenue-generating)', x: 0, y: 4 },
          ],
        },
      ],
      metadata: { name: config.documentName, type: 'pptx', pages: 4 },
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
        message: `**Context Analysis**: The ${'value' in content ? 'cell' : 'paragraph'} contains "${text}". This value represents ${
          'value' in content
            ? `a numerical data point at row ${(content as CellContent).row + 1}, column ${String.fromCharCode(65 + (content as CellContent).col)}. Based on the surrounding data, it appears to be part of a financial or performance report.`
            : 'a narrative section in the document. It discusses business performance, trends, or analysis that provides context for the surrounding content.'
        }`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Detailed Breakdown', description: 'Show a step-by-step breakdown of how this value was derived', action: 'explain', confidence: 0.92 },
          { id: `sug-${Date.now()}-2`, title: 'Suggest Improvement', description: 'Recommend improvements or alternative approaches', action: 'improve', confidence: 0.78 },
          { id: `sug-${Date.now()}-3`, title: 'Find Related', description: 'Link to related documents or data points', action: 'similar', confidence: 0.65 },
          { id: `sug-${Date.now()}-4`, title: 'Auto-Format', description: 'Suggest formatting improvements for clarity', action: 'format', confidence: 0.71 },
        ],
      };
    }

    if (q.includes('improve') || q.includes('suggest')) {
      return {
        message: `**Suggestions for Improvement**:\n\nBased on my analysis of "${text}", here are some recommendations:\n\n1. **Clarity**: Consider adding context about what influenced this value\n2. **Consistency**: Ensure the formatting aligns with similar entries\n3. **Validation**: Cross-reference this with related data points to verify accuracy`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Apply Improved Wording', description: 'Replace with clearer, more professional language', action: 'improve', confidence: 0.85 },
          { id: `sug-${Date.now()}-2`, title: 'Add Context Note', description: 'Append explanatory context as a comment', action: 'format', confidence: 0.73 },
          { id: `sug-${Date.now()}-3`, title: 'Compare with Previous Period', description: 'Show how this value compares historically', action: 'compare', confidence: 0.69 },
        ],
      };
    }

    if (q.includes('calculate') || q.includes('formula')) {
      return {
        message: `**Calculation Analysis**:\n\nThe value "${text}" ${
          'formula' in content && content.formula
            ? `is derived from the formula: \`${content.formula}\`.`
            : 'appears to be a manually entered value.'
        }\n\nTo verify: check that all referenced cells exist and contain the expected data types. Consider adding input validation to catch potential errors.`,
        suggestions: [
          { id: `sug-${Date.now()}-1`, title: 'Verify Calculation', description: 'Run validation on this calculation', action: 'calculate', confidence: 0.88 },
          { id: `sug-${Date.now()}-2`, title: 'Add Error Handling', description: 'Wrap in IFERROR to handle edge cases', action: 'improve', confidence: 0.76 },
        ],
      };
    }

    return {
      message: `**AI Analysis**: I've analyzed "${text}". ${
        'value' in content
          ? `This numeric value (${(content as CellContent).value}) is located at ${String.fromCharCode(65 + (content as CellContent).col)}${(content as CellContent).row + 1}.`
          : 'This text appears in the document body.'
      }\n\nWhat would you like me to do with this content? I can explain it, suggest improvements, find related information, or analyze formulas and calculations.`,
      suggestions: [
        { id: `sug-${Date.now()}-1`, title: 'Explain This', description: 'Get a detailed explanation of this content', action: 'explain', confidence: 0.91 },
        { id: `sug-${Date.now()}-2`, title: 'Suggest Improvements', description: 'AI-powered suggestions to enhance this content', action: 'improve', confidence: 0.74 },
        { id: `sug-${Date.now()}-3`, title: 'Find Similar', description: 'Locate related content in this document', action: 'similar', confidence: 0.62 },
      ],
    };
  }
}
