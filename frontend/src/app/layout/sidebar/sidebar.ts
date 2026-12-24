import { Component, signal, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Authservice } from '../../authservice';
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  host: { '[class.collapsed]': 'collapsed()' },
})
export class Sidebar {
  collapsed = signal(localStorage.getItem('sidebarCollapsed') === '1');

  toggle() {
    this.collapsed.update(v => !v);
    localStorage.setItem('sidebarCollapsed', this.collapsed() ? '1' : '0');
  }

  reportsOpen = signal(false);

toggleReports() {
  if (this.collapsed()) {
    this.collapsed.set(false);
    localStorage.setItem('sidebarCollapsed', '0');
    this.reportsOpen.set(true);
    return;
  }
  this.reportsOpen.update(v => !v);
}

private auth = inject(Authservice);
private router = inject(Router);

async logout() {
  await this.auth.logout();
  this.router.navigate(['/login']);
}

}