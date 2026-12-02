import { Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';

type Consent = 'granted' | 'denied';
const CONSENT_KEY = 'rto_analytics_consent';

/** Event names sent to GA4. Keep this list as the single source of truth for reporting. */
export type AnalyticsEvent =
  | 'login' | 'sign_up' | 'logout'
  | 'log_attendance'      // { status, source: 'quick' | 'calendar', day_type: 'rto' | 'bonus' }
  | 'remove_attendance'
  | 'save_holiday' | 'remove_holiday'
  | 'change_month'        // { direction: 'prev' | 'next' | 'pick' | 'today', method?: 'swipe' }
  | 'pwa_install_prompt'  // { outcome }
  | 'pwa_installed'
  | 'password_reset_request'
  | 'support_click';

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window { dataLayer: unknown[]; gtag?: (...args: unknown[]) => void; }
}

/**
 * GA4, privacy-first:
 *  - Off entirely while environment.gaMeasurementId is empty (no banner, no requests).
 *  - gtag.js is only loaded after the user accepts; declining loads nothing.
 *  - Never sends names, employee numbers, emails, dates or query strings.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly id = environment.gaMeasurementId;
  readonly enabled = /^G-[A-Z0-9]+$/.test(this.id);
  readonly consent = signal<Consent | null>(this.readConsent());
  private loaded = false;

  constructor(private router: Router) {}

  /** Call once at startup. */
  init(): void {
    if (!this.enabled) return;
    if (this.consent() === 'granted') this.load();

    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      const path = e.urlAfterRedirects.split(/[?#]/)[0]; // drop ?token=… and friends
      this.send('page_view', { page_path: path, page_location: location.origin + path, page_title: document.title });
    });
  }

  get needsConsent(): boolean {
    return this.enabled && this.consent() === null;
  }

  setConsent(value: Consent): void {
    localStorage.setItem(CONSENT_KEY, value);
    this.consent.set(value);
    if (value === 'granted') {
      this.load();
    } else if (this.loaded) {
      window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
    }
  }

  track(event: AnalyticsEvent, params: Params = {}): void {
    this.send(event, params);
  }

  private send(event: string, params: Params): void {
    if (!this.loaded || this.consent() !== 'granted') return;
    window.gtag?.('event', event, params);
  }

  private load(): void {
    if (this.loaded || !this.enabled) return;
    this.loaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); }; // gtag.js expects `arguments`
    window.gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    window.gtag('config', this.id, {
      send_page_view: false, // page views are sent on router navigation, without query strings
      app_display_mode: matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
    });

    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${this.id}`;
    document.head.appendChild(s);

    const path = location.pathname;
    this.send('page_view', { page_path: path, page_location: location.origin + path, page_title: document.title });
  }

  private readConsent(): Consent | null {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  }
}
