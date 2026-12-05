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

getsupp(){
  return this.http.get(`${environment.apiUrl}/Supplier/GET`)
}

editsupp(data:any){
  return this.http.put(`${environment.apiUrl}/Supplier/Edit`, data)
}

// searchsupp(keyword : string)
// {
//   return this.http.get(`${environment.apiUrl}/Supplier/Search?keyword=${keyword}`)
// }

}
