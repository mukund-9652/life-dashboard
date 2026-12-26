import { computed, Injectable, signal } from '@angular/core';
import { isoDate } from './dates';

export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

@Injectable({ providedIn: 'root' })
export class Clock {
  readonly now = signal(new Date());
  /** Changes only at midnight, so data can be reloaded for the new day. */
  readonly today = computed(() => isoDate(this.now()));

  readonly greeting = computed(() => {
    const hour = this.now().getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    return hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
  });

  readonly sky = computed<SkyPhase>(() => {
    const hour = this.now().getHours();
    if (hour >= 5 && hour < 9) return 'dawn';
    if (hour >= 9 && hour < 17) return 'day';
    return hour >= 17 && hour < 20 ? 'dusk' : 'night';
  });

  constructor() {
    setInterval(() => this.now.set(new Date()), 1000);
  }
}
