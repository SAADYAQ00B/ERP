import { Component, signal, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from './layout/sidebar/sidebar';
import { Loader } from './loader/loader';
import { inject } from '@angular/core';
import { Authservice } from './authservice';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, Loader],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  
  protected auth = inject(Authservice);
  
  protected readonly title = signal('frontend');
  private observer: MutationObserver | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {}

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      
      // 1. Pehli baar check karein
      this.removeLicenseBanner();

      // 2. Sirf dx-license element par nazar rakhein, poore body par nahi
      this.observer = new MutationObserver(() => {
        this.removeLicenseBanner();
      });

      // Hum body par nazar rakhenge lekin sirf tab action lenge jab dx-license add ho
      this.observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  }

  private removeLicenseBanner() {
    const licenseElements = document.querySelectorAll('dx-license');
    licenseElements.forEach(el => {
      // remove() ki jagah display none karein taake Angular ka loop na tootay
      (el as HTMLElement).style.cssText = 'display: none !important; visibility: hidden !important; opacity: 0 !important; height: 0 !important; width: 0 !important; position: absolute !important; top: -9999px !important; left: -9999px !important; pointer-events: none !important; background: transparent !important;';
    });
  }

  ngOnDestroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}