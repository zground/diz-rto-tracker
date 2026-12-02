import { Component, OnInit } from '@angular/core';
import { version as APP_VERSION } from '../../package.json';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { AnalyticsService } from './core/analytics.service';
import { PwaService } from './core/pwa.service';
import { ToastService } from './core/toast.service';
import { FooterComponent } from './components/footer/footer.component';
import { CoffeeComponent } from './components/coffee/coffee.component';
import { SheetComponent } from './components/sheet/sheet.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, FooterComponent, SheetComponent, CoffeeComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit {
  readonly version = APP_VERSION;
  accountOpen = false;

  constructor(
    public auth: AuthService,
    public analytics: AnalyticsService,
    public pwa: PwaService,
    public toast: ToastService,
  ) {}

  ngOnInit(): void {
    this.analytics.init();
    this.pwa.init();
  }

  get showIosInstallHint(): boolean {
    return this.pwa.isIos && !this.pwa.isStandalone;
  }

  install(): void {
    this.accountOpen = false;
    this.pwa.install();
  }

  toggleAnalytics(on: boolean): void {
    this.analytics.setConsent(on ? 'granted' : 'denied');
  }

  signOut(): void {
    this.accountOpen = false;
    this.analytics.track('logout');
    this.auth.logout();
  }
}
