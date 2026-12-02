import { AfterViewInit, ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Display ad unit IDs from AdSense → Ads → By ad unit.
 * A slot left as 'TODO' renders nothing and the AdSense script is never loaded,
 * so the app pays zero performance cost until ads are actually switched on.
 *
 * Placement policy: dashboard only, below the fold, away from the check-in and
 * calendar controls (accidental-click policy). No ads on auth screens: they have
 * no publisher content and AdSense treats that as a policy violation.
 */
export const AD_SLOTS = {
  dashboardBottom: 'TODO',
} as const;

export const isAdSlotConfigured = (slot: string): boolean => /^\d+$/.test(slot);

let scriptRequested = false;
function loadAdSenseOnce(client: string): void {
  if (scriptRequested) return;
  scriptRequested = true;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
  document.head.appendChild(s);
}

@Component({
  selector: 'app-ad-slot',
  standalone: true,
  template: `
    @if (enabled) {
      <span class="ad-label">Advertisement</span>
      <ins class="adsbygoogle"
           [style.min-height.px]="minHeight"
           [attr.data-ad-client]="client"
           [attr.data-ad-slot]="slot"
           [attr.data-ad-format]="format"
           data-full-width-responsive="true"></ins>
    }
  `,
  styles: [`
    :host { display: block; }
    .ad-label { display: block; font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .08em; margin-bottom: 6px; }
    ins.adsbygoogle { display: block; width: 100%; }
    ins.adsbygoogle[data-ad-status="unfilled"] { display: none; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdSlotComponent implements AfterViewInit {
  @Input({ required: true }) slot!: string;
  @Input() format: 'auto' | 'rectangle' | 'horizontal' | 'vertical' = 'auto';
  /** Reserved height so the fill doesn't shift layout (CLS). */
  @Input() minHeight = 100;

  readonly client = environment.adsenseClient;

  get enabled(): boolean {
    return isAdSlotConfigured(this.slot);
  }

  ngAfterViewInit(): void {
    if (!this.enabled) return;
    loadAdSenseOnce(this.client);
    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch (e) {
      console.warn('AdSense slot init failed', e);
    }
  }
}
