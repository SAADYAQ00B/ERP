import { EnvironmentInjector, Injectable } from '@angular/core';
import { environment } from './environment';
import { HttpClient } from '@angular/common/http';
import { $locationShim } from '@angular/common/upgrade';

@Injectable({
  providedIn: 'root',
})
export class Umservice {
  constructor(private http:HttpClient){}
  post(data:any){
    return this.http.post(`${environment.apiUrl}/UOM/POST`, data)
  }

  get(){
return this.http.get(`${environment.apiUrl}/UOM/GET`)
  }
  deleteum(id:any)
  {
    return this.http.delete(`${environment.apiUrl}/UOM/Delete/${id}`)
  }



}