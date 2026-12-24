import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule , DxSelectBoxModule} from 'devextreme-angular';
import { Stockservice } from '../stockservice';
import { firstValueFrom } from 'rxjs';
import { Supplierservice } from '../supplierservice';
import { Umservice } from '../umservice';
import { CommonModule } from '@angular/common';
import { NotifyService } from '../notifyservice';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-fabricstock',
  imports: [DxDataGridModule,DxSelectBoxModule, CommonModule, RouterLink ],
  templateUrl: './fabricstock.html',
  styleUrl: './fabricstock.css',
})
export class Fabricstock implements OnInit{
  constructor(private stock:Stockservice,
            private uom: Umservice,
            private supplier: Supplierservice,
            private notify:NotifyService
  ){}

    gridData= signal<any>([]);
    suppliers = signal<any[]>([]); 
    uoms = signal<any[]>([]);
    status = signal<string>('active');

statusOptions = [
  { id: 'active', text: 'Active' },
  { id: 'deactive', text: 'Deactivated' },
  { id: 'all', text: 'All' },
  { id: 'finished', text: 'Sold-out items' },
];

    private coloursGrid: any;
    colourItems:any[]=[];
    
  ngOnInit(){
    this.getallstock();
    this.loadSuppliers();
    this.loadUoms();
  }


onStatusChange(e: any) {
  this.status.set(e.value);
  this.getallstock();
}

isActiveRow = (e: any) => e.row.data.isActive;
isInactiveRow = (e: any) => !e.row.data.isActive;

remainingOf = (row: any) => (row.items ?? []).reduce((sum: number, i: any) => sum + i.remaining, 0);
isFinished = (row: any) => (row.items ?? []).every((i: any) => i.remaining <= 0);
canDeactivate = (e: any) => e.row.data.isActive && this.isFinished(e.row.data);

onRowPrepared(e: any) {
  if (e.rowType === 'data' && e.data.isActive && this.isFinished(e.data)) e.rowElement.classList.add('out-row');
}

onDeactivate = (e: any) => { e.event?.preventDefault(); this.deactivate(e.row.data); };
onActivate = (e: any) => { e.event?.preventDefault(); this.activate(e.row.data); };



  onColoursInit(e: any) {
  this.coloursGrid = e.component;
}

onEditingStart(e: any) {
  this.colourItems = (e.data.items || []).map((i: any) => ({ ...i }));
  setTimeout(() => e.component.cellValue(e.component.getRowIndexByKey(e.key), 'touched', true));
}

onInitNewRow() {
  this.colourItems = [];
}

onEditorPreparing(e: any) {
  if (e.parentType === 'dataRow' && e.dataField === 'supplierId') {
    const current = e.row?.data?.supplierId;
    e.editorOptions.dataSource = this.suppliers().filter(s => s.isActive || s.id === current);
  }
}

async deactivate(row: any) {
  if (!confirm(`"${row.fabricName}" Deactivate ?`)) return;
  try {
    const res: any = await firstValueFrom(this.stock.deactivatefabric(row.id));
    this.notify.success(res?.message || 'Fabric Deactivated');
    this.getallstock();
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Something Went Wrong');
  }
}

async activate(row: any) {
  try {
    const res: any = await firstValueFrom(this.stock.activatefabric(row.id));
  this.notify.success(res?.message || 'Fabric Activated');
    this.getallstock();
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Something Went Wrong');
  }
}


   async getallstock()
  {
    try {
    const res: any = await firstValueFrom(this.stock.getfabric(this.status() === 'finished' ? 'active' : this.status()));
    this.gridData.set(this.status() === 'finished' ? res.filter((r: any) => this.isFinished(r)) : [...res]);
    } catch (error: any) {
       this.notify.error(error?.error?.message || 'Something Went Wrong');

    }
  }

  async loadSuppliers() {
    try {
      const res: any = await firstValueFrom(this.supplier.getsupp('all'));
      this.suppliers.set([...res]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load suppliers');
    }
  }

  async loadUoms() {
    try {
      const res: any = await firstValueFrom(this.uom.get());
      this.uoms.set([...res]);
    } catch (error: any) {
       this.notify.error(error?.error?.message || 'Could not load units');
    }
  }

  onRowInserting(e: any) {
    e.cancel = (async () => {
      try {
        const formData = e.data;
        await this.coloursGrid?.saveEditData();
        const colourTableRows = this.coloursGrid?.option('dataSource') || [];

        if (!colourTableRows || colourTableRows.length === 0) {
           this.notify.error('At least One Row of Fabric Item is Required');
          return true;
        }

        const colors = colourTableRows.map((i: any) => i.colour?.trim().toLowerCase());
        const hasDuplicateColor = colors.some((val: string, i: number) => colors.indexOf(val) !== i);
        if (hasDuplicateColor) {
            this.notify.error('Same Colour Is Added More Than Once');
          return true;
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

        const res: any = await firstValueFrom(this.stock.postfabric(payload));
            this.notify.success(res?.message || 'Fabric Stock Added Successfully');
        await this.getallstock();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Something Went Wrong');
        return true;
      }
    })();
  } 


  onRowEditing(e:any){
    e.cancel = (async ()=>{
      try {
        await this.coloursGrid?.saveEditData();
        const rows :any[] = this.coloursGrid?.option('dataSource') || [];
        const merged = Object.assign({}, e.oldData, e.newData);
      
        if (rows.length === 0) {
            this.notify.error('At least One Row of Fabric Item is Required');
          return true;
        }

        const colors = rows.map((i: any) => i.colour?.trim().toLowerCase());
        if (colors.some((val: string, i: number) => colors.indexOf(val) !== i)) {
            this.notify.error('Same Colour Is Added More Than Once');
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
             id: i.id ?? null,
            colour: i.colour,
            quantity: i.quantity || 0,
            size: i.size?.trim() || null,
            purchaseRate: i.purchaseRate ?? null,
            saleRate: i.saleRate || 0
          }))
        };

        const res: any = await firstValueFrom(this.stock.putfabric(e.key, payload));
                this.notify.success(res?.message || 'Fabric Stock Updated Successfully');
        await this.getallstock();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed to Edit Fabric Stock');
        return true;
      }
    })();
  }


}
