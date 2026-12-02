import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CoffeeComponent } from '../coffee/coffee.component';
import { AnalyticsService } from '../../core/analytics.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, CoffeeComponent],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent implements OnInit {
  employeeNo = '';
  password   = '';
  error      = '';
  loading    = false;
  showPass   = false;
  expired    = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private analytics: AnalyticsService,
  ) {}

  ngOnInit(): void {
    this.expired = this.route.snapshot.queryParamMap.has('expired');
  }

  submit(): void {
    this.error = '';
    if (!this.employeeNo.trim() || !this.password) {
      this.error = 'Enter your employee number and password.';
      return;
    }
    this.loading = true;
    this.auth.login({ employeeNo: this.employeeNo.trim(), password: this.password }).subscribe({
      next: () => {
        this.analytics.track('login', { method: 'password' });
        this.router.navigate(['/']);
      },
      error: err => {
        this.error   = err.error?.error ?? 'Sign in failed. Please try again.';
        this.loading = false;
      },
    });
  }
}
