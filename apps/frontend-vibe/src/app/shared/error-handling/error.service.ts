import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface AppError {
  message: string;
  status?: number;
  correlationId?: string;
  timestamp: Date;
}

@Injectable({ providedIn: 'root' })
export class ErrorService {
  private errorSubject = new BehaviorSubject<AppError | null>(null);
  error$: Observable<AppError | null> = this.errorSubject.asObservable();

  private loadingSubject = new BehaviorSubject<boolean>(false);
  loading$: Observable<boolean> = this.loadingSubject.asObservable();

  private loadingTimeout: ReturnType<typeof setTimeout> | null = null;

  showError(message: string, status?: number, correlationId?: string): void {
    this.errorSubject.next({ message, status, correlationId, timestamp: new Date() });
  }

  clearError(): void {
    this.errorSubject.next(null);
  }

  setLoading(loading: boolean): void {
    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
      this.loadingTimeout = null;
    }
    if (loading) {
      this.loadingTimeout = setTimeout(() => {
        this.loadingSubject.next(true);
      }, 500);
    } else {
      this.loadingSubject.next(false);
    }
  }
}
