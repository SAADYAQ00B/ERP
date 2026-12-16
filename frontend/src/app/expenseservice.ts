import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from './environment';

@Injectable({
  providedIn: 'root',
})
export class Expenseservice {

constructor(private http: HttpClient){}

postexpense(data:any){
  return this.http.post(`${environment.apiUrl}/Expense/Post`, data)
}

getexpense(){
  return this.http.get(`${environment.apiUrl}/Expense/Get`)
}

editexpense(id:any , data:any ){
  return this.http.put(`${environment.apiUrl}/Expense/Edit/${id}`, data)
}

deleteexpense(id:any){
  return this.http.delete(`${environment.apiUrl}/Expense/Delete/${id}`)
}

}
