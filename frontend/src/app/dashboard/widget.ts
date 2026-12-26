import { HttpErrorResponse, HttpResourceRef } from '@angular/common/http';
import { Component, computed, input } from '@angular/core';
import { LOGIN_URL } from '../core/auth';

/** The frame every section shares: a heading plus loading and error states. */
@Component({
  selector: 'app-widget',
  template: `
    <section [attr.aria-busy]="data().isLoading()">
      <header>
        <h2>{{ heading() }}</h2>
        <ng-content select="[aside]" />
      </header>
      @if (data().hasValue()) {
        <ng-content />
      } @else if (data().error()) {
        <div class="error" role="alert">
          @if (needsReconnect()) {
            <p>Google access has expired or was not allowed.</p>
            <a class="button" [href]="loginUrl">Reconnect Google</a>
          } @else {
            <p>This could not be loaded right now.</p>
            <button class="button" type="button" (click)="data().reload()">Try again</button>
          }
        </div>
      } @else {
        <p class="loading" role="status">Loading</p>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    section {
      height: 100%;
      padding: 1.5rem;
      border-radius: 1rem;
      background: var(--surface);
    }
    header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
      color: var(--muted);
    }
    h2 {
      font: 650 1.35rem/1.2 var(--display);
      color: var(--ink);
    }
    .error {
      display: grid;
      justify-items: start;
      gap: 0.75rem;
    }
    .loading {
      color: var(--muted);
    }
  `,
})
export class Widget {
  readonly heading = input.required<string>();
  readonly data = input.required<HttpResourceRef<any>>();

  protected readonly loginUrl = LOGIN_URL;
  protected readonly needsReconnect = computed(() => {
    const error = this.data().error();
    return error instanceof HttpErrorResponse && error.error?.code === 'google_reconnect';
  });
}
