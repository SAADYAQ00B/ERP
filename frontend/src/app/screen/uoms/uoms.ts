import { Component, OnInit, signal } from '@angular/core';
import { Umservice } from '../../umservice';
import { firstValueFrom } from 'rxjs';
import { DxDataGridModule } from 'devextreme-angular';

@Component({
  selector: 'app-uoms',
  imports: [DxDataGridModule],
  templateUrl: './uoms.html',
  styleUrl: './uoms.css',
})
export class Uoms implements OnInit{

  gridData= signal<any>([]);

  ngOnInit() {
    this.getum();
  }

 
constructor(private um:Umservice){}

 async getum(){
    try {
      let res:any= await firstValueFrom(this.um.get());
      this.gridData.set(res);
    } catch (error :any) {
      alert("something went wrong");
    }
  }


async getdelete(id:any)
{
  try {
    let res = await firstValueFrom(this.um.deleteum(id));
    alert("um Deleted Successfully");

     this.getum();

   } catch (error: any) {
    alert(error?.error?.message || "Failed To Delete UOM");
    this.getum();
  }
}

onGridDelete(e: any) {
  let idToDelete = e.data.um;
  this.getdelete(idToDelete); 
}

async OnGridAdding(e:any)
{
try {
    let newData = e.data;

    await firstValueFrom(this.um.post(newData));

    alert("Data Added Successfully!..");
    this.getum();
} catch (error: any) {
  alert(error?.error?.message ||"Failed To Add Data..");
}
  
}
}
