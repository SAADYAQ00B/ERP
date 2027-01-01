import { Component, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  DxButtonModule,
  DxDataGridModule,
  DxNumberBoxModule,
  DxPopupModule,
  DxSelectBoxModule,
  DxTextBoxModule,
} from 'devextreme-angular';
import { Stockservice } from '../stockservice';
import { Supplierservice } from '../supplierservice';
import { FabricSupplierservice } from '../fabric-supplier-service';
import { Umservice } from '../umservice';
import { NotifyService } from '../notifyservice';

type Tab = 'purchases' | 'stock' | 'issues' | 'returns';
type Mode = 'issue' | 'edit' | 'return' | 'sendBack';

@Component({
  selector: 'app-fabricstock',
  imports: [
    DecimalPipe,
    RouterLink,
    DxButtonModule,
    DxDataGridModule,
    DxNumberBoxModule,
    DxPopupModule,
    DxSelectBoxModule,
    DxTextBoxModule,
  ],
  templateUrl: './fabricstock.html',
  styleUrl: './fabricstock.css',
})
export class Fabricstock implements OnInit {
  constructor(
    private stock: Stockservice,
    private uom: Umservice,
    private supplier: Supplierservice,
    private fabricSupplier: FabricSupplierservice,
    private notify: NotifyService
  ) {}

  // ---------- Tabs ----------
  tab = signal<Tab>('purchases');
  tabs: { id: Tab; label: string }[] = [
    { id: 'purchases', label: 'Purchases' },
    { id: 'stock', label: 'Colour Stock' },
    { id: 'issues', label: 'Issued to Suppliers' },
    { id: 'returns', label: 'Returns' },
  ];

  // ---------- Data ----------
  purchases = signal<any[]>([]);
  issues = signal<any[]>([]);
  returns = signal<any[]>([]);
  suppliers = signal<any[]>([]);        // fabric suppliers (vendors)
  productSuppliers = signal<any[]>([]); // garment suppliers (who take fabric)
  uoms = signal<any[]>([]);

  // ---------- Filters ----------
  status = signal<string>('active');
  statusOptions = [
    { id: 'active', text: 'Active' },
    { id: 'deactive', text: 'Deactivated' },
    { id: 'all', text: 'All' },
  ];

  stockFilter = signal<string>('all');
  stockFilterOptions = [
    { id: 'all', text: 'All Colours' },
    { id: 'available', text: 'Available (> 50)' },
    { id: 'low', text: 'Low Stock (1–50)' },
    { id: 'out', text: 'Out of Stock (0)' },
  ];

  issueFilter = signal<string>('all');
  issueFilterOptions = [
    { id: 'all', text: 'All Issues' },
    { id: 'pending', text: 'Pending Approval' },
    { id: 'approved', text: 'Approved' },
  ];

  returnFilter = signal<string>('all');
  returnFilterOptions = [
    { id: 'all', text: 'All Returns' },
    { id: 'From Supplier', text: 'From Supplier' },
    { id: 'To Fabric Supplier', text: 'To Fabric Supplier' },
  ];

  // ---------- Flattened Live Stock & Filtered Views ----------
  allItems = computed(() =>
    this.purchases().flatMap((p: any) =>
      (p.items ?? []).map((i: any) => ({
        ...i,
        fabricPurchaseId: p.id,
        fabricName: p.fabricName,
        category: p.category,
        supplierName: p.supplierName,
        unit: p.unit,
        isActive: p.isActive,
        lotLabel: `${p.fabricName}  ·  ${p.supplierName}  ·  #${p.id}`,
        value: Math.max(i.remaining ?? 0, 0) * (i.purchaseRate ?? 0),
        stockStatus:
          (i.remaining ?? 0) <= 0 ? 'Out' : (i.remaining ?? 0) <= 50 ? 'Low' : 'Available',
      }))
    )
  );

  filteredStock = computed(() => {
    const f = this.stockFilter();
    const list = this.allItems();
    if (f === 'available') return list.filter(x => x.remaining > 50);
    if (f === 'low') return list.filter(x => x.remaining > 0 && x.remaining <= 50);
    if (f === 'out') return list.filter(x => x.remaining <= 0);
    return list;
  });

  filteredIssues = computed(() => {
    const f = this.issueFilter();
    const list = this.issues();
    if (f === 'pending') return list.filter(x => !x.isApproved);
    if (f === 'approved') return list.filter(x => x.isApproved);
    return list;
  });

  filteredReturns = computed(() => {
    const f = this.returnFilter();
    const list = this.returns();
    if (f === 'all') return list;
    return list.filter(x => x.direction === f);
  });

