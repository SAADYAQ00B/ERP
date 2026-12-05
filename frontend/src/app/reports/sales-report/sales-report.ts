import { Component, OnInit, signal } from '@angular/core';
import { Reportservice } from '../../reportservice';
import { firstValueFrom } from 'rxjs';
import { computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DxDateBoxModule, DxButtonModule } from 'devextreme-angular';
import { DxChartModule, DxPieChartModule } from 'devextreme-angular';
import { DxDataGridModule } from 'devextreme-angular';
import { exportGrid } from '../../export-helper';

@Component({
  selector: 'app-sales-report',
imports: [DxDateBoxModule, DxButtonModule, DecimalPipe, DxChartModule, DxPieChartModule, DxDataGridModule],
 
templateUrl: './sales-report.html',
  styleUrl: './sales-report.css',
})
export class SalesReport implements OnInit{

  constructor(private sales :Reportservice){}

   data = signal<any>({ summary: {}, topFabrics: [], bills: [] });
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  cards = computed(() => {
  const s = this.data().summary;
  return [
    { label: 'GROSS SALES', value: s.grossSales, prefix: 'Rs. ' },
    { label: 'CASH RECEIVED', value: s.cashReceived, prefix: 'Rs. ' },
    { label: 'CREDIT SALES', value: s.creditSales, prefix: 'Rs. ' },
    { label: 'TOTAL BILLS', value: s.totalBills, prefix: '' }
  ];
});

  ngOnInit() {
    this.loadsales();
  }

  split = computed(() => {
  const s = this.data().summary;
  return [
    { name: 'Cash received', value: s.cashReceived },
    { name: 'Credit baqi', value: s.creditSales }
  ];
});

onExporting(e: any) {
  const s = this.data().summary;
  const range = `${this.fromDate() ?? 'start'} to ${this.toDate() ?? 'latest'}`;
  const rs = (n: number) => 'Rs. ' + n.toLocaleString();
  exportGrid(e, `Sales_${range}`.replace(/ /g, '_'), [
    `Sales Report (${range})`,
    `Gross Sales: ${rs(s.grossSales)}`,
    `Cash Received: ${rs(s.cashReceived)}`,
    `Credit Sales: ${rs(s.creditSales)}`,
    `Total Bills: ${s.totalBills}`
  ]);
}

  async loadsales(){
    try {
        const res = await firstValueFrom(
        this.sales.getsalesreports({ fromDate: this.fromDate(), toDate: this.toDate() })
      );
         console.log(res);
      this.data.set(res);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load sales report');
    }
  }

  
}
