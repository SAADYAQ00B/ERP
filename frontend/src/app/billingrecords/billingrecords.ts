import { Component, OnInit ,signal} from '@angular/core';
import { Posservice } from '../posservice';
import { DxDataGridModule } from 'devextreme-angular';
import { firstValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
@Component({
  selector: 'app-billingrecords',
  imports: [DxDataGridModule, CommonModule],
  templateUrl: './billingrecords.html',
  styleUrl: './billingrecords.css',
})
export class Billingrecords implements OnInit{
constructor(private pos: Posservice, private router: Router) {}

  sales = signal<any[]>([]);
  printData = signal<any>(null);

  ngOnInit() {
    this.getallsales();
  }

async getallsales()
{
  try {
    const res : any = await firstValueFrom(this.pos.getsales());
    this.sales.set([...res])
  } catch (error:any) {
        alert(error?.error?.message || 'Could Not Load Bills');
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
    alert(error?.error?.message || 'Could Not Print Bill');
  }
}

onRowRemoving(e: any) {
  e.cancel = (async () => {
    try {
      const res: any = await firstValueFrom(this.pos.deletesale(e.key));
      alert(res?.message || 'Bill Deleted Successfully');
      await this.getallsales();
    } catch (error: any) {
      alert(error?.error?.message || 'Could Not Delete Bill');
    }
    return true;
  })();
}

onEditClick = (e: any) => {
  this.router.navigate(['/pos'], { queryParams: { edit: e.row.data.id } });
};

}
