import { Component, computed, inject, signal } from '@angular/core';
import { Briefing } from '../core/briefing';
import { Clock } from '../core/clock';
import { dueLabel } from '../core/dates';
import { Priority, Task } from '../core/models';
import { Widget } from './widget';

const LEVELS: { level: Priority; label: string }[] = [
  { level: 'high', label: 'High' },
  { level: 'medium', label: 'Medium' },
  { level: 'low', label: 'Low' },
];

@Component({
  selector: 'app-task-widget',
  imports: [Widget],
  template: `
    <app-widget heading="Tasks" [data]="data">
      @if (failed()) {
        <p class="failed" role="alert">The priority was not saved. Please try again.</p>
      }
      @for (group of groups(); track group.level) {
        <h3 [class]="group.level">{{ group.label }} priority</h3>
        <ul>
          @for (task of group.tasks; track task.id) {
            <li>
              <div class="details">
                @if (task.link) {
                  <a [href]="task.link" target="_blank" rel="noopener">{{ task.title }}</a>
                } @else {
                  {{ task.title }}
                }
                <p>
                  @if (task.dueText) {
                    <span [class.overdue]="task.overdue">{{ task.dueText }}</span>
                  }
                  {{ task.list }}
                </p>
              </div>
              <select
                #choice
                [attr.aria-label]="'Priority of ' + task.title"
                title="Auto follows the due date"
                (change)="choose(task, choice)"
              >
                <option value="" [selected]="!task.priority_chosen">Auto</option>
                @for (option of levels; track option.level) {
                  <option
                    [value]="option.level"
                    [selected]="task.priority_chosen && task.priority === option.level"
                  >
                    {{ option.label }}
                  </option>
                }
              </select>
            </li>
          }
        </ul>
      } @empty {
        <p class="empty">No open tasks.</p>
      }
    </app-widget>
  `,
  styles: `
    h3 {
      margin-top: 1rem;
      padding-bottom: 0.35rem;
      font: 600 1rem/1.4 var(--body);
    }
    h3:first-of-type {
      margin-top: 0;
    }
    .high,
    .overdue,
    .failed {
      color: var(--high);
    }
    .medium {
      color: var(--medium);
    }
    .low {
      color: var(--low);
    }
    li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding-block: 0.6rem;
      border-top: 1px solid var(--line);
    }
    .details {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    a {
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
    }
    p {
      color: var(--muted);
      font-size: 0.925rem;
    }
    p span {
      margin-right: 0.5rem;
    }
    select {
      flex: none;
      min-height: 2.5rem;
      padding: 0.25rem 0.5rem;
      border: 1px solid var(--line);
      border-radius: 0.5rem;
      background: var(--surface);
    }
  `,
})
export class TaskWidget {
  private readonly briefing = inject(Briefing);
  private readonly clock = inject(Clock);
  protected readonly data = this.briefing.tasks;
  protected readonly levels = LEVELS;
  protected readonly failed = signal(false);

  protected readonly groups = computed(() => {
    if (!this.data.hasValue()) return [];
    const today = this.clock.today();
    const tasks = this.data
      .value()
      .tasks.map((task) => ({ ...task, dueText: dueLabel(task, today) }));
    return LEVELS.map((group) => ({
      ...group,
      tasks: tasks.filter((task) => task.priority === group.level),
    })).filter((group) => group.tasks.length);
  });

  protected choose(task: Task, select: HTMLSelectElement): void {
    this.failed.set(false);
    this.briefing.setPriority(task, (select.value || null) as Priority | null).subscribe({
      error: () => {
        this.failed.set(true);
        select.value = task.priority_chosen ? task.priority : '';
      },
    });
  }
}
