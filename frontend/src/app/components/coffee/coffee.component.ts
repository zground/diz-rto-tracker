import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { AnalyticsService } from '../../core/analytics.service';

export const SUPPORT_URL = 'https://buymeacoffee.com/dizwebsolutions';

/**
 * "Buy me a coffee" link. A plain link, not the BMC widget: no third-party
 * script on load (Core Web Vitals) and nothing external before consent.
 */
@Component({
  selector: 'app-coffee',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (variant) {
      @case ('row') {
        <a class="menu-row" [href]="url" target="_blank" rel="noopener" (click)="track()">
          <span class="menu-ico" aria-hidden="true">☕</span>
          <span class="menu-text"><strong>Buy me a coffee</strong><small>Keep RTO Tracker free and growing</small></span>
          <span class="ext" aria-hidden="true">↗</span>
        </a>
      }
      @case ('inline') {
        <a class="coffee-inline" [href]="url" target="_blank" rel="noopener" (click)="track()">☕ Buy me a coffee</a>
      }
      @default {
        <a class="coffee-pill" [href]="url" target="_blank" rel="noopener" (click)="track()">
          <span aria-hidden="true">☕</span> Buy me a coffee
        </a>
      }
    }
  `,
  styles: [`
    :host { display: contents; }
    .coffee-pill {
      display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 999px;
      font-size: 14px; font-weight: 700; color: var(--brand-strong); background: var(--brand-soft);
      border: 1.5px solid transparent; text-decoration: none; transition: border-color .2s, transform .12s;
    }
    .coffee-pill:hover { border-color: var(--brand); }
    .coffee-pill:active { transform: scale(.97); }
    .menu-row {
      display: flex; align-items: center; gap: 14px; width: 100%;
      padding: 12px 4px; border-radius: 12px; text-decoration: none; color: inherit;
    }
    .menu-row:hover { background: var(--surface-2); }
    .menu-ico { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; flex: none; font-size: 17px; background: var(--brand-soft); }
    .menu-text { flex: 1; display: flex; flex-direction: column; }
    .menu-text small { color: var(--muted); font-size: 12.5px; }
    .ext { color: var(--muted); font-size: 15px; }
    .coffee-inline { font-weight: 700; color: var(--brand); white-space: nowrap; }
  `],
})
export class CoffeeComponent {
  @Input() variant: 'pill' | 'row' | 'inline' = 'pill';
  /** Where the link sits, for analytics: login, account, footer. */
  @Input({ required: true }) placement!: string;

  readonly url = SUPPORT_URL;

  constructor(private analytics: AnalyticsService) {}

  track(): void {
    this.analytics.track('support_click', { placement: this.placement });
  }
}
