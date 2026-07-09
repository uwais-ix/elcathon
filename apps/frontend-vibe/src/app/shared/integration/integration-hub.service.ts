import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, combineLatest, merge, BehaviorSubject, of } from 'rxjs';
import { map, tap, shareReplay, takeUntil, filter, debounceTime } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { WebSocketService } from '../websocket/websocket.service';
import { DocumentViewerService } from '../document-viewer/document-viewer.service';
import { BlueprintService } from '../blueprint-editor/blueprint.service';

export interface ActivityEvent {
  id: string;
  type: 'AUDIT' | 'FEEDBACK' | 'CALCULATION' | 'SUGGESTION';
  action: string;
  summary: string;
  entityType: string;
  entityId: string;
  userId: string | null;
  timestamp: string;
}

export interface CrossPanelContext {
  selectedRunId: string | null;
  selectedArtifactId: string | null;
  selectedDocId: string | null;
  selectedBlueprintId: string | null;
  activeView: string | null;
}

@Injectable({ providedIn: 'root' })
export class IntegrationHubService implements OnDestroy {
  private destroy$ = new Subject<void>();

  private contextSubject = new BehaviorSubject<CrossPanelContext>({
    selectedRunId: null,
    selectedArtifactId: null,
    selectedDocId: null,
    selectedBlueprintId: null,
    activeView: null,
  });
  context$ = this.contextSubject.asObservable();

  private activityFeedSubject = new BehaviorSubject<ActivityEvent[]>([]);
  activityFeed$ = this.activityFeedSubject.asObservable();

  private notificationSubject = new Subject<ActivityEvent>();
  notifications$ = this.notificationSubject.asObservable();

  constructor(
    private http: HttpClient,
    private ws: WebSocketService,
    private docViewer: DocumentViewerService,
    private blueprintService: BlueprintService,
  ) {
    this.setupWebSocketBridge();
    this.setupDocumentViewerBridge();
    this.setupBlueprintBridge();
  }

  private setupWebSocketBridge(): void {
    this.ws.onActivity().pipe(takeUntil(this.destroy$)).subscribe({
      next: (event: any) => {
        if (!event) return;
        const mapped: ActivityEvent = {
          id: event.feedbackId || event.id || Date.now().toString(),
          type: this.mapWSType(event.type),
          action: event.action || event.type,
          summary: event.summary || event.message || '',
          entityType: event.entityType || '',
          entityId: event.entityId || '',
          userId: null,
          timestamp: event.timestamp || new Date().toISOString(),
        };
        this.addToFeed(mapped);
        this.notificationSubject.next(mapped);
      },
      error: () => {},
    });
  }

  private setupDocumentViewerBridge(): void {
    this.docViewer.config$.pipe(
      takeUntil(this.destroy$),
      filter(Boolean),
    ).subscribe(config => {
      this.updateContext({ selectedDocId: config.documentId, selectedRunId: config.runId || null });
    });
  }

  private setupBlueprintBridge(): void {
    this.blueprintService.blueprints$().pipe(takeUntil(this.destroy$)).subscribe(() => {
      // Blueprint changes are tracked via context updates
    });
  }

  private mapWSType(type: string): ActivityEvent['type'] {
    if (type.includes('feedback')) return 'FEEDBACK';
    if (type.includes('calculation')) return 'CALCULATION';
    if (type.includes('suggestion') || type.includes('audit_entry')) return 'SUGGESTION';
    return 'AUDIT';
  }

  updateContext(partial: Partial<CrossPanelContext>): void {
    this.contextSubject.next({ ...this.contextSubject.value, ...partial });
  }

  refreshActivityFeed(): void {
    this.http.get<ActivityEvent[]>(`${environment.apiBase}/admin/dashboard/activity-feed?limit=50`)
      .pipe(takeUntil(this.destroy$))
      .subscribe(events => this.activityFeedSubject.next(events));
  }

  private addToFeed(event: ActivityEvent): void {
    const current = this.activityFeedSubject.value;
    this.activityFeedSubject.next([event, ...current].slice(0, 100));
  }

  associateFeedbackWithDocument(artifactId: string, runId: string): Observable<any> {
    return this.http.get(`${environment.apiBase}/admin/feedback/runs/${runId}`);
  }

  registerBlueprintExecution(blueprintId: string, blueprintJson: string, streamKey: string): Observable<any> {
    return this.http.post(`${environment.apiBase}/admin/blueprints/${blueprintId}/register`, {
      blueprintJson,
      streamKey,
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
