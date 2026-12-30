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
    if (id === 'suppliers') return this.data().fabricSuppliers.length;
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
  }

  async load() {
    try {
      this.data.set(
        await firstValueFrom(
          this.report.getfabricreport({
            supplierId: this.supplierId(),
            fromDate: this.fromDate(),
            toDate: this.toDate(),
          })
        )
      );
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
}