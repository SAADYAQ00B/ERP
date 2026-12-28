import { Component, computed, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DxButtonModule, DxDataGridModule, DxDateBoxModule, DxSelectBoxModule } from 'devextreme-angular';
import { Reportservice } from '../../reportservice';
import { Payservice } from '../../payservice';
import { Stockservice } from '../../stockservice';
import { Productstockservice } from '../../productstockservice';
import { Supplierservice } from '../../supplierservice';
import { exportGrid, rs, dateRange } from '../../export-helper';

@Component({
  selector: 'app-supplier-report',
  imports: [DxSelectBoxModule, DxDateBoxModule, DxButtonModule, DxDataGridModule, DecimalPipe],
  templateUrl: './supplier-report.html',
  styleUrl: './supplier-report.css',
})
export class SupplierReport implements OnInit {
  constructor(private report: Reportservice, private pay: Payservice,
              private stock: Stockservice, private product: Productstockservice,
              private supp: Supplierservice) {}

  data = signal<any>({ summary: {}, suppliers: [] });
  supplierList = signal<any[]>([]);
  supplierId = signal<number | null>(null);
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  purchases = signal<any[]>([]);
  payments = signal<any[]>([]);
  issues = signal<any[]>([]);
  applied = signal<{ supplierId: number | null; from: string | null; to: string | null }>(
    { supplierId: null, from: null, to: null });

  cards = computed(() => {
    const s = this.data().summary;
    return [
      { label: 'Total Vendors', value: s.totalSuppliers, prefix: '' },
      { label: 'Total Purchased', value: s.purchased, prefix: 'Rs. ' },
      { label: 'Total Paid', value: s.paid, prefix: 'Rs. ' },
      { label: 'Remaining', value: s.remaining, prefix: 'Rs. ' }
    ];
  });

  top = computed(() =>
    [...this.data().suppliers].filter((s: any) => s.remaining > 0)
      .sort((a: any, b: any) => b.remaining - a.remaining).slice(0, 5)
  );

  supplier_ = computed(() => this.supplierList().find(s => s.id === this.applied().supplierId));

  ledger = computed(() => {
    const s = this.supplier_();
    if (!s) return null;
    const { from, to } = this.applied();

    const entries = [
      ...this.purchases().filter(p => p.supplierId === s.id).map(p => ({
        date: p.purcahseDate, type: 'Product', ref: `${p.fabricName} (${p.totalQuantity} ${p.unit})`,
        method: '', debit: p.totalAmount, credit: 0 })),
      ...this.issues().filter(i => i.supplierId === s.id && i.isApproved).map(i => ({
        date: i.date, type: 'Fabric', ref: `${i.fabricName} - ${i.colour} (${i.quantity - i.returned})`,
        method: '', debit: 0, credit: i.amount })),
      ...this.payments().filter(x => x.supplierId === s.id).map(x => ({
        date: x.paymentDate, type: 'Payment', ref: x.reference ?? '',
        method: x.method, debit: 0, credit: x.amount }))
    ].sort((a, b) => a.date.localeCompare(b.date));

    const day = (d: string) => d.slice(0, 10);
    const net = (list: any[]) => list.reduce((sum, e) => sum + e.debit - e.credit, 0);
    const before = from ? entries.filter(e => day(e.date) < from) : [];
    const shown = entries.filter(e => (!from || day(e.date) >= from) && (!to || day(e.date) <= to));

    let balance = s.openingBalance - net(entries) + net(before);
    const opening = balance;
    const rows = shown.map(e => ({ ...e, balance: (balance += e.debit - e.credit) }));
    return { opening, rows };
  });

  ngOnInit() {
    this.load();
    this.loadsupplier();
    this.loadLedgerData();
  }

  async load() {
    try {
      const res = await firstValueFrom(
        this.report.getsupplierreports({
          supplierId: this.supplierId(), fromDate: this.fromDate(), toDate: this.toDate()
        })
      );
      this.data.set(res);
      this.applied.set({ supplierId: this.supplierId(), from: this.fromDate(), to: this.toDate() });
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load supplier report');
    }
  }

  async loadsupplier() {
    try {
      const res: any = await firstValueFrom(this.supp.getsupp());
      this.supplierList.set([...res]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load suppliers');
    }
  }

  async loadLedgerData() {
    try {
      this.purchases.set(await firstValueFrom(this.product.get('all')) as any[]);
      this.issues.set(await firstValueFrom(this.stock.getissues()) as any[]);
      this.payments.set(await firstValueFrom(this.pay.getpay()) as any[]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load purchases and payments');
    }
  }

  onExporting(e: any) {
    const s = this.data().summary;
    const range = dateRange(this.fromDate(), this.toDate());
    exportGrid(e, `Suppliers_${range}`, [
      `Suppliers Report (${range})`,
      `Total Purchased: ${rs(s.purchased)}`,
      `Total Paid: ${rs(s.paid)}`,
      `Remaining: ${rs(s.remaining)}`
    ]);
  }

  onLedgerExporting(e: any) {
    const s = this.supplier_();
    const { from, to } = this.applied();
    const range = dateRange(from, to);
    exportGrid(e, `${s.name}_Statement_${range}`, [
      `Supplier Account Statement (${range})`,
      `Supplier: ${s.name}`,
      `Phone: ${s.phone}`,
      `Address: ${s.address}`,
      `Current Balance: ${rs(s.openingBalance)}`
    ]);
  }
}