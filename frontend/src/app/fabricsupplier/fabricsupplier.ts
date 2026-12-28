import { Component, OnInit, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DxDataGridModule, DxSelectBoxModule } from 'devextreme-angular';
import { firstValueFrom } from 'rxjs';
import { FabricSupplierservice } from '../fabric-supplier-service';
import { NotifyService } from '../notifyservice';

@Component({
  selector: 'app-fabricsupplier',
  imports: [DxDataGridModule, DxSelectBoxModule, DecimalPipe],
  templateUrl: './fabricsupplier.html',
  styleUrl: './fabricsupplier.css',
})
export class fabricsupplier implements OnInit {

  constructor(private supp: FabricSupplierservice, private notify: NotifyService) {}

  all = signal<any[]>([]);
  status = signal<string>('active');
  statusOptions = [
    { id: 'active', text: 'Active' },
    { id: 'deactive', text: 'Deactivated' },
    { id: 'all', text: 'All' },
  ];

  gridData = computed(() => {
    const s = this.status();
    return this.all().filter(x => s === 'all' || (s === 'active' ? x.isActive : !x.isActive));
  });

  cards = computed(() => {
    const list = this.all();
    const active = list.filter(x => x.isActive);
    return [
      { label: 'TOTAL VENDORS', value: active.length, prefix: '' },
      { label: 'TOTAL PAYABLE', value: active.reduce((sum, x) => sum + x.openingBalance, 0), prefix: 'Rs. ' },
      { label: 'WITH BALANCE', value: active.filter(x => x.openingBalance > 0).length, prefix: '' },
      { label: 'DEACTIVATED', value: list.length - active.length, prefix: '' },
    ];
  });

  ngOnInit() {
    this.getallsupp();
  }

  onStatusChange(e: any) {
    this.status.set(e.value);
  }

  async getallsupp() {
    try {
      const res: any = await firstValueFrom(this.supp.getfabricsupp('all'));
      this.all.set([...res]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  isActiveRow = (e: any) => e.row.data.isActive;
  isInactiveRow = (e: any) => !e.row.data.isActive;
  canDeactivate = (e: any) => e.row.data.isActive && e.row.data.openingBalance === 0;

  onDeactivate = (e: any) => { e.event?.preventDefault(); this.deactivate(e.row.data); };
  onActivate = (e: any) => { e.event?.preventDefault(); this.activate(e.row.data); };

  async deactivate(row: any) {
    if (!confirm(`"${row.name}" Deactivate ?`)) return;
    try {
      const res: any = await firstValueFrom(this.supp.deactivatefabricsupp(row.id));
      this.notify.success(res?.message || 'Supplier Deactivated');
      await this.getallsupp();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  async activate(row: any) {
    try {
      const res: any = await firstValueFrom(this.supp.activatefabricsupp(row.id));
      this.notify.success(res?.message || 'Supplier Activated');
      await this.getallsupp();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  OnGridAdding(e: any) {
    e.cancel = (async () => {
      try {
        const res: any = await firstValueFrom(this.supp.postfabricsupp(e.data));
        this.notify.success(res?.message || 'Supplier Added Successfully');
        await this.getallsupp();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed to Add Supplier..');
        return true;
      }
    })();
  }

  OngridEditing(e: any) {
    const updatedData = Object.assign({}, e.oldData, e.newData);

    e.cancel = (async () => {
      try {
        const res: any = await firstValueFrom(this.supp.editfabricsupp(updatedData));
        this.notify.success(res?.message || 'Supplier Updated Successfully');
        await this.getallsupp();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed To Edit Supplier');
        return true;
      }
    })();
  }

  onEditorPreparing(e: any) {
    if (e.parentType === 'dataRow' && e.dataField === 'openingBalance') {
      e.editorOptions.readOnly = !e.row.isNewRow;
    }
  }
}