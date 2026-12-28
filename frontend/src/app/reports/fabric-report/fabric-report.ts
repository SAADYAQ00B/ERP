import { Component, computed, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DxButtonModule, DxDataGridModule, DxDateBoxModule, DxSelectBoxModule } from 'devextreme-angular';
import { Reportservice } from '../../reportservice';
import { FabricSupplierservice } from '../../fabric-supplier-service';
import { exportGrid, rs, dateRange } from '../../export-helper';
import { fabricsupplier } from '../../fabricsupplier/fabricsupplier';

@Component({
  selector: 'app-fabric-report',
  imports: [DxSelectBoxModule, DxDateBoxModule, DxButtonModule, DxDataGridModule, DecimalPipe],
  templateUrl: './fabric-report.html',
})
export class FabricReport implements OnInit {
  constructor(private report: Reportservice, private supp:FabricSupplierservice) {}

  data = signal<any>({ summary: {}, stock: [], issues: [], fabricSuppliers: [] });
  suppliers = signal<any[]>([]);
  supplierId = signal<number | null>(null);
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  cards = computed(() => {
    const s = this.data().summary;
    return [
      { label: 'Stock Value', value: s.stockValue ?? 0 },
      { label: 'Issued (Approved)', value: s.approved ?? 0 },
      { label: 'Fabric Supplier Balance', value: s.udhaar ?? 0 },
      { label: 'Pending Approval', value: s.pending ?? 0 },
    ];
  });

  // top 5 suppliers by issued amount
  topSuppliers = computed(() => this.topFive(this.data().issues, 'supplierName', 'amount'));

  // top 5 fabrics by value still in stock
  topFabrics = computed(() => this.topFive(this.data().stock, 'fabricName', 'value'));

  approval = computed(() => {
    const { approved = 0, pending = 0 } = this.data().summary;
    const total = approved + pending;
    return { total, percent: total ? approved / total * 100 : 0 };
  });

  // how much fabric was purchased, issued and is still in stock
  usage = computed(() => {
    const sum = (key: string) => this.data().stock.reduce((t: number, x: any) => t + x[key], 0);
    const purchased = sum('purchased');
    const issued = purchased ? sum('given') / purchased * 100 : 0;
    const sentBack = purchased ? sum('sentBack') / purchased * 100 : 0;
    return { purchased, issued, sentBack, remaining: purchased ? 100 - issued - sentBack : 0 };
  });

  private topFive(list: any[], nameKey: string, valueKey: string) {
    const totals: Record<string, number> = {};
    for (const x of list) totals[x[nameKey]] = (totals[x[nameKey]] ?? 0) + x[valueKey];
    return Object.entries(totals)
      .map(([name, value]) => ({ name, value }))
      .filter(x => x.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }

  ngOnInit() {
    this.load();
    this.loadSuppliers();
  }

  async load() {
    try {
      this.data.set(await firstValueFrom(this.report.getfabricreport({
        supplierId: this.supplierId(), fromDate: this.fromDate(), toDate: this.toDate(),
      })));
    } catch (error: any) {
      alert(error?.error?.message || `Could not load fabric report (${error?.status})`);
    }
  }

  async loadSuppliers() {
    try {
      this.suppliers.set(await firstValueFrom(this.supp.getfabricsupp('all')) as any[]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load suppliers');
    }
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
}