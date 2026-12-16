import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from './environment';
@Injectable({
  providedIn: 'root',
})
export class Stockservice {
  constructor(private http:HttpClient){}

  postfabric(data:any){
    return this.http.post(`${environment.apiUrl}/FabricPurchase/POST`, data)
  }

  putfabric(id: number, payload: any) {
  return this.http.put(`${environment.apiUrl}/FabricPurchase/Edit/${id}`, payload);
}

getfabric(status: string = 'active') {
  return this.http.get(`${environment.apiUrl}/FabricPurchase/GET?status=${status}`);
}

deactivatefabric(id: number) {
  return this.http.put(`${environment.apiUrl}/FabricPurchase/Deactivate/${id}`, {});
}

activatefabric(id: number) {
  return this.http.put(`${environment.apiUrl}/FabricPurchase/Activate/${id}`, {});
}


}
