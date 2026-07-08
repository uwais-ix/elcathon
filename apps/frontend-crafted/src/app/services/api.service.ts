import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Stream {
  id: number;
  key: string;
  name: string;
  description: string;
  domain: string;
  version: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Run {
  id: number;
  streamKey: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string>;
}

export interface Resource {
  id: number;
  runId: number;
  filename: string;
  type: string;
  size: number;
  status: string;
  uploadedAt: string;
}

export interface Artifact {
  id: number;
  runId: number;
  name: string;
  type: string;
  status: string;
  sourceTrace: SourceTraceEntry[];
}

export interface SourceTraceEntry {
  resourceId: number;
  resourceName: string;
  step: string;
  status: string;
  timestamp: string;
}

export interface Gate {
  id: number;
  runId: number;
  name: string;
  category: string;
  status: 'PASS' | 'FAIL' | 'PENDING' | 'SKIPPED';
  message: string;
  details: string;
}

export interface ExportResult {
  id: number;
  runId: number;
  status: string;
  downloadUrl: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = '/api';

  getStreams(): Observable<Stream[]> {
    return this.http.get<Stream[]>(`${this.base}/streams`);
  }

  getStream(key: string): Observable<Stream> {
    return this.http.get<Stream>(`${this.base}/streams/${key}`);
  }

  createRun(streamKey: string, name: string): Observable<Run> {
    return this.http.post<Run>(`${this.base}/runs`, { streamKey, name });
  }

  getRun(id: number): Observable<Run> {
    return this.http.get<Run>(`${this.base}/runs/${id}`);
  }

  uploadResource(runId: number, file: File): Observable<Resource> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<Resource>(`${this.base}/runs/${runId}/resources`, fd);
  }

  getResources(runId: number): Observable<Resource[]> {
    return this.http.get<Resource[]>(`${this.base}/runs/${runId}/resources`);
  }

  getArtifacts(runId: number): Observable<Artifact[]> {
    return this.http.get<Artifact[]>(`${this.base}/runs/${runId}/artifacts`);
  }

  getGates(runId: number): Observable<Gate[]> {
    return this.http.get<Gate[]>(`${this.base}/runs/${runId}/gates`);
  }

  triggerExport(runId: number): Observable<ExportResult> {
    return this.http.post<ExportResult>(`${this.base}/runs/${runId}/export`, {});
  }
}
