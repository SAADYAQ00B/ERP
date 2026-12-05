import { Component, signal, Inject, PLATFORM_ID, OnInit, OnDestroy } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from './layout/sidebar/sidebar';
import { Loader } from './loader/loader';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, Loader],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
 
  protected readonly title = signal('frontend');

 
}