import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AnalyticsService } from '../../core/analytics.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css'],
})
export class ForgotPasswordComponent {
  email   = '';
  message = '';
  error   = '';
  loading = false;
  sent    = false;

  constructor(private auth: AuthService, private analytics: AnalyticsService) {}

  submit(): void {
    this.error = '';
    this.message = '';
    if (!this.email) {
      this.error = 'Please enter your email address.';
      return;
    }
    this.loading = true;
    this.auth.forgotPassword(this.email).subscribe({
      next: res => {
        this.analytics.track('password_reset_request');
        this.message = res.message;
        this.sent    = true;
        this.loading = false;
      },
      error: err => {
        this.error   = err.error?.error ?? 'Something went wrong. Please try again.';
        this.loading = false;
      },
    });
  }
}
