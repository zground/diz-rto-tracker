import { Injectable, NgZone, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { AnalyticsService } from './analytics.service';
import { ToastService } from './toast.service';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

/** Install prompt, update-ready prompt and online/offline state. */
@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly canInstall = signal(false);
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly isStandalone = matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  /** iOS Safari has no install prompt: we show "Share → Add to Home Screen" instead. */
  readonly isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  private deferred: BeforeInstallPromptEvent | null = null;

  constructor(
    private sw: SwUpdate,
    private toast: ToastService,
    private analytics: AnalyticsService,
    private zone: NgZone,
  ) {}

  init(): void {
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.deferred = e as BeforeInstallPromptEvent;
      this.canInstall.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.deferred = null;
      this.canInstall.set(false);
      this.analytics.track('pwa_installed');
      this.toast.show('RTO Tracker installed. Find it on your home screen.');
    });
    window.addEventListener('online', () => this.online.set(true));
    window.addEventListener('offline', () => this.online.set(false));

    if (!this.sw.isEnabled) return;
    this.sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => this.toast.show('A new version is ready.', 'info', {
        durationMs: 0,
        action: { label: 'Reload', run: () => document.location.reload() },
      }));
    this.sw.unrecoverable.subscribe(() => document.location.reload());

    const check = () => this.sw.checkForUpdate().catch(() => undefined);
    // Outside the zone: a pending interval would keep the app from ever becoming
    // "stable", which delays service-worker registration (registerWhenStable).
    this.zone.runOutsideAngular(() => setInterval(check, UPDATE_CHECK_MS));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }

  async install(): Promise<void> {
    if (!this.deferred) return;
    await this.deferred.prompt();
    const { outcome } = await this.deferred.userChoice;
    this.analytics.track('pwa_install_prompt', { outcome });
    this.deferred = null;
    this.canInstall.set(false);
  }
}
