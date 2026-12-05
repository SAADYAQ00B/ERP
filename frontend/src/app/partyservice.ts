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

  getparty(){
    return this.http.get(`${environment.apiUrl}/Parties/GET`)
  }

  editparty(data:any){
    return this.http.put(`${environment.apiUrl}/Parties/Edit`,data)
  }

}
