import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from './environment';

@Injectable({
  providedIn: 'root',
})
export class Partyservice {
  constructor(private http:HttpClient){}

  postparty(data:any){
    return this.http.post(`${environment.apiUrl}/Parties/POST`, data)
  }

getparty(status: string = 'active') {
  return this.http.get(`${environment.apiUrl}/Parties/GET`, { params: { status } });
}

  editparty(data:any){
    return this.http.put(`${environment.apiUrl}/Parties/Edit`,data)
  }

  deactivateparty(id: number) {
     return this.http.put(`${environment.apiUrl}/Parties/Deactivate/${id}`, {}); 
    }

  activateparty(id: number) { 
     return this.http.put(`${environment.apiUrl}/Parties/Activate/${id}`, {}); 
}

}
