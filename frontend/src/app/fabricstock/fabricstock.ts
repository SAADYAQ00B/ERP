import { Component, OnInit, signal } from '@angular/core';
import { DxDataGridModule, DxSelectBoxModule, DxPopupModule, DxNumberBoxModule, DxTextBoxModule } from 'devextreme-angular';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Stockservice } from '../stockservice';
import { Supplierservice } from '../supplierservice';
import { FabricSupplierservice } from '../fabric-supplier-service';
import { Umservice } from '../umservice';
import { NotifyService } from '../notifyservice';

type Mode = 'issue' | 'edit' | 'return' | 'sendBack';

@Component({
  selector: 'app-fabricstock',
  imports: [DxDataGridModule, DxSelectBoxModule, DxPopupModule, DxNumberBoxModule, DxTextBoxModule, CommonModule, RouterLink],
  templateUrl: './fabricstock.html',
  styleUrl: './fabricstock.css',
})
export class Fabricstock implements OnInit {
  constructor(private stock: Stockservice, private uom: Umservice,
    private supplier: Supplierservice, private fabricSupplier: FabricSupplierservice,
    private notify: NotifyService) {}

  gridData = signal<any>([]);
  suppliers = signal<any[]>([]);          // fabric suppliers
  productSuppliers = signal<any[]>([]);   // suppliers who receive fabric
  uoms = signal<any[]>([]);
  status = signal<string>('active');

  statusOptions = [
    { id: 'active', text: 'Active' },
    { id: 'deactive', text: 'Deactivated' },
    { id: 'all', text: 'All' },
    { id: 'finished', text: 'Finished items' },
  ];

  private coloursGrid: any;
  colourItems: any[] = [];

  popupOpen = signal(false);
  mode = signal<Mode>('issue');
  form: any = {};
  titles = {
    issue: 'Issue Fabric to Supplier',
    edit: 'Edit Issue',
    return: 'Return from Supplier',
    sendBack: 'Return to Fabric Supplier',
  };

  ngOnInit() {
    this.getallstock();
    this.loadLookups();
  }

