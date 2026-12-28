import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from './environment';

@Injectable({ providedIn: 'root' })
export class Stockservice {
  private url = `${environment.apiUrl}/FabricPurchase`;
  constructor(private http: HttpClient) {}

  postfabric(data: any) { return this.http.post(`${this.url}/POST`, data); }
  putfabric(id: number, data: any) { return this.http.put(`${this.url}/Edit/${id}`, data); }
  getfabric(status: string = 'active') { return this.http.get(`${this.url}/GET?status=${status}`); }
  deactivatefabric(id: number) { return this.http.put(`${this.url}/Deactivate/${id}`, {}); }
  activatefabric(id: number) { return this.http.put(`${this.url}/Activate/${id}`, {}); }
  deleteitem(itemId: number) { return this.http.delete(`${this.url}/DeleteItem/${itemId}`); }

  getissues() { return this.http.get(`${this.url}/Issues`); }
  issuefabric(data: any) { return this.http.post(`${this.url}/Issue`, data); }
  editissue(id: number, data: any) { return this.http.put(`${this.url}/Issue/Edit/${id}`, data); }
  approveissue(id: number) { return this.http.put(`${this.url}/Issue/Approve/${id}`, {}); }
  deleteissue(id: number) { return this.http.delete(`${this.url}/Issue/Delete/${id}`); }

  getreturns() { return this.http.get(`${this.url}/Returns`); }
  returnfabric(data: any) { return this.http.post(`${this.url}/Return`, data); }
  deletereturn(id: number) { return this.http.delete(`${this.url}/Return/Delete/${id}`); }
}