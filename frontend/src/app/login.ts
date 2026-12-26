import { Component } from '@angular/core';
import { LOGIN_URL } from './core/auth';
import { Sky } from './dashboard/sky';

const MESSAGES: Record<string, string> = {
  failed: 'Google sign-in did not finish. Please try again.',
  cancelled: 'Sign-in was cancelled. The dashboard needs your permission to show your day.',
};

@Component({
  selector: 'app-login',
  imports: [Sky],
  template: `
    <app-sky class="sky">
      <main>
        <h1>Your whole day, on one page</h1>
        <p class="lead">
          Today's calendar, the emails that matter, your open tasks and the weather, ready when you
          wake up.
        </p>
        @if (message) {
          <p class="message" role="alert">{{ message }}</p>
        }
        <a class="google" [href]="loginUrl">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.700 17.700 9.500 24 9.500z"
            />
            <path
              fill="#4285F4"
              d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 32 47 24.600z"
            />
            <path
              fill="#FBBC05"
              d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"
            />
          </svg>
          Sign in with Google
        </a>
        <p class="privacy">
          Access is read-only. Your emails, events and tasks are fetched when you open the page and
          are never stored.
        </p>
      </main>
    </app-sky>
  `,
  styles: `
    .sky {
      min-height: 100dvh;
    }
    main {
      display: grid;
      align-content: center;
      justify-items: start;
      gap: 1.5rem;
      min-height: 100dvh;
      max-width: 42rem;
      margin-inline: auto;
      padding: 2rem 1.5rem;
    }
    h1 {
      font: 700 clamp(2.5rem, 8vw, 4.5rem) / 1.02 var(--display);
      letter-spacing: -0.03em;
      text-wrap: balance;
    }
    .lead {
      font-size: 1.2rem;
      max-width: 34rem;
    }
    .message {
      padding: 0.75rem 1rem;
      border-radius: 0.6rem;
      background: #fff;
      color: #8f1f1a;
    }
    .google {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 3rem;
      padding: 0.6rem 1.25rem;
      border: 1px solid #747775;
      border-radius: 0.6rem;
      background: #fff;
      color: #1f1f1f;
      font-weight: 600;
      text-decoration: none;
    }
    .privacy {
      max-width: 34rem;
      font-size: 0.95rem;
    }
  `,
})
export class Login {
  protected readonly loginUrl = LOGIN_URL;
  protected readonly message = MESSAGES[new URLSearchParams(location.search).get('login') ?? ''];

  constructor() {
    history.replaceState(null, '', location.pathname);
  }
}
