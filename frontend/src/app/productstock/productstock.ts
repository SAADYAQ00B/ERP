import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule, DxSelectBoxModule } from 'devextreme-angular';
import { firstValueFrom } from 'rxjs';
import { Productstockservice } from '../productstockservice';
import { Supplierservice } from '../supplierservice';
import { Umservice } from '../umservice';
import { NotifyService } from '../notifyservice';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-productstock',
  imports: [DxDataGridModule, DxSelectBoxModule, RouterLink],
  templateUrl: './productstock.html',
  styleUrl: '../fabricstock/fabricstock.css',
})
export class Productstock implements OnInit {
  constructor(private product: Productstockservice, private supplier: Supplierservice,
    private uom: Umservice, private notify: NotifyService) {}

  gridData = signal<any[]>([]);
  suppliers = signal<any[]>([]);
  uoms = signal<any[]>([]);
  status = signal('active');
   categories = ['Baba', 'Baby', 'Mix'];
   
  statusOptions = [
    { id: 'active', text: 'Active' },
    { id: 'deactive', text: 'Deactivated' },
    { id: 'all', text: 'All' },
  ];

  private itemsGrid: any;
  rows: any[] = [];

  ngOnInit() {
    this.load();
    this.loadLookups();
  }

  async load() {
    try {
      this.gridData.set(await firstValueFrom(this.product.get(this.status())) as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load products');
    }
  }

  async loadLookups() {
    try {
      this.suppliers.set(await firstValueFrom(this.supplier.getsupp('all')) as any[]);
      this.uoms.set(await firstValueFrom(this.uom.get()) as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load suppliers or units');
    }
  }

  onStatusChange(e: any) {
    this.status.set(e.value);
    this.load();
  }

  remainingOf = (row: any) => (row.items ?? []).reduce((sum: number, i: any) => sum + i.remaining, 0);
  isActiveRow = (e: any) => e.row.data.isActive;
  isInactiveRow = (e: any) => !e.row.data.isActive;
  canDeactivate = (e: any) => e.row.data.isActive && this.remainingOf(e.row.data) <= 0;

  // saved rows cannot be deleted, only rows that are not saved yet
  canRemoveRow = (e: any) => !e.row.data.id;

  onItemsInit(e: any) { this.itemsGrid = e.component; }
  onInitNewRow() { this.rows = []; }

  onEditingStart(e: any) {
    this.rows = (e.data.items || []).map((i: any) => ({ ...i }));
    setTimeout(() => e.component.cellValue(e.component.getRowIndexByKey(e.key), 'touched', true));
  }

  onEditorPreparing(e: any) {
    if (e.parentType === 'dataRow' && e.dataField === 'supplierId') {
      const current = e.row?.data?.supplierId;
      e.editorOptions.dataSource = this.suppliers().filter(s => s.isActive || s.id === current);
    }
  }

  onRowInserting(e: any) { e.cancel = this.save(e.data); }
  onRowUpdating(e: any) { e.cancel = this.save({ ...e.oldData, ...e.newData }, e.key); }

  private async save(data: any, id?: number): Promise<boolean> {
    await this.itemsGrid?.saveEditData();
    const rows: any[] = this.itemsGrid?.option('dataSource') || [];

    if (!rows.length) {
      this.notify.error('At least one size row is required');
      return true;
    }
    const sizes = rows.map(r => r.size?.trim().toLowerCase());
    if (new Set(sizes).size !== sizes.length) {
      this.notify.error('Same size is added more than once');
      return true;
    }

    const payload = {
      supplierId: data.supplierId,
      uomId: data.uomId,
      fabricName: data.fabricName,
      category: data.category,
      type: data.type?.trim() || null,
      totalAmount: rows.reduce((sum, r) => sum + (r.quantity || 0) * (r.purchaseRate || 0), 0),
      items: rows.map(r => ({
        id: r.id ?? 0,
        size: r.size?.trim() || '',
        quantity: r.quantity || 0,
        purchaseRate: r.purchaseRate || 0,
        saleRate: r.saleRate || 0,
      })),
    };

    try {
      const res: any = await firstValueFrom(id ? this.product.put(id, payload) : this.product.post(payload));
      this.notify.success(res?.message || 'Saved');
      await this.load();
      return false;
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
      return true;
    }
  }

  deactivate = (e: any) => {
    if (confirm(`Deactivate "${e.row.data.fabricName}"?`)) this.run(this.product.deactivate(e.row.data.id));
  };
  activate = (e: any) => this.run(this.product.activate(e.row.data.id));

  private async run(request: any) {
    try {
      const res: any = await firstValueFrom(request);
      this.notify.success(res?.message || 'Done');
      await this.load();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }
}