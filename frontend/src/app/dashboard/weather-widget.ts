import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Briefing } from '../core/briefing';
import { describeWeather } from '../core/sky-code';

const CLOUD = 'M7 18h10a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.200 11.100 3.500 3.500 0 0 0 7 18z';

@Component({
  selector: 'app-weather-widget',
  template: `
    @if (weather(); as w) {
      <div class="now">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          @switch (w.icon) {
            @case ('clear') {
              @if (w.is_day) {
                <circle cx="12" cy="12" r="4.5" />
                <path
                  d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800"
                />
              } @else {
                <path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z" />
              }
            }
            @case ('fog') {
              <path d="M4 8h16M6 12h12M4 16h16" />
            }
            @default {
              <g [attr.transform]="w.icon === 'cloud' ? null : 'translate(0 -3)'">
                <path [attr.d]="cloud" />
              </g>
            }
          }
          @switch (w.icon) {
            @case ('rain') {
              <path d="M8 18l-1 3M12.500 18l-1 3M17 18l-1 3" />
            }
            @case ('snow') {
              <path d="M8 19v.01M12 21v.01M16 19v.01" />
            }
            @case ('storm') {
              <path d="M12.500 16l-2 3h3l-2 3" />
            }
          }
        </svg>
        <p class="temperature">{{ round(w.temperature) }}°C</p>
        <p>{{ w.label }}, feels like {{ round(w.feels_like) }}°</p>
      </div>
      <p>
        {{ w.range }}
      </p>
    } @else if (data.error()) {
      <p>
        The weather could not be loaded.
        <button class="link" type="button" (click)="data.reload()">Try again</button>
      </p>
    } @else if (!data.hasValue()) {
      <p role="status">Loading weather</p>
    }

    @if (editing() || needsCity()) {
      <form (submit)="save($event, city.value)">
        <label for="city">Show weather for</label>
        <div class="row">
          <input
            #city
            id="city"
            type="text"
            placeholder="City"
            autocomplete="address-level2"
            minlength="2"
            maxlength="100"
            required
          />
          <button type="submit" [disabled]="saving()">Save</button>
          @if (editing()) {
            <button class="link" type="button" (click)="editing.set(false)">Cancel</button>
          }
        </div>
        @if (problem()) {
          <p role="alert">{{ problem() }}</p>
        }
      </form>
    } @else if (weather(); as w) {
      <p>
        {{ w.location }}
        <button class="link" type="button" (click)="editing.set(true)">Change city</button>
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      align-content: end;
      gap: 0.25rem;
    }
    .now {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      column-gap: 0.75rem;
    }
    .now p:last-child {
      grid-column: 1 / -1;
      font-weight: 600;
    }
    svg {
      width: 3rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .temperature {
      font: 650 2.75rem/1.1 var(--display);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.35rem;
    }
    input {
      flex: 1 1 9rem;
      min-width: 0;
    }
    input,
    button:not(.link) {
      min-height: 2.75rem;
      padding: 0.4rem 0.8rem;
      border: 0;
      border-radius: 0.6rem;
      background: #fff;
      color: #14233f;
    }
    button:not(.link) {
      background: #ffd989;
      color: #14233f;
      font-weight: 600;
    }
    .link {
      min-height: 2rem;
      padding: 0 0.25rem;
      border: 0;
      background: none;
      text-decoration: underline;
    }
  `,
})
export class WeatherWidget {
  private readonly briefing = inject(Briefing);
  protected readonly data = this.briefing.weather;
  protected readonly cloud = CLOUD;
  protected readonly round = Math.round;
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  protected readonly weather = computed(() => {
    const weather = this.data.hasValue() ? this.data.value().weather : null;
    if (!weather) return null;
    const range = [`High ${Math.round(weather.high)}°`, `low ${Math.round(weather.low)}°`];
    if (weather.rain_chance !== null) range.push(`${weather.rain_chance}% chance of rain`);
    return { ...weather, ...describeWeather(weather.code), range: range.join(', ') };
  });
  protected readonly needsCity = computed(() => this.data.hasValue() && !this.weather());

  protected save(event: Event, city: string): void {
    event.preventDefault();
    this.saving.set(true);
    this.problem.set('');
    this.briefing.setCity(city.trim()).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.problem.set(
          error.status === 404
            ? 'No city with that name was found. Check the spelling.'
            : 'The city could not be saved. Please try again.',
        );
      },
    });
  }
}
