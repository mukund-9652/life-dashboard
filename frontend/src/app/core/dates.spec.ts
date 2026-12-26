import { dueLabel, eventState, eventTime } from './dates';
import { CalendarEvent, Task } from './models';

const event = (start: Date, end: Date) =>
  ({ start: start.toISOString(), end: end.toISOString(), all_day: false }) as CalendarEvent;

describe('dates', () => {
  it('labels events that began yesterday by when they end', () => {
    const night = event(new Date(2026, 0, 1, 22), new Date(2026, 0, 2, 6));
    expect(eventTime(night, '2026-01-02')).toMatch(/^Until 0?6:00/);
    const trip = event(new Date(2026, 0, 1, 22), new Date(2026, 0, 3, 6));
    expect(eventTime(trip, '2026-01-02')).toBe('All day');
  });

  it('knows whether an event is over, on or ahead', () => {
    const lunch = event(new Date(2026, 0, 1, 12), new Date(2026, 0, 1, 13));
    expect(eventState(lunch, new Date(2026, 0, 1, 11))).toBe('later');
    expect(eventState(lunch, new Date(2026, 0, 1, 12))).toBe('now');
    expect(eventState(lunch, new Date(2026, 0, 1, 13))).toBe('past');
  });

  it('describes due dates as local days, across a month end', () => {
    const due = (date: string) => dueLabel({ due: date } as Task, '2026-01-31');
    expect(due('2026-01-31')).toBe('Due today');
    expect(due('2026-02-01')).toBe('Due tomorrow');
    expect(due('2026-01-30')).toContain('Overdue');
  });
});
