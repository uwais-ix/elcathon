import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, timer } from 'rxjs';

export interface AppError {
  message: string;
  status?: number;
  correlationId?: string;
  timestamp: Date;
}

@Injectable({ providedIn: 'root' })
export class ErrorService {
  private errorSubject = new BehaviorSubject<AppError | null>(null);
  error$ = this.errorSubject.asObservable();

  private loadingSubject = new BehaviorSubject<boolean>(false);
  loading$ = this.loadingSubject.asObservable();

  private pendingRequests = 0;

  showError(message: string, status?: number, correlationId?: string): void {
    this.errorSubject.next({ message, status, correlationId, timestamp: new Date() });
  }

  clearError(): void {
    this.errorSubject.next(null);
  }

  requestStarted(): void {
    this.pendingRequests++;
    if (this.pendingRequests > 0) {
      this.loadingSubject.next(true);
    }
  }

  requestFinished(): void {
    this.pendingRequests = Math.max(0, this.pendingRequests - 1);
    if (this.pendingRequests === 0) {
      this.loadingSubject.next(false);
    }
  }

  // Legacy alias for component compatibility
  setLoading(state: boolean): void {
    if (state) {
      this.requestStarted();
    } else {
      this.requestFinished();
    }
  }
}
