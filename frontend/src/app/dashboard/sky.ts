import { Component, computed, inject } from '@angular/core';
import { Clock } from '../core/clock';

/** A sky that follows the user's clock, with the sun or moon crossing it. */
@Component({
  selector: 'app-sky',
  host: { '[class]': 'clock.sky()' },
  template: `
    <div class="orb" aria-hidden="true" [style.left.%]="orb().x" [style.top.%]="orb().y"></div>
    <ng-content />
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      isolation: isolate;
      overflow: hidden;
      color: #14233f;
    }
    :host(.dawn) {
      background: linear-gradient(170deg, #b9d4f2 0%, #f6dccb 60%, #ffcf9e 100%);
    }
    :host(.day) {
      background: linear-gradient(170deg, #8fc3f5 0%, #c5e1fa 60%, #e8f3fd 100%);
    }
    :host(.dusk) {
      background: linear-gradient(170deg, #1f2a5a 0%, #573a72 60%, #96475f 100%);
      color: #fff;
    }
    :host(.night) {
      background: linear-gradient(170deg, #0a1230 0%, #16244d 60%, #263a6b 100%);
      color: #fff;
    }
    .orb {
      position: absolute;
      z-index: -1;
      width: clamp(4rem, 10vw, 7rem);
      aspect-ratio: 1;
      border-radius: 50%;
      translate: -50% -50%;
      background: #ffd989;
      box-shadow: 0 0 5rem 1.5rem #ffe3a899;
    }
    :host(.dusk) .orb {
      background: #a8503c;
      box-shadow: 0 0 5rem 1.5rem #d9795f66;
    }
    :host(.night) .orb {
      background: #5a6a97;
      box-shadow: 0 0 4rem 0.5rem #5a6a9755;
    }
  `,
})
export class Sky {
  protected readonly clock = inject(Clock);

  /** The sun is up from 5 to 20, matching the sky colours, and the moon has the rest. */
  protected readonly orb = computed(() => {
    const now = this.clock.now();
    const hour = now.getHours() + now.getMinutes() / 60;
    const progress = this.clock.sky() === 'night' ? ((hour + 4) % 24) / 9 : (hour - 5) / 15;
    return { x: 5 + progress * 90, y: 95 - Math.sin(progress * Math.PI) * 75 };
  });
}
