import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PaginatedResult,
  UserDto,
  CreateUserRequest,
  UpdateUserRequest,
  DomainDto,
  StreamDto,
  StreamVersionDto,
  AuditLogDto,
  FeedbackDto,
  FeedbackStatsDto,
  CreateFeedbackRequest,
  SuggestionDto,
  TrainingDataDto,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(private http: HttpClient) {}

  private api(path: string): string {
    return `${environment.apiBase}/admin${path}`;
  }

  getUsers(params?: Record<string, string | number>): Observable<PaginatedResult<UserDto>> {
    return this.http.get<PaginatedResult<UserDto>>(this.api('/users'), {
      params: this.toParams(params),
    });
  }

  getUser(id: string): Observable<UserDto> {
    return this.http.get<UserDto>(this.api(`/users/${id}`));
  }

  createUser(req: CreateUserRequest): Observable<UserDto> {
    return this.http.post<UserDto>(this.api('/users'), req);
  }

  updateUser(id: string, req: UpdateUserRequest): Observable<UserDto> {
    return this.http.put<UserDto>(this.api(`/users/${id}`), req);
  }

  deactivateUser(id: string): Observable<void> {
    return this.http.delete<void>(this.api(`/users/${id}`));
  }

  searchUsers(query: string): Observable<UserDto[]> {
    return this.http.get<UserDto[]>(this.api('/users/search'), {
      params: new HttpParams().set('q', query),
    });
  }

  getDomains(): Observable<DomainDto[]> {
    return this.http.get<DomainDto[]>(this.api('/domains'));
  }

  createDomain(req: Partial<DomainDto>): Observable<DomainDto> {
    return this.http.post<DomainDto>(this.api('/domains'), req);
  }

  updateDomain(key: string, req: Partial<DomainDto>): Observable<DomainDto> {
    return this.http.put<DomainDto>(this.api(`/domains/${key}`), req);
  }

  getStreamsAdmin(): Observable<StreamDto[]> {
    return this.http.get<StreamDto[]>(this.api('/streams'));
  }

  createStream(req: Partial<StreamDto>): Observable<StreamDto> {
    return this.http.post<StreamDto>(this.api('/streams'), req);
  }

  updateStream(key: string, req: Partial<StreamDto>): Observable<StreamDto> {
    return this.http.put<StreamDto>(this.api(`/streams/${key}`), req);
  }

  getStreamVersions(key: string): Observable<StreamVersionDto[]> {
    return this.http.get<StreamVersionDto[]>(this.api(`/streams/${key}/versions`));
  }

  getAuditLogs(params?: Record<string, string | number>): Observable<PaginatedResult<AuditLogDto>> {
    return this.http.get<PaginatedResult<AuditLogDto>>(this.api('/audit'), {
      params: this.toParams(params),
    });
  }

  getEntityAudit(entityType: string, entityId: string): Observable<AuditLogDto[]> {
    return this.http.get<AuditLogDto[]>(this.api(`/audit/entity/${entityType}/${entityId}`));
  }

  getFeedback(params?: Record<string, string | number>): Observable<FeedbackDto[]> {
    return this.http.get<FeedbackDto[]>(this.api('/feedback'), {
      params: this.toParams(params),
    });
  }

  createFeedback(req: CreateFeedbackRequest): Observable<FeedbackDto> {
    return this.http.post<FeedbackDto>(this.api('/feedback'), req);
  }

  getFeedbackStats(artifactId: string): Observable<FeedbackStatsDto> {
    return this.http.get<FeedbackStatsDto>(this.api(`/feedback/stats/${artifactId}`));
  }

  getSuggestions(runId: string): Observable<SuggestionDto[]> {
    return this.http.get<SuggestionDto[]>(this.api(`/suggestions/runs/${runId}`));
  }

  acceptSuggestion(id: string): Observable<void> {
    return this.http.post<void>(this.api(`/suggestions/${id}/accept`), {});
  }

  dismissSuggestion(id: string): Observable<void> {
    return this.http.post<void>(this.api(`/suggestions/${id}/dismiss`), {});
  }

  generateSuggestions(runId: string): Observable<SuggestionDto[]> {
    return this.http.post<SuggestionDto[]>(this.api(`/suggestions/generate/${runId}`), {});
  }

  getTrainingData(params?: Record<string, string | number>): Observable<PaginatedResult<TrainingDataDto>> {
    return this.http.get<PaginatedResult<TrainingDataDto>>(this.api('/training'), {
      params: this.toParams(params),
    });
  }

  uploadTrainingData(batch: FormData): Observable<any> {
    return this.http.post(this.api('/training'), batch);
  }

  private toParams(params?: Record<string, string | number>): HttpParams {
    let hp = new HttpParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
          hp = hp.set(k, String(v));
        }
      }
    }
    return hp;
  }
}
