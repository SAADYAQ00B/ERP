import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from './environment';

@Injectable({
  providedIn: 'root',
})
export class Supplierservice {
constructor(private http:HttpClient){}

postsupp(data:any){
  return this.http.post(`${environment.apiUrl}/Supplier/POST`, data)
}

getsupp(status: string = 'active') {
  return this.http.get(`${environment.apiUrl}/Supplier/GET`, { params: { status } });
}

editsupp(data:any){
  return this.http.put(`${environment.apiUrl}/Supplier/Edit`, data)
}

deactivatesupp(id: number) { 
  return this.http.put(`${environment.apiUrl}/Supplier/Deactivate/${id}`, {}); 
}
activatesupp(id: number) {
   return this.http.put(`${environment.apiUrl}/Supplier/Activate/${id}`, {}); 
  }


}
