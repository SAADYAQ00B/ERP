import { Component, OnInit, signal, computed } from '@angular/core';
import { Expenseservice } from '../expenseservice';
import { firstValueFrom } from 'rxjs';
import { DxDataGridModule } from 'devextreme-angular';
import { exportDataGrid } from 'devextreme/excel_exporter';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { jsPDF } from 'jspdf';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-expense',
  imports: [DxDataGridModule,CommonModule],
  templateUrl: './expense.html',
  styleUrl: './expense.css',
})
export class Expense implements OnInit{

  constructor(private exp:Expenseservice){}

  ngOnInit(): void {
    this.getallexpense();
  }

  expense = signal<any[]>([]);

   cards = computed(() => {
    const list = this.expense();
    const now = new Date();
    const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const thisKey = key(now);
    const lastKey = key(new Date(now.getFullYear(), now.getMonth() - 1, 1));

    const sum = (arr: any[]) => arr.reduce((s, e) => s + (e.price || 0), 0);
    const thisM = list.filter(e => (e.expenseDate ?? '').slice(0, 7) === thisKey);
    const lastM = list.filter(e => (e.expenseDate ?? '').slice(0, 7) === lastKey);
    const top = [...list].sort((a, b) => (b.price || 0) - (a.price || 0))[0];

    const t = sum(thisM);
    const l = sum(lastM);
    const change = l ? Math.round(((t - l) / l) * 100) : null;

    return [
      { label: 'TOTAL EXPENSES', value: sum(list), sub: `${list.length} entries` },
      { label: 'THIS MONTH', value: t,
        sub: change === null ? `${thisM.length} entries` : `${Math.abs(change)}% ${change >= 0 ? 'more' : 'less'} than last month` },
      { label: 'LAST MONTH', value: l, sub: `${lastM.length} entries` },
      { label: 'HIGHEST EXPENSE', value: top?.price ?? 0, sub: top?.name ?? 'No expenses yet' }
    ];
  });

  async getallexpense()
  {
    try {
      const res : any = await firstValueFrom(this.exp.getexpense());
      this.expense.set([...res])
    } catch (error:any) {
      alert(error?.error?.message || 'Could Not Load Expense');
    }
  }


  async onGridAdding(e: any){
    const grid = e.component;

    e.cancel = (async ()=>{
      try{
        await firstValueFrom(this.exp.postexpense(e.data));
        await this.getallexpense();
         grid.cancelEditData();
      } catch(error:any){
        alert(error?.error?.message || "Failed To Add Expense")
      }
      return true;
    })();
  }


  async onGridEditing(e:any){
   
    const grid = e.component;
    const editdata = Object.assign({}, e.oldData, e.newData);

    e.cancel = (async ()=>{

       try {
      await firstValueFrom(this.exp.editexpense(e.key, editdata));
      await this.getallexpense();
      grid.cancelEditData();
  
   } catch (error: any) {
      alert(error?.error?.message || "Failed to Edit Expense")
    }
    return true;
      })();
  }


async onGridDelete(e: any) {
  e.cancel = (async () => {
    try {
      await firstValueFrom(this.exp.deleteexpense(e.key));
      await this.getallexpense();
    } catch (error: any) {
      alert(error?.error?.message || "Failed to Delete Expense");
    }
    return true;
  })();
}






    onExporting(e:any) {
          if (e.format === 'xlsx') {
              const workbook = new Workbook();
              const worksheet = workbook.addWorksheet('Expense');
              exportDataGrid({
                  component: e.component,
                  worksheet,
                  autoFilterEnabled: true,
              }).then(() => {
                  workbook.xlsx.writeBuffer().then((buffer) => {
                  saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Expense.xlsx');
                  });
              });
          } 
          else if (e.format === 'pdf') {
              const doc = new jsPDF();
              exportDataGridToPdf({
                  jsPDFDocument: doc,
                  component: e.component
              }).then(() => {
                  doc.save('Expense.pdf');
              })
          }
      }

}
