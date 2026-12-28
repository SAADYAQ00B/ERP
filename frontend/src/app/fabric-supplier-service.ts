import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from './environment';

@Injectable({
  providedIn: 'root',
})
export class FabricSupplierservice {
constructor(private http:HttpClient){}

postfabricsupp(data:any){
  return this.http.post(`${environment.apiUrl}/FabricSupplier/POST`, data)
}

getfabricsupp(status: string = 'active') {
  return this.http.get(`${environment.apiUrl}/FabricSupplier/GET`, { params: { status } });
}

editfabricsupp(data:any){
  return this.http.put(`${environment.apiUrl}/FabricSupplier/Edit`, data)
}

deactivatefabricsupp(id: number) { 
  return this.http.put(`${environment.apiUrl}/FabricSupplier/Deactivate/${id}`, {}); 
}
activatefabricsupp(id: number) {
   return this.http.put(`${environment.apiUrl}/FabricSupplier/Activate/${id}`, {}); 
  }


}
