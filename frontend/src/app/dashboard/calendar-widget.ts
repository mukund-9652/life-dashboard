import { Component, computed, inject } from '@angular/core';
import { Briefing } from '../core/briefing';
import { Clock } from '../core/clock';
import { clockTime, eventState, eventTime } from '../core/dates';
import { Widget } from './widget';

@Component({
  selector: 'app-calendar-widget',
  imports: [Widget],
  template: `
    <app-widget heading="Today" [data]="data">
      @if (events().length) {
        <ul>
          @for (event of events(); track event.id) {
            <li [class]="event.state">
              <span class="time">
                {{ event.time }}
                @if (event.state === 'now') {
                  <span class="badge">Now</span>
                }
              </span>
              <div class="details">
                <a [href]="event.link" target="_blank" rel="noopener">{{ event.title }}</a>
                @if (event.until || event.location) {
                  <p>
                    {{ event.until }}
                    @if (event.location) {
                      <span class="location">{{ event.location }}</span>
                    }
                  </p>
                }
                @if (event.meet_link && event.state !== 'past') {
                  <a class="meet" [href]="event.meet_link" target="_blank" rel="noopener">
                    Join with Google Meet
                  </a>
                }
              </div>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">Nothing on your calendar. The day is yours.</p>
      }
    </app-widget>
  `,
  styles: `
    li {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr);
      gap: 1rem;
      padding-block: 0.85rem;
      border-top: 1px solid var(--line);
    }
    .time {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .badge {
      display: block;
      color: var(--accent);
    }
    .details > a:first-child {
      font-weight: 600;
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    .details > a:first-child:hover {
      text-decoration: underline;
    }
    p {
      color: var(--muted);
      overflow-wrap: anywhere;
    }
    .location {
      display: block;
    }
    .past {
      color: var(--muted);
    }
    .past a {
      font-weight: 400;
    }
    .meet {
      display: inline-block;
      padding-block: 0.25rem;
      color: var(--accent);
      font-weight: 600;
    }
  `,
})
export class CalendarWidget {
  private readonly clock = inject(Clock);
  protected readonly data = inject(Briefing).calendar;

  protected readonly events = computed(() => {
    if (!this.data.hasValue()) return [];
    return this.data.value().events.map((event) => {
      const time = eventTime(event, this.clock.today());
      const timed = time !== 'All day' && !time.startsWith('Until');
      return {
        ...event,
        time,
        until: timed ? `Until ${clockTime(new Date(event.end))}` : '',
        state: eventState(event, this.clock.now()),
      };
    });
  });
}
