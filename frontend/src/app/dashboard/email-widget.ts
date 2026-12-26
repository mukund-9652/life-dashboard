import { Component, computed, inject } from '@angular/core';
import { Briefing } from '../core/briefing';
import { Clock } from '../core/clock';
import { receivedLabel } from '../core/dates';
import { Widget } from './widget';

@Component({
  selector: 'app-email-widget',
  imports: [Widget],
  template: `
    <app-widget heading="Unread email" [data]="data">
      @if (data.hasValue()) {
        <span aside>{{ data.value().unread_count.toLocaleString() }} in total</span>
      }
      @if (emails().length) {
        <ul>
          @for (email of emails(); track email.id) {
            <li>
              <a [href]="email.link" target="_blank" rel="noopener">
                <span class="top">
                  <span class="sender">{{ email.sender }}</span>
                  @if (email.important) {
                    <span class="important">Important</span>
                  }
                  <time [attr.datetime]="email.received_at">{{ email.received }}</time>
                </span>
                <span class="subject">{{ email.subject }}</span>
                <span class="snippet">{{ email.snippet }}</span>
              </a>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">You have read everything.</p>
      }
    </app-widget>
  `,
  styles: `
    li {
      border-top: 1px solid var(--line);
    }
    a {
      display: grid;
      padding-block: 0.75rem;
      text-decoration: none;
    }
    a:hover .subject {
      text-decoration: underline;
    }
    .top {
      display: flex;
      align-items: baseline;
      gap: 0.6rem;
    }
    .sender,
    .subject,
    .snippet {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sender {
      font-weight: 650;
    }
    .important {
      color: var(--medium);
      font-size: 0.875rem;
      font-weight: 600;
    }
    time {
      margin-left: auto;
      flex: none;
      color: var(--muted);
      font-size: 0.875rem;
    }
    .snippet,
    .empty {
      color: var(--muted);
    }
  `,
})
export class EmailWidget {
  private readonly clock = inject(Clock);
  protected readonly data = inject(Briefing).inbox;

  protected readonly emails = computed(() => {
    if (!this.data.hasValue()) return [];
    const today = this.clock.today();
    return this.data
      .value()
      .emails.map((email) => ({ ...email, received: receivedLabel(email.received_at, today) }));
  });
}
