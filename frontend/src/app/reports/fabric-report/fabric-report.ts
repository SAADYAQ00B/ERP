import { Component, computed, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import {
  DxButtonModule,
  DxDataGridModule,
  DxDateBoxModule,
  DxSelectBoxModule,
} from 'devextreme-angular';
import { Reportservice } from '../../reportservice';
import { FabricSupplierservice } from '../../fabric-supplier-service';
import { Stockservice } from '../../stockservice';
import { Payservice } from '../../payservice';
import { NotifyService } from '../../notifyservice';
import { exportGrid, rs, dateRange } from '../../export-helper';

type ReportTab = 'overview' | 'issues' | 'stock' | 'suppliers';

@Component({
  selector: 'app-fabric-report',
  imports: [DxSelectBoxModule, DxDateBoxModule, DxButtonModule, DxDataGridModule, DecimalPipe],
  templateUrl: './fabric-report.html',
  styleUrl: './fabric-report.css',
})
export class FabricReport implements OnInit {
  constructor(
    private report: Reportservice,
    private supp: FabricSupplierservice,
    private stock: Stockservice,
    private pay: Payservice,
    private notify: NotifyService
  ) {}

  tab = signal<ReportTab>('overview');
  tabs: { id: ReportTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'issues', label: 'Issued to Suppliers' },
    { id: 'stock', label: 'Fabric Stock' },
    { id: 'suppliers', label: 'Supplier Accounts' },
  ];

  data = signal<any>({ summary: {}, stock: [], issues: [], fabricSuppliers: [] });
  suppliers = signal<any[]>([]);
  supplierId = signal<number | null>(null);
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  // Ledger data (Supplier Report jaisa)
  purchases = signal<any[]>([]);
  returns = signal<any[]>([]);
  payments = signal<any[]>([]);
  applied = signal<{ supplierId: number | null; from: string | null; to: string | null }>({
    supplierId: null,
    from: null,
    to: null,
  });

  selectedSupplier = computed(() =>
    this.suppliers().find(s => s.id === this.applied().supplierId)
  );

  // Date-wise statement jab 1 Fabric Supplier select ho
  ledger = computed(() => {
    const s = this.selectedSupplier();
    if (!s) return null;
    const { from, to } = this.applied();

    const myPurchases = this.purchases().filter(p => p.fabricSupplierId === s.id);
    const myItemIds = new Set(myPurchases.flatMap(p => (p.items ?? []).map((i: any) => i.id)));

    const entries = [
      ...myPurchases.map(p => ({
        date: p.purcahseDate ?? '',
        type: 'Purchase',
        ref: `${p.fabricName} (${p.totalQuantity} ${p.unit})`,
        method: '',
        debit: p.totalAmount ?? 0,
        credit: 0,
      })),
      ...this.returns()
        .filter(r => r.fabricIssueId == null && myItemIds.has(r.fabricPurchaseItemId))
        .map(r => ({
          date: r.date ?? '',
          type: 'Return',
          ref: `${r.fabricName} - ${r.colour} (${r.quantity})`,
          method: r.reason ?? '',
          debit: 0,
          credit: r.amount ?? 0,
        })),
      ...this.payments()
        .filter(x => x.fabricSupplierId === s.id)
        .map(x => ({
          date: x.paymentDate ?? '',
          type: 'Payment',
          ref: x.reference ?? '',
          method: x.method ?? '',
          debit: 0,
          credit: x.amount ?? 0,
        })),
    ].sort((a, b) => a.date.localeCompare(b.date));

    const day = (d: string) => d.slice(0, 10);
    const net = (list: any[]) => list.reduce((sum, e) => sum + e.debit - e.credit, 0);
    const before = from ? entries.filter(e => day(e.date) < from) : [];
    const shown = entries.filter(e => (!from || day(e.date) >= from) && (!to || day(e.date) <= to));

    let balance = (s.openingBalance ?? 0) - net(entries) + net(before);
    const opening = balance;
    const rows = shown.map(e => ({ ...e, balance: (balance += e.debit - e.credit) }));
    return { opening, rows };
  });

  cards = computed(() => {
    const s = this.data().summary;
    return [
      { label: 'Stock Value', value: s.stockValue ?? 0 },
      { label: 'Issued (Approved)', value: s.approved ?? 0 },
      { label: 'Fabric Supplier Balance', value: s.udhaar ?? 0 },
      { label: 'Pending Approval', value: s.pending ?? 0 },
    ];
  });

  topSuppliers = computed(() => this.topFive(this.data().issues, 'supplierName', 'amount'));
  topFabrics = computed(() => this.topFive(this.data().stock, 'fabricName', 'value'));

  approval = computed(() => {
    const { approved = 0, pending = 0 } = this.data().summary;
    const total = approved + pending;
    return { total, percent: total ? (approved / total) * 100 : 0 };
  });

  usage = computed(() => {
    const sum = (key: string) => this.data().stock.reduce((t: number, x: any) => t + (x[key] ?? 0), 0);
    const purchased = sum('purchased');
    const issued = purchased ? (sum('given') / purchased) * 100 : 0;
    const sentBack = purchased ? (sum('sentBack') / purchased) * 100 : 0;
    const remaining = purchased ? Math.max(100 - issued - sentBack, 0) : 0;
    return { purchased, issued, sentBack, remaining };
  });

  tabCount(id: ReportTab): number | null {
    if (id === 'issues') return this.data().issues.length;
    if (id === 'stock') return this.data().stock.length;
    if (id === 'suppliers') return this.ledger()?.rows.length ?? this.data().fabricSuppliers.length;
    return null;
  }

  private topFive(list: any[], nameKey: string, valueKey: string) {
    const totals: Record<string, number> = {};
    for (const x of list) totals[x[nameKey]] = (totals[x[nameKey]] ?? 0) + (x[valueKey] ?? 0);
    return Object.entries(totals)
      .map(([name, value]) => ({ name, value }))
      .filter(x => x.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }

  ngOnInit() {
    this.loadSuppliers();
    this.load();
    this.loadLedgerData();
  }

  async load() {
    try {
      const res = await firstValueFrom(
        this.report.getfabricreport({
          supplierId: this.supplierId(),
          fromDate: this.fromDate(),
          toDate: this.toDate(),
        })
      );
      this.data.set(res);
      this.applied.set({
        supplierId: this.supplierId(),
        from: this.fromDate(),
        to: this.toDate(),
      });
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load fabric report');
    }
  }

  async loadSuppliers() {
    try {
      this.suppliers.set((await firstValueFrom(this.supp.getfabricsupp('all'))) as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load suppliers');
    }
  }

  async loadLedgerData() {
    try {
      const [p, r, pay] = await Promise.all([
        firstValueFrom(this.stock.getfabric('all')),
        firstValueFrom(this.stock.getreturns()),
        firstValueFrom(this.pay.getpay()),
      ]);
      this.purchases.set(p as any[]);
      this.returns.set(r as any[]);
      this.payments.set(pay as any[]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could not load ledger data');
    }
  }

  clearFilters() {
    this.supplierId.set(null);
    this.fromDate.set(null);
    this.toDate.set(null);
    this.load();
  }

  onExporting(e: any, title: string) {
    const s = this.data().summary;
    const range = dateRange(this.fromDate(), this.toDate());
    exportGrid(e, `${title}_${range}`, [
      `${title} (${range})`,
      `Stock Value: ${rs(s.stockValue)}`,
      `Issued (Approved): ${rs(s.approved)}`,
      `Fabric Supplier Balance: ${rs(s.udhaar)}`,
    ]);
  }

  onLedgerExporting(e: any) {
    const s = this.selectedSupplier();
    if (!s) return;
    const { from, to } = this.applied();
    const range = dateRange(from, to);
    exportGrid(e, `${s.name}_Statement_${range}`, [
      `Fabric Supplier Statement (${range})`,
      `Fabric Supplier: ${s.name}`,
      `Phone: ${s.phone}`,
      `Address: ${s.address ?? ''}`,
      `Opening Balance: ${rs(this.ledger()?.opening ?? 0)}`,
      `Current Balance: ${rs(s.openingBalance)}`,
    ]);
  }
}