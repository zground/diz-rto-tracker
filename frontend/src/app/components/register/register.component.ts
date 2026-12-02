import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AnalyticsService } from '../../core/analytics.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css'],
})
export class RegisterComponent {
  fullName   = '';
  employeeNo = '';
  email      = '';
  password   = '';
  error      = '';
  loading    = false;
  showPass   = false;

  constructor(private auth: AuthService, private router: Router, private analytics: AnalyticsService) {}

  submit(): void {
    this.error = '';
    if (!this.fullName.trim() || !this.employeeNo.trim() || !this.email.trim() || !this.password) {
      this.error = 'Please fill in all fields.';
      return;
    }
    if (this.password.length < 8) {
      this.error = 'Password must be at least 8 characters.';
      return;
    }
    this.loading = true;
    this.auth.register({
      fullName: this.fullName,
      employeeNo: this.employeeNo,
      email: this.email,
      password: this.password,
    }).subscribe({
      next: () => {
        this.analytics.track('sign_up', { method: 'password' });
        this.router.navigate(['/']);
      },
      error: err => {
        this.error   = err.error?.error ?? 'Registration failed. Please try again.';
        this.loading = false;
      },
    });
  }
}