  // ---------- KPI Cards ----------
   cards = computed(() => {
    const items = this.allItems();
    const stockValue = items.reduce((s, x) => s + x.value, 0);
    const pendingIssues = this.issues().filter(x => !x.isApproved);
    const pendingAmt = pendingIssues.reduce((s, x) => s + (x.amount ?? 0), 0);
    const toVendor = this.returns().filter(x => x.fabricIssueId == null);
    const fromSup = this.returns().filter(x => x.fabricIssueId != null);
    const toVendorAmt = toVendor.reduce((s, x) => s + (x.amount ?? 0), 0);
    return [
      {
        label: 'PURCHASES',
        value: this.purchases().length,
        prefix: '',
        sub: `${items.length} colour rows`,
      },
      {
        label: 'STOCK VALUE',
        value: stockValue,
        prefix: 'Rs. ',
        sub: `${items.filter(x => x.remaining > 0).length} colours in stock`,
      },
      {
        label: 'PENDING APPROVALS',
        value: pendingAmt,
        prefix: 'Rs. ',
        sub: `${pendingIssues.length} waiting issues`,
      },
      {
        label: 'RETURNED TO VENDORS',
        value: toVendorAmt,
        prefix: 'Rs. ',
        sub: `${toVendor.length} to vendor · ${fromSup.length} from supplier`,
      },
    ];
  });

  // ---------- Tab Count Badges ----------
  tabCount(id: Tab): number {
    if (id === 'purchases') return this.purchases().length;
    if (id === 'stock') return this.allItems().length;
    if (id === 'issues') return this.issues().length;
    return this.returns().length;
  }

  // ---------- Popup Form State ----------
  private coloursGrid: any;
  colourItems: any[] = [];

  popupOpen = signal(false);
  mode = signal<Mode>('issue');
  form: any = {};
  titles: Record<Mode, string> = {
    issue: 'Issue Fabric to Supplier',
    edit: 'Edit Issue Entry',
    return: 'Return from Supplier',
    sendBack: 'Return to Fabric Supplier',
  };

  ngOnInit() {
    this.loadAll();
    this.loadLookups();
  }

