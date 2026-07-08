import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  UserDto, DomainDto, AdminStreamDto, AuditLogDto,
  FeedbackDto, FeedbackStatsDto, SuggestionDto,
  TrainingDataDto, PaginatedResult, AuditFilter,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private base = '/api/admin';

  /* ---- Users ---- */
  getUsers(): Observable<UserDto[]> {
    return this.http.get<UserDto[]>(`${this.base}/users`);
  }

  getUser(id: number): Observable<UserDto> {
    return this.http.get<UserDto>(`${this.base}/users/${id}`);
  }

  createUser(data: Partial<UserDto>): Observable<UserDto> {
    return this.http.post<UserDto>(`${this.base}/users`, data);
  }

  updateUser(id: number, data: Partial<UserDto>): Observable<UserDto> {
    return this.http.put<UserDto>(`${this.base}/users/${id}`, data);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/${id}`);
  }

  /* ---- Domains ---- */
  getDomains(): Observable<DomainDto[]> {
    return this.http.get<DomainDto[]>(`${this.base}/domains`);
  }

  createDomain(data: Partial<DomainDto>): Observable<DomainDto> {
    return this.http.post<DomainDto>(`${this.base}/domains`, data);
  }

  updateDomain(id: number, data: Partial<DomainDto>): Observable<DomainDto> {
    return this.http.put<DomainDto>(`${this.base}/domains/${id}`, data);
  }

  deleteDomain(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/domains/${id}`);
  }

  /* ---- Streams (admin) ---- */
  getAdminStreams(): Observable<AdminStreamDto[]> {
    return this.http.get<AdminStreamDto[]>(`${this.base}/streams`);
  }

  createAdminStream(data: Partial<AdminStreamDto>): Observable<AdminStreamDto> {
    return this.http.post<AdminStreamDto>(`${this.base}/streams`, data);
  }

  updateAdminStream(id: number, data: Partial<AdminStreamDto>): Observable<AdminStreamDto> {
    return this.http.put<AdminStreamDto>(`${this.base}/streams/${id}`, data);
  }

  deleteAdminStream(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/streams/${id}`);
  }

  /* ---- Audit ---- */
  getAuditLogs(filter: AuditFilter): Observable<PaginatedResult<AuditLogDto>> {
    let params = new HttpParams()
      .set('page', filter.page)
      .set('size', filter.size);
    if (filter.action) params = params.set('action', filter.action);
    if (filter.entityType) params = params.set('entityType', filter.entityType);
    if (filter.fromDate) params = params.set('fromDate', filter.fromDate);
    if (filter.toDate) params = params.set('toDate', filter.toDate);
    return this.http.get<PaginatedResult<AuditLogDto>>(`${this.base}/audit`, { params });
  }

  /* ---- Feedback ---- */
  getFeedback(): Observable<FeedbackDto[]> {
    return this.http.get<FeedbackDto[]>(`${this.base}/feedback`);
  }

  getFeedbackStats(artifactId: number): Observable<FeedbackStatsDto> {
    return this.http.get<FeedbackStatsDto>(`${this.base}/feedback/stats/${artifactId}`);
  }

  createFeedback(data: Partial<FeedbackDto>): Observable<FeedbackDto> {
    return this.http.post<FeedbackDto>(`${this.base}/feedback`, data);
  }

  /* ---- Suggestions ---- */
  generateSuggestions(runId: number): Observable<SuggestionDto[]> {
    return this.http.post<SuggestionDto[]>(`${this.base}/suggestions/generate/${runId}`, {});
  }

  acceptSuggestion(id: number): Observable<SuggestionDto> {
    return this.http.post<SuggestionDto>(`${this.base}/suggestions/${id}/accept`, {});
  }

  dismissSuggestion(id: number): Observable<SuggestionDto> {
    return this.http.post<SuggestionDto>(`${this.base}/suggestions/${id}/dismiss`, {});
  }

  /* ---- Training ---- */
  getTrainingData(): Observable<TrainingDataDto[]> {
    return this.http.get<TrainingDataDto[]>(`${this.base}/training`);
  }

  createTrainingData(data: Partial<TrainingDataDto>): Observable<TrainingDataDto> {
    return this.http.post<TrainingDataDto>(`${this.base}/training`, data);
  }
}
