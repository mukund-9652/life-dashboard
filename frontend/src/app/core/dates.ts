import { CalendarEvent, Task } from './models';

/** The local calendar date as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function clockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function eventTime(event: CalendarEvent, today: string): string {
  if (event.all_day) return 'All day';
  const start = new Date(event.start);
  const end = new Date(event.end);
  if (isoDate(start) < today) {
    return isoDate(end) > today ? 'All day' : `Until ${clockTime(end)}`;
  }
  return clockTime(start);
}

export function eventState(event: CalendarEvent, now: Date): 'past' | 'now' | 'later' {
  if (event.all_day) return 'later';
  if (new Date(event.end) <= now) return 'past';
  return new Date(event.start) <= now ? 'now' : 'later';
}

export function dueLabel(task: Task, today: string): string {
  if (!task.due) return '';
  const [year, month, day] = task.due.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const [y, m, d] = today.split('-').map(Number);
  if (task.due === today) return 'Due today';
  if (task.due === isoDate(new Date(y, m - 1, d + 1))) return 'Due tomorrow';
  const label = due.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return task.due < today ? `Overdue since ${label}` : `Due ${label}`;
}

export function receivedLabel(iso: string, today: string): string {
  const date = new Date(iso);
  return isoDate(date) === today
    ? clockTime(date)
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
