import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DocumentViewerConfiguration, DEFAULT_DOCUMENT_VIEWER_CONFIG } from './document-viewer.config';

@Injectable({ providedIn: 'root' })
export class DocumentViewerConfigService {
  private config = new BehaviorSubject<DocumentViewerConfiguration>(DEFAULT_DOCUMENT_VIEWER_CONFIG);
  config$ = this.config.asObservable();

  constructor(private http: HttpClient) {}

  loadConfig(): Observable<DocumentViewerConfiguration> {
    return this.http.get<DocumentViewerConfiguration>('/api/config/document-viewer')
      .pipe(tap(c => this.config.next({ ...DEFAULT_DOCUMENT_VIEWER_CONFIG, ...c })));
  }

  updateConfig(config: Partial<DocumentViewerConfiguration>): void {
    this.config.next({ ...this.config.value, ...config });
  }

  isTypeSupported(type: string): boolean {
    return this.config.value.supportedTypes.includes(type);
  }

  isModeEnabled(mode: string): boolean {
    const modes = this.config.value.analysisModes as Record<string, boolean>;
    return modes[mode] === true;
  }
}