  async loadLookups() {
    try {
      const [fs, ps, u] = await Promise.all([
        firstValueFrom(this.fabricSupplier.getfabricsupp('all')),
        firstValueFrom(this.supplier.getsupp('active')),
        firstValueFrom(this.uom.get()),
      ]);
      this.suppliers.set(fs as any[]);
      this.productSuppliers.set(ps as any[]);
      this.uoms.set(u as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load suppliers or units');
    }
  }

  async loadAll() {
    try {
      const [p, iss, ret] = await Promise.all([
        firstValueFrom(this.stock.getfabric(this.status())),
        firstValueFrom(this.stock.getissues()),
        firstValueFrom(this.stock.getreturns()),
      ]);
      this.purchases.set(p as any[]);
      this.issues.set(iss as any[]);
      this.returns.set(ret as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load fabric data');
    }
  }

  onStatusChange(e: any) {
    this.status.set(e.value);
    this.loadAll();
  }

  // ---------- Grid Helpers ----------
  remainingOf = (row: any) =>
    (row.items ?? []).reduce((sum: number, i: any) => sum + (i.remaining ?? 0), 0);
  isFinished = (row: any) => (row.items ?? []).every((i: any) => (i.remaining ?? 0) <= 0);
  isActiveRow = (e: any) => e.row.data.isActive;
  isInactiveRow = (e: any) => !e.row.data.isActive;
  canDeactivate = (e: any) => e.row.data.isActive && this.isFinished(e.row.data);
  hasStock = (e: any) => (e.row.data.remaining ?? 0) > 0;
  notApproved = (e: any) => !e.row.data.isApproved;
  canReturn = (e: any) => (e.row.data.quantity ?? 0) > (e.row.data.returned ?? 0);
  statusOf = (x: any) => (x.isApproved ? 'Approved' : 'Pending');

  // ---------- Purchase Add / Edit ----------
  onColoursInit(e: any) {
    this.coloursGrid = e.component;
  }
  onInitNewRow() {
    this.colourItems = [];
  }
  onEditingStart(e: any) {
    this.colourItems = (e.data.items || []).map((i: any) => ({ ...i }));
    setTimeout(() => e.component.cellValue(e.component.getRowIndexByKey(e.key), 'touched', true));
  }
    onEditorPreparing(e: any) {
    if (e.parentType === 'dataRow' && e.dataField === 'fabricSupplierId') {
      const current = e.row?.data?.fabricSupplierId;
      e.editorOptions.dataSource = this.suppliers().filter(s => s.isActive || s.id === current);
      const hasVendorReturn = (e.row?.data?.items ?? []).some(
        (i: any) => (i.returnedToFabricSupplier ?? 0) > 0
      );
      if (hasVendorReturn) {
        e.editorOptions.readOnly = true;
      }
    }
  }
  onRowInserting(e: any) {
    e.cancel = this.savePurchase(e.data);
  }
  onRowUpdating(e: any) {
    e.cancel = this.savePurchase({ ...e.oldData, ...e.newData }, e.key);
  }

  private async savePurchase(data: any, id?: number): Promise<boolean> {
    await this.coloursGrid?.saveEditData();
    const rows: any[] = this.coloursGrid?.option('dataSource') || [];

    if (!rows.length) {
      this.notify.error('At least one colour row is required');
      return true;
    }
        const colours = rows.map(r => r.colour?.trim().toLowerCase());
    if (new Set(colours).size !== colours.length) {
      this.notify.error('Same colour is added more than once');
      return true;
    }
    if (rows.some(r => !r.purchaseRate || r.purchaseRate <= 0)) {
      this.notify.error('Purchase rate must be greater than 0 for every colour row');
      return true;
    }

    const payload = {
      fabricSupplierId: data.fabricSupplierId,
      uomId: data.uomId,
      fabricName: data.fabricName,
      category: data.category,
      totalAmount: rows.reduce((sum, r) => sum + (r.quantity || 0) * (r.purchaseRate || 0), 0),
      type: data.type?.trim() || null,
      items: rows.map(r => ({
        id: r.id ?? null,
        colour: r.colour,
        quantity: r.quantity || 0,
        size: r.size?.trim() || null,
        purchaseRate: r.purchaseRate || 0,
      })),
    };

    try {
      const res: any = await firstValueFrom(
        id ? this.stock.putfabric(id, payload) : this.stock.postfabric(payload)
      );
      this.notify.success(res?.message || 'Saved');
      await this.loadAll();
      return false;
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
      return true;
    }
  }

  onDeactivate = async (e: any) => {
    e.event?.preventDefault();
    if (await this.notify.confirm(`Deactivate "${e.row.data.fabricName}"?`)) {
      this.run(this.stock.deactivatefabric(e.row.data.id));
    }
  };
  onActivate = (e: any) => {
    e.event?.preventDefault();
    this.run(this.stock.activatefabric(e.row.data.id));
  };

  // ---------- Issue / Return Actions ----------
  private open(mode: Mode, form: any) {
    this.mode.set(mode);
    this.form = form;
    this.popupOpen.set(true);
  }

  openIssue = (e: any) =>
    this.open('issue', {
      fabricPurchaseItemId: e.row.data.id,
      label: `${e.row.data.fabricName} — ${e.row.data.colour} (Avail: ${e.row.data.remaining} ${e.row.data.unit})`,
      supplierId: null,
      quantity: null,
      rate: e.row.data.purchaseRate,
    });

  openSendBack = (e: any) =>
    this.open('sendBack', {
      fabricPurchaseItemId: e.row.data.id,
      label: `${e.row.data.fabricName} — ${e.row.data.colour} (Avail: ${e.row.data.remaining} ${e.row.data.unit})`,
      quantity: null,
      reason: '',
    });

  openReturn = (e: any) =>
    this.open('return', {
      fabricIssueId: e.row.data.id,
      fabricPurchaseItemId: e.row.data.fabricPurchaseItemId,
      label: `${e.row.data.fabricName} — ${e.row.data.colour} (Left: ${e.row.data.quantity - e.row.data.returned})`,
      quantity: null,
      reason: '',
    });

  openEditIssue = (e: any) =>
    this.open('edit', {
      ...e.row.data,
      label: `${e.row.data.fabricName} — ${e.row.data.colour} (${e.row.data.supplierName})`,
    });

  savePopup() {
    const f = this.form;
    const mode = this.mode();
    if (!f.quantity || f.quantity <= 0) return this.notify.error('Quantity must be greater than 0');
    if ((mode === 'issue' || mode === 'edit') && (!f.supplierId || !f.rate || f.rate <= 0)) {
      return this.notify.error('Supplier and rate are required');
    }

    const request =
      mode === 'issue'
        ? this.stock.issuefabric(f)
        : mode === 'edit'
          ? this.stock.editissue(f.id, f)
          : this.stock.returnfabric(f);
    return this.run(request);
  }

  approve = async (e: any) => {
    const x = e.row.data;
    const amount = (x.quantity - x.returned) * x.rate;
    if (await this.notify.confirm(`Deduct Rs. ${amount.toLocaleString()} from ${x.supplierName}?`)) {
      this.run(this.stock.approveissue(x.id));
    }
  };

  deleteIssue = async (e: any) => {
    if (await this.notify.confirm('Delete this issue entry?')) {
      this.run(this.stock.deleteissue(e.row.data.id));
    }
  };

  deleteReturn = async (e: any) => {
    if (await this.notify.confirm('Delete this return entry?')) {
      this.run(this.stock.deletereturn(e.row.data.id));
    }
  };

  private async run(request: any) {
    try {
      const res: any = await firstValueFrom(request);
      this.notify.success(res?.message || 'Saved');
      this.popupOpen.set(false);
      await this.loadAll();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }
}