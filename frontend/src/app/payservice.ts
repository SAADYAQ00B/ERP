import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from './environment';

@Injectable({
  providedIn: 'root',
})
export class Payservice {
  constructor(private http:HttpClient){}

  getpay(){
    return this.http.get(`${environment.apiUrl}/Payment/GET`)
  }
  postpay(data : any){
    return this.http.post(`${environment.apiUrl}/Payment/POST`, data)
  }
  reversepayment(id: number){
    return this.http.delete(`${environment.apiUrl}/Payment/Reverse/${id}`)
  }

  uploadproof(file: File){
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post(`${environment.apiUrl}/Payment/Upload`, fd)
  }
}
