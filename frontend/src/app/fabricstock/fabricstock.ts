import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule } from 'devextreme-angular';
import { Stockservice } from '../stockservice';
import { firstValueFrom } from 'rxjs';
import { Supplierservice } from '../supplierservice';
import { Umservice } from '../umservice';
import { CommonModule } from '@angular/common';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { jsPDF } from 'jspdf';
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver';
import { exportDataGrid } from 'devextreme/excel_exporter';

@Component({
  selector: 'app-fabricstock',
  imports: [DxDataGridModule, CommonModule],
  templateUrl: './fabricstock.html',
  styleUrl: './fabricstock.css',
})
export class Fabricstock implements OnInit{
  constructor(private stock:Stockservice,
            private uom: Umservice,
            private supplier: Supplierservice
  ){}

    gridData= signal<any>([]);
    suppliers = signal<any[]>([]); 
    uoms = signal<any[]>([]);
  
    private coloursGrid: any;
    colourItems:any[]=[];

    
  ngOnInit(){
    this.getallstock();
    this.loadSuppliers();
    this.loadUoms();
  }

  onColoursInit(e: any) {
  this.coloursGrid = e.component;
}

onEditingStart(e: any) {
  this.colourItems = (e.data.items || []).map((i: any) => ({ ...i }));
}

  async getallstock()
  {
    try {
      const res: any = await firstValueFrom(this.stock.getfabric());
      this.gridData.set([...res]);
    } catch (error: any) {
      alert(error?.error?.message || 'Something Went Wrong');
    }
  }

  async loadSuppliers() {
    try {
      const res: any = await firstValueFrom(this.supplier.getsupp());
      this.suppliers.set([...res]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load suppliers');
    }
  }

  async loadUoms() {
    try {
      const res: any = await firstValueFrom(this.uom.get());
      this.uoms.set([...res]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load units');
    }
  }

  async onRowInserting(e: any) {
    e.cancel = true; 
    const formData = e.data;

      await this.coloursGrid?.saveEditData();
    
      const colourTableRows = this.coloursGrid?.option('dataSource') || [];

    if (!colourTableRows || colourTableRows.length === 0) {
      alert('At least One Row of Fabric Item is Required');
      return;
    }

     const colors = colourTableRows.map((i: any) => i.colour?.trim().toLowerCase());
    const hasDuplicateColor = colors.some((val: string, i: number) => colors.indexOf(val) !== i);
    if (hasDuplicateColor) {
      alert('Same Colour Is Added More Than Once');
      return;
    }

    const payload = {
      supplierId: formData.supplierId,
      uomId: formData.uomId,
      fabricName: formData.fabricName,
      category: formData.category,
      totalAmount: formData.totalAmount || 0,
      type: formData.type?.trim(),
      items: colourTableRows.map((i: any) => ({
        colour: i.colour,
        quantity: i.quantity || 0,
         size: i.size?.trim() || null,
        purchaseRate: i.purchaseRate ?? null,
        saleRate: i.saleRate || 0
      }))
    };
    try{
    const res: any = await firstValueFrom(this.stock.postfabric(payload));
    alert (res?.message || 'Fabric Stock Added Successfully');

    e.component.cancelEditData();
    this.getallstock();
   } catch (error: any) {
      alert(error?.error?.message || 'Something Went Wrong');
    }
  } 


  onRowEditing(e:any){
    
    e.cancel = (async ()=>{
      try {
        await this.coloursGrid?.saveEditData();
        const rows :any[] = this.coloursGrid?.option('dataSource') || [];
    const merged = Object.assign({}, e.oldData, e.newData);
      
    if (rows.length === 0) {
        alert('At least One Row of Fabric Item is Required');
        return true;
      }

      const colors = rows.map((i: any) => i.colour?.trim().toLowerCase());
      if (colors.some((val: string, i: number) => colors.indexOf(val) !== i)) {
        alert('Same Colour Is Added More Than Once');
        return true;
      }

      const payload = {
        supplierId: merged.supplierId,
        uomId: merged.uomId,
        fabricName: merged.fabricName,
        category: merged.category,
        totalAmount: merged.totalAmount || 0,
        type: merged.type?.trim(),
        items: rows.map((i: any) => ({
          colour: i.colour,
          quantity: i.quantity || 0,
          size: i.size?.trim() || null,
          purchaseRate: i.purchaseRate ?? null,
          saleRate: i.saleRate || 0
        }))
      };

      const res: any = await firstValueFrom(this.stock.putfabric(e.key, payload));
      alert(res?.message || 'Fabric Stock Updated Successfully');
      await this.getallstock();
    } catch (error: any) {
      alert(error?.error?.message || 'Failed to Edit Fabric Stock');
    }
    return true;
    })();
  }

  onExporting(e:any) {
          if (e.format === 'xlsx') {
              const workbook = new Workbook();
              const worksheet = workbook.addWorksheet('Stock');
              exportDataGrid({
                  component: e.component,
                  worksheet,
                  autoFilterEnabled: true,
              }).then(() => {
                  workbook.xlsx.writeBuffer().then((buffer) => {
                  saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Stock.xlsx');
                  });
              });
          } 
          else if (e.format === 'pdf') {
              const doc = new jsPDF();
              exportDataGridToPdf({
                  jsPDFDocument: doc,
                  component: e.component
              }).then(() => {
                  doc.save('StockDetails.pdf');
              })
          }
      }
}
