import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, retry, tap } from 'rxjs';
import { User } from './models';

export const LOGIN_URL = '/api/auth/login';
const RETRY_DELAY_MS = 3000;
const MAX_RETRIES = 30;

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);

  readonly user = signal<User | null>(null);
  readonly status = signal<'checking' | 'ready' | 'unreachable'>('checking');

  /** Keeps trying, because a free Render server sleeps and takes about a minute to wake. */
  check(): void {
    this.status.set('checking');
    this.http
      .get<{ user: User | null }>('/api/auth/me')
      .pipe(retry({ count: MAX_RETRIES, delay: RETRY_DELAY_MS }))
      .subscribe({
        next: ({ user }) => {
          this.user.set(user);
          this.status.set('ready');
        },
        error: () => this.status.set('unreachable'),
      });
  }

  signOut(): void {
    this.http.post('/api/auth/logout', {}).subscribe(() => this.user.set(null));
  }

  /** Ends the app's access to Google and deletes the user's data. */
  disconnect(): Observable<unknown> {
    return this.http.delete('/api/auth/account').pipe(tap(() => this.user.set(null)));
  }
}
