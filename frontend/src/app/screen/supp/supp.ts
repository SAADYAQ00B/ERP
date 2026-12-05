import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule } from 'devextreme-angular';
import { Supplierservice } from '../../supplierservice';
import { firstValueFrom } from 'rxjs';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { jsPDF } from 'jspdf';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver';
import { exportDataGrid } from 'devextreme/excel_exporter';


@Component({
  selector: 'app-supp',
  imports: [DxDataGridModule],
  templateUrl: './supp.html',
  styleUrl: './supp.css',
})
export class Supp implements OnInit{

constructor(private supp: Supplierservice){}

  gridData= signal<any>([]);
  ngOnInit(){
    this.getallsupp();
  }

async getallsupp() {
  try {
    const res: any = await firstValueFrom(this.supp.getsupp());
    this.gridData.set([...res]);
  } catch (error: any) {
    alert(error?.error?.message || 'Something Went Wrong');
  }
}

OnGridAdding(e: any) {
  const grid = e.component;

  e.cancel = (async () => {
    try {
      await firstValueFrom(this.supp.postsupp(e.data));
      await this.getallsupp();
      setTimeout(() => grid.cancelEditData());
    } catch (error: any) {
      alert(error?.error?.message || 'Failed to Add Supplier..');
    }
    return true;
  })();
}

OngridEditing(e: any) {
  const grid = e.component;
  const updatedData = Object.assign({}, e.oldData, e.newData);

  e.cancel = (async () => {
    try {
      await firstValueFrom(this.supp.editsupp(updatedData));
      await this.getallsupp();
      setTimeout(() => grid.cancelEditData());
    } catch (error: any) {
      alert(error?.error?.message || 'Failed To Edit Supplier');
    }
    return true;
  })();
}

  
     onExporting(e:any) {
          if (e.format === 'xlsx') {
              const workbook = new Workbook();
              const worksheet = workbook.addWorksheet('Supplier');
              exportDataGrid({
                  component: e.component,
                  worksheet,
                  autoFilterEnabled: true,
              }).then(() => {
                  workbook.xlsx.writeBuffer().then((buffer) => {
                  saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Supplier.xlsx');
                  });
              });
          } 
          else if (e.format === 'pdf') {
              const doc = new jsPDF();
              exportDataGridToPdf({
                  jsPDFDocument: doc,
                  component: e.component
              }).then(() => {
                  doc.save('Supplier.pdf');
              })
          }
      }

      onEditorPreparing(e: any) {
  if (e.parentType === 'dataRow' && e.dataField === 'openingBalance') {
    e.editorOptions.readOnly = !e.row.isNewRow;
  }
}
}
