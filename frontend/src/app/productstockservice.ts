import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from './environment';

@Injectable({ providedIn: 'root' })
export class Productstockservice {
  private url = `${environment.apiUrl}/Product`;
  constructor(private http: HttpClient) {}

  get(status: string) { return this.http.get(`${this.url}/GET?status=${status}`); }
  post(data: any) { return this.http.post(`${this.url}/POST`, data); }
  put(id: number, data: any) { return this.http.put(`${this.url}/Edit/${id}`, data); }
  deactivate(id: number) { return this.http.put(`${this.url}/Deactivate/${id}`, {}); }
  activate(id: number) { return this.http.put(`${this.url}/Activate/${id}`, {}); }
}