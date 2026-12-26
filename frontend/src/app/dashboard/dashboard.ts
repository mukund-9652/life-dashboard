import { Component, computed, inject, input, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { Briefing } from '../core/briefing';
import { Clock } from '../core/clock';
import { clockTime } from '../core/dates';
import { User } from '../core/models';
import { CalendarWidget } from './calendar-widget';
import { EmailWidget } from './email-widget';
import { Sky } from './sky';
import { TaskWidget } from './task-widget';
import { WeatherWidget } from './weather-widget';

@Component({
  selector: 'app-dashboard',
  imports: [CalendarWidget, EmailWidget, Sky, TaskWidget, WeatherWidget],
  providers: [Briefing],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  readonly user = input.required<User>();

  protected readonly auth = inject(Auth);
  protected readonly clock = inject(Clock);
  protected readonly briefing = inject(Briefing);
  protected readonly time = computed(() => clockTime(this.clock.now()));
  protected readonly date = computed(() =>
    this.clock.now().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }),
  );
  protected readonly disconnecting = signal<'no' | 'busy' | 'failed'>('no');

  protected disconnect(): void {
    this.disconnecting.set('busy');
    this.auth.disconnect().subscribe({ error: () => this.disconnecting.set('failed') });
  }
}
