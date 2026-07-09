export interface DocumentViewerConfig {
  documentId: string;
  documentType: 'xlsx' | 'docx' | 'pptx' | 'pdf';
  documentName: string;
  downloadUrl: string;
  runId?: string;
}

export interface CellContent {
  row: number;
  col: number;
  value: string;
  formula?: string;
  style?: CellStyle;
}

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  color?: string;
  bgColor?: string;
  fontSize?: number;
  comment?: string;
}

export interface SheetData {
  name: string;
  rows: CellContent[][];
  mergedCells?: { row: number; col: number; rowspan: number; colspan: number }[];
}

export interface DocumentData {
  sheets?: SheetData[];
  paragraphs?: ParagraphContent[];
  slides?: SlideContent[];
  metadata: { name: string; type: string; pages: number };
}

export interface ParagraphContent {
  id: string;
  text: string;
  style?: string;
  level?: number;
  comments?: string[];
}

export interface SlideContent {
  id: number;
  title?: string;
  elements: SlideElement[];
}

export interface SlideElement {
  type: 'text' | 'image' | 'table' | 'shape';
  content: string;
  x: number;
  y: number;
}

export interface AiContext {
  type: 'cell' | 'paragraph' | 'slide' | 'element';
  label: string;
  content: string;
  location?: { row?: number; col?: number; id?: string };
}

export interface AiResponse {
  message: string;
  suggestions: Suggestion[];
}

export interface Suggestion {
  id: string;
  title: string;
  description: string;
  action: 'improve' | 'explain' | 'similar' | 'calculate' | 'format' | 'compare';
  confidence: number;
  accepted?: boolean;
  rating?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  suggestions?: Suggestion[];
  timestamp: Date;
}

export interface AnalyzeCellRequest {
  sheet: string;
  row: number;
  col: number;
  value: string;
  query: string;
}

export interface AnalyzeCellResponse {
  analysis: string;
  suggestions: Suggestion[];
}

export interface EvaluateFormulaRequest {
  formula: string;
  cellValues: Record<string, string>;
}

export interface EvaluateFormulaResponse {
  result: any;
  error?: string;
}

export interface DocumentContentResponse {
  content: string;
  mimeType: string;
}
