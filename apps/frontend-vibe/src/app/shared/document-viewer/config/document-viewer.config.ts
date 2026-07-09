export interface DocumentViewerConfiguration {
  enabled: boolean;
  aiEnabled: boolean;
  supportedTypes: string[];
  analysisModes: {
    explain: boolean;
    improve: boolean;
    calculate: boolean;
    findRelated: boolean;
    compare: boolean;
  };
  formulaEvaluationEnabled: boolean;
  apiBaseUrl: string;
}

export const DEFAULT_DOCUMENT_VIEWER_CONFIG: DocumentViewerConfiguration = {
  enabled: true,
  aiEnabled: true,
  supportedTypes: ['xlsx', 'docx', 'pptx'],
  analysisModes: {
    explain: true,
    improve: true,
    calculate: true,
    findRelated: true,
    compare: false,
  },
  formulaEvaluationEnabled: true,
  apiBaseUrl: '/api/documents',
};
