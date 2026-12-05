import { Component, OnInit, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DxButtonModule, DxDataGridModule, DxDateBoxModule, DxSelectBoxModule } from 'devextreme-angular';
import { Reportservice } from '../../reportservice';
import { Supplierservice } from '../../supplierservice';
import { exportGrid } from '../../export-helper';
import { DxChartModule, DxPieChartModule } from 'devextreme-angular';

@Component({
  selector: 'app-stock-report',
 imports: [DxSelectBoxModule, DxDateBoxModule, DxButtonModule, DxDataGridModule, DecimalPipe, DxChartModule, DxPieChartModule],
  templateUrl: './stock-report.html',
  styleUrl: './stock-report.css',
})
export class StockReport implements OnInit {
  constructor(private report: Reportservice, private supplier: Supplierservice) {}

    ngOnInit() {
    this.load();
    this.loadSuppliers();
  }

  data = signal<any>({ summary: {}, items: [] });
  suppliers = signal<any[]>([]);
  supplierId = signal<number | null>(null);
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  cards = computed(() => {
    const s = this.data().summary;
    return [
      { label: 'TOTAL ITEMS', value: s.totalItems },
      { label: 'OUT OF STOCK', value: s.outOfStock },
      { label: 'LOW STOCK (50 or less)', value: s.lowStock }
    ];
  });

  byFabric = computed(() => {
  const total: Record<string, number> = {};
  for (const i of this.data().items) total[i.fabricName] = (total[i.fabricName] ?? 0) + i.current;
  return Object.entries(total)
    .map(([fabric, qty]) => ({ fabric, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
});

status = computed(() => {
  const { totalItems = 0, outOfStock = 0, lowStock = 0 } = this.data().summary;
  return [
    { name: 'Available', value: totalItems - outOfStock - lowStock },
    { name: 'Low stock', value: lowStock },
    { name: 'Out of stock', value: outOfStock }
  ];
});

  async load() {
    try {
      const res = await firstValueFrom(
        this.report.getstockreports({
          supplierId: this.supplierId(),
          fromDate: this.fromDate(),
          toDate: this.toDate()
        })
      );
      this.data.set(res);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load stock report');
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

  onRowPrepared(e: any) {
    if (e.rowType === 'data' && e.data.current <= 0) e.rowElement.classList.add('out-row');
  }

  onExporting(e: any) {
    const s = this.data().summary;
    exportGrid(e, 'Stock_Report', [
      'Stock Report',
      `Total Items: ${s.totalItems}`,
      `Out of Stock: ${s.outOfStock}`,
      `Low Stock: ${s.lowStock}`
    ]);
  }
}