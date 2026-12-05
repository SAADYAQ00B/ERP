import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from './environment';
@Injectable({
  providedIn: 'root',
})
export class Posservice {
  constructor(private http:HttpClient){}


 getproduct(supplierId?: number) {
  const params: any = supplierId ? { supplierId } : {};
  return this.http.get(`${environment.apiUrl}/Pos/POS`, { params });
}

postsale(payload: any) {
  return this.http.post(`${environment.apiUrl}/Sale/POST`, payload);
}

getsales(){
  return this.http.get(`${environment.apiUrl}/Sale/GET`);
}

getsale(id: number) {
  return this.http.get(`${environment.apiUrl}/Sale/${id}`);
}

deletesale(id: number) {
  return this.http.delete(`${environment.apiUrl}/Sale/Delete/${id}`);
}

putsale(id: number, payload: any) {
  return this.http.put(`${environment.apiUrl}/Sale/Edit/${id}`, payload);
}

}
