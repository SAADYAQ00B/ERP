import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule } from 'devextreme-angular';
import { Partyservice } from '../../partyservice';
import { firstValueFrom } from 'rxjs';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { jsPDF } from 'jspdf';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver';
import { exportDataGrid } from 'devextreme/excel_exporter';
@Component({
  selector: 'app-part',
  imports: [DxDataGridModule],
  templateUrl: './part.html',
  styleUrl: './part.css',
})
export class Part implements OnInit{
  constructor(private party:Partyservice){}

  gridData= signal<any>([]);

  ngOnInit(): void {
    this.getallparty();
  }

  async getallparty(){
    try {
      let res:any = await firstValueFrom(this.party.getparty());
      this.gridData.set([...res]);
    } catch (error:any) {
      alert(error?.error?.message || "Something Went Wrong");
    }
  }

  async onGridAdding(e:any){
    const grid = e.component;

    e.cancel = (async () =>{
    try {

      await firstValueFrom(this.party.postparty(e.data));
      await this.getallparty();
      setTimeout(() => grid.cancelEditData());   
    } catch (error : any) {
      alert(error?.error?.message || "Failed To Add Parties")
    }
    return true;
    })();
  }

  async onGridEditing(e:any){
    const grid = e.component;
    const updateddata = Object.assign({}, e.oldData, e.newData);

    e.cancel = (async ()=>{
    try {
     await firstValueFrom(this.party.editparty(updateddata));
     await this.getallparty();
    setTimeout(() => grid.cancelEditData());
    } catch (error: any) {
      alert(error?.error?.message || "Failed to Edit Parties")
    }
    return true;
    })();
  }





   onExporting(e:any) {
        if (e.format === 'xlsx') {
            const workbook = new Workbook();
            const worksheet = workbook.addWorksheet('Party');
            exportDataGrid({
                component: e.component,
                worksheet,
                autoFilterEnabled: true,
            }).then(() => {
                workbook.xlsx.writeBuffer().then((buffer) => {
                saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Party.xlsx');
                });
            });
        } 
        else if (e.format === 'pdf') {
            const doc = new jsPDF();
            exportDataGridToPdf({
                jsPDFDocument: doc,
                component: e.component
            }).then(() => {
                doc.save('Party.pdf');
            })
        }
    }

      onEditorPreparing(e: any) {
  if (e.parentType === 'dataRow' && e.dataField === 'openingBalance') {
    e.editorOptions.readOnly = !e.row.isNewRow;
  }
}
}
