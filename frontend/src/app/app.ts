import { Component, inject, signal } from '@angular/core';
import { Auth } from './core/auth';
import { Dashboard } from './dashboard/dashboard';
import { Login } from './login';

const SLOW_AFTER_MS = 3000;

@Component({
  selector: 'app-root',
  imports: [Dashboard, Login],
  template: `
    @if (auth.status() === 'checking') {
      <p class="notice" role="status">
        {{ slow() ? 'Waking the server up. This can take about a minute.' : 'Loading' }}
      </p>
    } @else if (auth.status() === 'unreachable') {
      <div class="notice" role="alert">
        <p>The server did not respond.</p>
        <button class="button" type="button" (click)="auth.check()">Try again</button>
      </div>
    } @else if (auth.user(); as user) {
      <app-dashboard [user]="user" />
    } @else {
      <app-login />
    }
  `,
  styles: `
    .notice {
      min-height: 100dvh;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 1rem;
      padding: 1.5rem;
      text-align: center;
      color: var(--muted);
    }
  `,
})
export class App {
  protected readonly auth = inject(Auth);
  protected readonly slow = signal(false);

  constructor() {
    this.auth.check();
    setTimeout(() => this.slow.set(true), SLOW_AFTER_MS);
  }
}
