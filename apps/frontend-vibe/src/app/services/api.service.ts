import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Stream {
  key: string;
  name: string;
  description?: string;
  domainKey: string;
  version: number;
  status: string;
}

export interface StreamRun {
  id: string;
  streamKey: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Artifact {
  id: string;
  runId: string;
  type: string;
  content: string;
  sourceTrace: string;
  confidence: number;
}

export interface Gate {
  id: string;
  name: string;
  status: 'pass' | 'fail' | 'pending';
  message?: string;
}

export interface ResourceInfo {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  getStreams(): Observable<Stream[]> {
    return this.http.get<Stream[]>(`${environment.apiBase}/streams`);
  }

  getStream(key: string): Observable<Stream> {
    return this.http.get<Stream>(`${environment.apiBase}/streams/${key}`);
  }

  createRun(streamKey: string): Observable<StreamRun> {
    return this.http.post<StreamRun>(`${environment.apiBase}/runs`, {
      streamKey,
    });
  }

  getRun(id: string): Observable<StreamRun> {
    return this.http.get<StreamRun>(`${environment.apiBase}/runs/${id}`);
  }

  getResources(runId: string): Observable<ResourceInfo[]> {
    return this.http.get<ResourceInfo[]>(
      `${environment.apiBase}/runs/${runId}/resources`,
    );
  }

  uploadResource(runId: string, file: File): Observable<ResourceInfo> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ResourceInfo>(
      `${environment.apiBase}/runs/${runId}/resources`,
      formData,
    );
  }

  getArtifacts(runId: string): Observable<Artifact[]> {
    return this.http.get<Artifact[]>(
      `${environment.apiBase}/runs/${runId}/artifacts`,
    );
  }

  getGates(runId: string): Observable<Gate[]> {
    return this.http.get<Gate[]>(
      `${environment.apiBase}/runs/${runId}/gates`,
    );
  }

  triggerExport(runId: string): Observable<{ downloadUrl: string }> {
    return this.http.post<{ downloadUrl: string }>(
      `${environment.apiBase}/runs/${runId}/export`,
      {},
    );
  }
}
