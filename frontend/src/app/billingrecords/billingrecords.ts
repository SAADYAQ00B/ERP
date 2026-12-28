import { Component, OnInit, signal, computed } from '@angular/core';
import { Reportservice } from '../reportservice';
import { Posservice } from '../posservice';
import { DxDataGridModule } from 'devextreme-angular';
import { firstValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { NotifyService } from '../notifyservice';
import { PrintBrand } from '../print-brand/print-brand';
@Component({
  selector: 'app-billingrecords',
  imports: [DxDataGridModule, CommonModule, PrintBrand],
  templateUrl: './billingrecords.html',
  styleUrl: './billingrecords.css',
})
export class Billingrecords implements OnInit{
constructor(private pos: Posservice, private router: Router, private notify: NotifyService,
            private report: Reportservice) {}

  sales = signal<any[]>([]);
  printData = signal<any>(null);


  summary = signal<any>({});

cards = computed(() => {
  const s = this.summary();
  const note = (n: number) => s.grossSales ? `${Math.round(n / s.grossSales * 100)}% of total sales` : '';
  return [
    { label: 'GROSS SALES', value: s.grossSales, prefix: 'Rs. ', note: '' },
    { label: 'CASH RECEIVED', value: s.cashReceived, prefix: 'Rs. ', note: note(s.cashReceived) },
    { label: 'CREDIT SALES', value: s.creditSales, prefix: 'Rs. ', note: note(s.creditSales) },
    { label: 'TOTAL BILLS', value: s.totalBills, prefix: '', note: '' }
  ];
});


  ngOnInit() {
    this.getallsales();
  }

async getallsales() {
  try {
    const res: any = await firstValueFrom(this.report.getsalesreports());
    this.sales.set([...res.bills]);
    this.summary.set(res.summary);
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Could Not Load Bills');
  }
}

onPrintClick = (e: any) => {
  this.printBill(e.row.data.id);
};

async printBill(id: number) {
  try {
    const b: any = await firstValueFrom(this.pos.getsale(id));

    this.printData.set({
      billNo: b.billNo,
      date: b.date,
      customerName: b.customerName,
      paymentType: b.paymentType,
      items: b.items.map((r: any) => ({ ...r, total: r.lineTotal })),
      subTotal: b.subTotal,
      discount: b.discount,
      total: b.totalAmount,
      paid: b.paidAmount,
      remaining: b.totalAmount - b.paidAmount
    });

    setTimeout(() => window.print(), 150);
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Could Not Print Bill');
  }
}

onRowRemoving(e: any) {
  e.cancel = (async () => {
    try {
      const res: any = await firstValueFrom(this.pos.deletesale(e.key));
      this.notify.success(res?.message || 'Bill Deleted Successfully');
      await this.getallsales();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Could Not Delete Bill');
    }
    return true;
  })();
}

onEditClick = (e: any) => {
  this.router.navigate(['/pos'], { queryParams: { edit: e.row.data.id } });
};

}
