import { Injectable, computed, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';

@Injectable({ providedIn: 'root' })
export class LoaderService {
  private readonly router = inject(Router);

  // Kitni requests / navigations abhi chal rahi hain
  private readonly pending = signal(0);
  readonly isLoading = computed(() => this.pending() > 0);

  constructor() {
    // Screen (route) change pe bhi loader chale
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.show();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.hide();
      }
    });
  }

  show(): void {
    this.pending.update(n => n + 1);
  }

  hide(): void {
    this.pending.update(n => Math.max(0, n - 1));
  }
}