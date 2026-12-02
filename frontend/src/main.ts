import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { AppComponent } from './app/app.component';
import { authInterceptor } from './app/core/auth.interceptor';
import { authGuard, guestGuard } from './app/guards/auth.guard';
import { CalendarComponent } from './app/components/calendar/calendar.component';
import { LoginComponent } from './app/components/login/login.component';
import { RegisterComponent } from './app/components/register/register.component';
import { ForgotPasswordComponent } from './app/components/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './app/components/reset-password/reset-password.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimations(),
    provideRouter(
      [
        { path: '',                component: CalendarComponent,       canActivate: [authGuard],  title: 'RTO Tracker' },
        { path: 'login',           component: LoginComponent,          canActivate: [guestGuard], title: 'Sign in · RTO Tracker' },
        { path: 'register',        component: RegisterComponent,       canActivate: [guestGuard], title: 'Create account · RTO Tracker' },
        { path: 'forgot-password', component: ForgotPasswordComponent, canActivate: [guestGuard], title: 'Forgot password · RTO Tracker' },
        { path: 'reset-password',  component: ResetPasswordComponent,                             title: 'Reset password · RTO Tracker' },
        { path: '**', redirectTo: '' },
      ],
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register once the app is stable (or after 30s) so it never competes with first paint.
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
}).catch(err => console.error(err));
