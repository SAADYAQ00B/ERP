import { Injectable } from '@angular/core';
import { environment } from './environment';
import { HttpClient } from '@angular/common/http';
@Injectable({
  providedIn: 'root',
})
export class Reportservice {

  constructor(private http:HttpClient){}

  getstockreports(filter: any ={}){
    return this.http.get(`${environment.apiUrl}/Reports/stock`, {params: this.clean(filter)});
  }

  getsalesreports(filter: any ={}){
    return this.http.get(`${environment.apiUrl}/Reports/sales`, {params: this.clean(filter)});
  }

  getpartyreports(filter: any={}){
    return this.http.get(`${environment.apiUrl}/Reports/parties`, {params: this.clean(filter)});
  }

  getsupplierreports(filter: any={}){
    return this.http.get(`${environment.apiUrl}/Reports/suppliers`, {params: this.clean(filter)});
  }


  private clean(filters: any) {
  return Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v != null && v !== '')
  ) as any;
}
}
