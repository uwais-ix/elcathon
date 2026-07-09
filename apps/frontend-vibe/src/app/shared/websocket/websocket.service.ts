import { Injectable, OnDestroy } from '@angular/core';
import { Observable, Subject, filter, map, timer, switchMap, retry, catchError, of, share, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface RunUpdateEvent {
  runId: string;
  previousStatus: string;
  newStatus: string;
  timestamp: string;
}

export interface DashboardMetrics {
  liveUsers: number;
  activeRuns: number;
  feedbackToday: number;
  systemStatus: string;
  timestamp: string;
}

export interface FeedbackEvent {
  type: string;
  feedbackId: string;
  rating: number;
  runId: string;
  timestamp: string;
}

export interface AlertEvent {
  type: string;
  severity: string;
  message: string;
  component: string;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class WebSocketService implements OnDestroy {
  private stompClient: any = null;
  private messageSubject = new Subject<{ topic: string; body: any }>();
  private connected = false;
  private fallbackActive = false;

  constructor(private http: HttpClient) {}

  connect(): Observable<void> {
    return new Observable<void>((observer) => {
      if (this.connected) {
        observer.next();
        observer.complete();
        return;
      }

      import('@stomp/stompjs').then(({ Client }) => {
        import('sockjs-client').then((SockJS) => {
          const defaultSockJS = (SockJS as any).default || SockJS;
          this.stompClient = new Client({
            webSocketFactory: () => new defaultSockJS(`${environment.apiBase.replace('/api', '')}/ws`),
            reconnectDelay: 5000,
            heartbeatIncoming: 10000,
            heartbeatOutgoing: 10000,
            onConnect: () => {
              this.connected = true;
              this.fallbackActive = false;
              observer.next();
              observer.complete();
            },
            onStompError: (frame: any) => {
              this.connected = false;
              this.fallbackActive = true;
              observer.error(frame);
              observer.complete();
            },
            onWebSocketClose: () => {
              this.connected = false;
            },
          });
          this.stompClient.activate();
        }).catch(() => {
          this.fallbackActive = true;
          observer.next();
          observer.complete();
        });
      }).catch(() => {
        this.fallbackActive = true;
        observer.next();
        observer.complete();
      });
    });
  }

  disconnect(): void {
    if (this.stompClient && this.connected) {
      this.stompClient.deactivate();
    }
    this.connected = false;
  }

  subscribe<T>(topic: string): Observable<T> {
    if (this.fallbackActive) {
      return this.fallbackPoll<T>(topic);
    }

    return new Observable<T>((observer) => {
      this.connect().subscribe({
        next: () => {
          if (this.stompClient && this.connected) {
            const subscription = this.stompClient.subscribe(topic, (message: any) => {
              try {
                const body = JSON.parse(message.body);
                observer.next(body);
              } catch {
                observer.next(message.body);
              }
            });
            observer.add(() => subscription.unsubscribe());
          } else {
            this.fallbackPoll<T>(topic).subscribe(observer);
          }
        },
        error: () => {
          this.fallbackPoll<T>(topic).subscribe(observer);
        },
      });
    }).pipe(share());
  }

  send(destination: string, body: any): void {
    if (this.stompClient && this.connected) {
      this.stompClient.publish({
        destination: `/app${destination}`,
        body: JSON.stringify(body),
      });
    }
  }

  onRunUpdate(runId: string): Observable<RunUpdateEvent> {
    return this.subscribe<RunUpdateEvent>(`/topic/runs/${runId}/status`);
  }

  onDashboardMetrics(): Observable<DashboardMetrics> {
    return this.subscribe<DashboardMetrics>('/topic/dashboard/metrics');
  }

  onNewFeedback(): Observable<FeedbackEvent> {
    return this.subscribe<FeedbackEvent>('/topic/dashboard/activity')
      .pipe(filter((e) => e.type === 'feedback_received'));
  }

  onSystemAlert(): Observable<AlertEvent> {
    return this.subscribe<AlertEvent>('/topic/dashboard/alerts');
  }

  onActivity(): Observable<any> {
    return this.subscribe<any>('/topic/dashboard/activity');
  }

  private fallbackPoll<T>(topic: string): Observable<T> {
    const apiMap: Record<string, string> = {
      '/topic/dashboard/metrics': `${environment.apiBase}/admin/dashboard/summary`,
      '/topic/dashboard/activity': `${environment.apiBase}/admin/dashboard/recent-activity`,
      '/topic/dashboard/alerts': `${environment.apiBase}/admin/dashboard/recent-activity`,
    };

    const apiUrl = apiMap[topic];
    if (!apiUrl) {
      return of(null as T);
    }

    return timer(0, 30000).pipe(
      switchMap(() => this.http.get<T>(apiUrl)),
      retry(3),
      catchError(() => of(null as T)),
      share(),
    );
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
