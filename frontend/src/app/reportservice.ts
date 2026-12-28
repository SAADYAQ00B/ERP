import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from './environment';

@Injectable({ providedIn: 'root' })
export class Reportservice {
  private url = `${environment.apiUrl}/Reports`;
  constructor(private http: HttpClient) {}

  getstockreports(filter: any = {}) { return this.http.get(`${this.url}/stock`, { params: this.clean(filter) }); }
  getsalesreports(filter: any = {}) { return this.http.get(`${this.url}/sales`, { params: this.clean(filter) }); }
  getpartyreports(filter: any = {}) { return this.http.get(`${this.url}/parties`, { params: this.clean(filter) }); }
  getsupplierreports(filter: any = {}) { return this.http.get(`${this.url}/suppliers`, { params: this.clean(filter) }); }
  getfabricreport(filter: any = {}) { return this.http.get(`${this.url}/fabric`, { params: this.clean(filter) }); }

  private clean(filters: any) {
    return Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v != null && v !== '')
    ) as any;
  }
}