  async loadLookups() {
    try {
      this.suppliers.set(await firstValueFrom(this.fabricSupplier.getfabricsupp('all')) as any[]);
      this.productSuppliers.set(await firstValueFrom(this.supplier.getsupp('active')) as any[]);
      this.uoms.set(await firstValueFrom(this.uom.get()) as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load suppliers or units');
    }
  }

  async getallstock() {
    try {
      const status = this.status() === 'finished' ? 'active' : this.status();
      const [res, issues, returns]: any[] = await Promise.all([
        firstValueFrom(this.stock.getfabric(status)),
        firstValueFrom(this.stock.getissues()),
        firstValueFrom(this.stock.getreturns()),
      ]);

      for (const row of res) {
        const ids = row.items.map((i: any) => i.id);
        row.issues = issues.filter((x: any) => ids.includes(x.fabricPurchaseItemId));
        row.returns = returns.filter((x: any) => ids.includes(x.fabricPurchaseItemId));
      }

      this.gridData.set(this.status() === 'finished' ? res.filter((r: any) => this.isFinished(r)) : res);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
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
  hasStock = (e: any) => e.row.data.remaining > 0;
  notApproved = (e: any) => !e.row.data.isApproved;
  canReturn = (e: any) => e.row.data.quantity > e.row.data.returned;
  statusOf = (x: any) => x.isApproved ? 'Approved' : 'Pending';

  onRowPrepared(e: any) {
    if (e.rowType === 'data' && e.data.isActive && this.isFinished(e.data)) e.rowElement.classList.add('out-row');
  }

  onDeactivate = (e: any) => {
    e.event?.preventDefault();
    if (confirm(`Deactivate "${e.row.data.fabricName}"?`)) this.run(this.stock.deactivatefabric(e.row.data.id));
  };
  onActivate = (e: any) => {
    e.event?.preventDefault();
    this.run(this.stock.activatefabric(e.row.data.id));
  };

  // ---------- Add / Edit ----------

  onColoursInit(e: any) { this.coloursGrid = e.component; }
  onInitNewRow() { this.colourItems = []; }

  onEditingStart(e: any) {
    this.colourItems = (e.data.items || []).map((i: any) => ({ ...i }));
    setTimeout(() => e.component.cellValue(e.component.getRowIndexByKey(e.key), 'touched', true));
  }

  onEditorPreparing(e: any) {
    if (e.parentType === 'dataRow' && e.dataField === 'fabricSupplierId') {
      const current = e.row?.data?.fabricSupplierId;
      e.editorOptions.dataSource = this.suppliers().filter(s => s.isActive || s.id === current);
    }
  }

  onRowInserting(e: any) { e.cancel = this.save(e.data); }
  onRowEditing(e: any) { e.cancel = this.save({ ...e.oldData, ...e.newData }, e.key); }

  // returning true keeps the popup open
  private async save(data: any, id?: number): Promise<boolean> {
    await this.coloursGrid?.saveEditData();
    const rows: any[] = this.coloursGrid?.option('dataSource') || [];

    if (!rows.length) {
      this.notify.error('At least one fabric row is required');
      return true;
    }
    const colours = rows.map(r => r.colour?.trim().toLowerCase());
    if (new Set(colours).size !== colours.length) {
      this.notify.error('Same colour is added more than once');
      return true;
    }

    const payload = {
      fabricSupplierId: data.fabricSupplierId,
      uomId: data.uomId,
      fabricName: data.fabricName,
      category: data.category,
      totalAmount: data.totalAmount || 0,
      type: data.type?.trim(),
      items: rows.map(r => ({
        id: r.id ?? null,
        colour: r.colour,
        quantity: r.quantity || 0,
        size: r.size?.trim() || null,
        purchaseRate: r.purchaseRate ?? null,
      })),
    };

    try {
      const res: any = await firstValueFrom(id ? this.stock.putfabric(id, payload) : this.stock.postfabric(payload));
      this.notify.success(res?.message || 'Saved');
      await this.getallstock();
      return false;
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
      return true;
    }
  }

  // ---------- Issue, return, delete ----------

  private open(mode: Mode, form: any) {
    this.mode.set(mode);
    this.form = form;
    this.popupOpen.set(true);
  }

  openIssue = (e: any) => this.open('issue', {
    fabricPurchaseItemId: e.row.data.id, supplierId: null, quantity: null, rate: e.row.data.purchaseRate,
  });
  openSendBack = (e: any) => this.open('sendBack', {
    fabricPurchaseItemId: e.row.data.id, quantity: null, reason: '',
  });
  openReturn = (e: any) => this.open('return', {
    fabricIssueId: e.row.data.id, fabricPurchaseItemId: e.row.data.fabricPurchaseItemId,
    quantity: null, reason: '',
  });
  openEditIssue = (e: any) => this.open('edit', { ...e.row.data });

  savePopup() {
    const f = this.form;
    const mode = this.mode();
    if (!f.quantity) return this.notify.error('Quantity is required');
    if ((mode === 'issue' || mode === 'edit') && (!f.supplierId || !f.rate))
      return this.notify.error('Supplier and rate are required');

    const request = mode === 'issue' ? this.stock.issuefabric(f)
      : mode === 'edit' ? this.stock.editissue(f.id, f)
      : this.stock.returnfabric(f);
    return this.run(request);
  }

  approve = (e: any) => {
    const x = e.row.data;
    const amount = (x.quantity - x.returned) * x.rate;
    if (confirm(`Deduct ${amount} from the account of ${x.supplierName}?`)) this.run(this.stock.approveissue(x.id));
  };
  deleteIssue = (e: any) => {
    if (confirm('Delete this issue entry?')) this.run(this.stock.deleteissue(e.row.data.id));
  };
  deleteReturn = (e: any) => {
    if (confirm('Delete this return?')) this.run(this.stock.deletereturn(e.row.data.id));
  };
  deleteItem = (e: any) => {
    if (confirm(`Delete the "${e.row.data.colour}" row?`)) this.run(this.stock.deleteitem(e.row.data.id));
  };

  private async run(request: any) {
    try {
      const res: any = await firstValueFrom(request);
      this.notify.success(res?.message || 'Saved');
      this.popupOpen.set(false);
      await this.getallstock();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }
}