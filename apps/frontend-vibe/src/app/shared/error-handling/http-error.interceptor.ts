import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ErrorService } from './error.service';

@Injectable()
export class HttpErrorInterceptor implements HttpInterceptor {
  constructor(private errorService: ErrorService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        let message = 'An unexpected error occurred';

        if (error.status === 0) {
          message = 'Cannot reach the server. Check your connection.';
        } else if (error.status === 404) {
          message = 'The requested resource was not found.';
        } else if (error.status === 400) {
          message = error.error?.message || 'Invalid request. Please check your input.';
        } else if (error.status === 500) {
          message = error.error?.message || 'Server error. Please try again later.';
        } else if (error.status === 503) {
          message = 'Service temporarily unavailable. Please wait.';
        }

        const correlationId = error.error?.correlationId;
        console.error(`[API Error ${error.status}]${correlationId ? ' (ref: ' + correlationId + ')' : ''}: ${message}`);

        this.errorService.showError(message, error.status, correlationId);

        return throwError(() => ({ status: error.status, message, correlationId }));
      }),
    );
  }
}
