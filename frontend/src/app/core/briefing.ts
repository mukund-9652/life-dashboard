import { httpResource, HttpClient } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Clock } from './clock';
import { clockTime, eventState } from './dates';
import { CalendarEvent, Inbox, Priority, Task, Weather } from './models';

/** Loads each part of the briefing on its own, so one failure never hides the others. */
@Injectable()
export class Briefing {
  private readonly http = inject(HttpClient);
  private readonly clock = inject(Clock);
  private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  readonly calendar = httpResource<{ events: CalendarEvent[] }>(() => this.daily('/api/calendar'));
  readonly tasks = httpResource<{ tasks: Task[] }>(() => this.daily('/api/tasks'));
  readonly inbox = httpResource<Inbox>(() => '/api/emails');
  readonly weather = httpResource<{ weather: Weather | null }>(() => '/api/weather');

  private readonly all = [this.calendar, this.tasks, this.inbox, this.weather];
  readonly loading = computed(() => this.all.some((part) => part.isLoading()));

  readonly summary = computed(() => {
    const parts: string[] = [];
    if (this.calendar.hasValue()) parts.push(this.describeDay(this.calendar.value().events));
    if (this.inbox.hasValue()) {
      const count = this.inbox.value().unread_count;
      parts.push(count ? `${plural(count, 'unread email')}.` : 'Your inbox is all read.');
    }
    if (this.tasks.hasValue()) {
      const today = this.clock.today();
      const due = this.tasks.value().tasks.filter((task) => task.due && task.due <= today).length;
      parts.push(due ? `${plural(due, 'task')} due.` : 'No tasks due.');
    }
    return parts.join(' ');
  });

  reload(): void {
    this.all.forEach((part) => part.reload());
  }

  setCity(city: string): Observable<{ weather: Weather }> {
    return this.http
      .put<{ weather: Weather }>('/api/weather', { city })
      .pipe(tap((result) => this.weather.set(result)));
  }

  setPriority(task: Task, level: Priority | null): Observable<unknown> {
    return this.http
      .put(`/api/tasks/${encodeURIComponent(task.id)}/priority`, { level })
      .pipe(tap(() => this.tasks.reload()));
  }

  private daily(url: string) {
    this.clock.today();
    return { url, params: { tz: this.timeZone } };
  }

  private describeDay(events: CalendarEvent[]): string {
    if (!events.length) return 'Nothing on your calendar today.';
    const now = this.clock.now();
    const next = events.find((event) => !event.all_day && new Date(event.start) > now);
    if (next) return `Next up is ${next.title} at ${clockTime(new Date(next.start))}.`;
    const open = events.some((event) => eventState(event, now) !== 'past');
    return open ? 'Nothing else starts today.' : 'Your calendar is done for today.';
  }
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? '' : 's'}`;
}
