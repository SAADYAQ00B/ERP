import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DxButtonModule, DxTextBoxModule } from 'devextreme-angular';
import { Authservice } from '../authservice';

@Component({
  selector: 'app-login',
  imports: [DxTextBoxModule, DxButtonModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  constructor(private auth: Authservice, private router: Router) {}

  userName = '';
  password = '';
  error = signal('');
  loading = signal(false);
  showPassword = signal(false);

  async submit() {
    if (this.loading()) return;
    if (!this.userName.trim() || !this.password) {
      this.error.set('Username And Password Are Required');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.userName.trim(), this.password);
      this.router.navigate(['/dashboard']);
    } catch (e: any) {
      this.error.set(e?.error?.message || 'Something Went Wrong');
      this.password = '';
      this.showPassword.set(false);
    } finally {
      this.loading.set(false);
    }
  }
}