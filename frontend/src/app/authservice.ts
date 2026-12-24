import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from './environment';

@Injectable({ providedIn: 'root' })
export class Authservice {
  constructor(private http: HttpClient) {}

  user = signal<{ userName: string; role: string } | null>(null);
  ready = signal(false);

  async login(userName: string, password: string) {
    const res: any = await firstValueFrom(
      this.http.post(`${environment.apiUrl}/Auth/Login`, { userName, password })
    );
    this.user.set(res);
  }

  async logout() {
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/Auth/Logout`, {}));
    } finally {
      this.user.set(null);
    }
  }

  async check() {
    try {
      this.user.set(await firstValueFrom(this.http.get<any>(`${environment.apiUrl}/Auth/Me`)));
    } catch {
      this.user.set(null);
    } finally {
      this.ready.set(true);
    }
  }

  changePassword(currentPassword: string, newPassword: string) {
  return firstValueFrom(
    this.http.post<any>(`${environment.apiUrl}/Auth/ChangePassword`, { currentPassword, newPassword })
  );
}
}