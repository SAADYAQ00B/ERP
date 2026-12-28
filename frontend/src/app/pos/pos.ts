import { Component, OnInit, computed, signal } from '@angular/core';
import { Posservice } from '../posservice';
import { firstValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { DxListModule, DxButtonModule, DxSelectBoxModule, DxDataGridModule, DxNumberBoxModule, DxRadioGroupModule, DxTextBoxModule  } from 'devextreme-angular';
import { Supplierservice } from '../supplierservice';
import { DataSource } from 'devextreme/common/data';
import { Partyservice } from '../partyservice';
import { ActivatedRoute, Router } from '@angular/router';
import { NotifyService } from '../notifyservice';
import { PrintBrand } from '../print-brand/print-brand';

@Component({
  selector: 'app-pos',
  imports: [CommonModule, DxListModule, DxButtonModule,DxSelectBoxModule , DxDataGridModule,
  DxNumberBoxModule, DxRadioGroupModule, DxTextBoxModule , PrintBrand],
  templateUrl: './pos.html',
  styleUrl: './pos.css',
})
export class Pos implements OnInit {
  constructor(private pos: Posservice, private supp: Supplierservice ,private notify: NotifyService,  private party:Partyservice, private route: ActivatedRoute, private router: Router) {}

  products = signal<any>(null);
  suppliers = signal<any[]>([]);
  parties = signal<any[]>([]);
  items = signal<any[]>([]);

  editId = signal<number | null>(null);
editBillNo = '';

    paymentType = 'Cash';
  customerName = '';
  partyId: number | null = null;
  discount = 0;
receivedAmount = 0;
printData = signal<any>(null);

  ngOnInit() {
  this.getsuppliers();
  this.getproducts();
  this.getparty();

   const id = this.route.snapshot.queryParamMap.get('edit');
  if (id) this.loadBillForEdit(Number(id));
  }

  async getsuppliers(){
    try{
    const res:any = await firstValueFrom(this.supp.getsupp());
    this.suppliers.set([...res]);
  } catch(error:any){
    this.notify.error(error?.error?.message || 'Could Not Load Suppliers');
  }
}

async getparty(){
    try{
    const res:any = await firstValueFrom(this.party.getparty());
    this.parties.set([...res]);
  } catch(error:any){
   this.notify.error(error?.error?.message || 'Could Not Load Parties');
  }
}
  

  async getproducts(supplierId?: number){
    try {
      const res: any = await firstValueFrom(this.pos.getproduct(supplierId));
      this.products.set(new DataSource({store: res, group: 'fabricName'}));
    } catch (error:any) {
       this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  addToBill(c: any) {
    const list = this.items();
    const found = list.find(x => x.itemId === c.itemId)
    if(found){
      if (found.quantity < found.available) found.quantity +=1;
    } else {
      list.push({
        itemId: c.itemId , fabricName: c.fabricName ,   size: c.size,  unit: c.unit,
         quantity: 1 , saleRate: c.saleRate , available: c.available
      });
    }
    this.items.set([...list]);
  }

  updateField(r: any, field: 'quantity' | 'saleRate', value: number) {
    r[field] = value || 0;
    this.items.set([...this.items()]);
  }

  removeItem(r: any) {
  this.items.set(this.items().filter(x => x.itemId !== r.itemId));
}

    lineTotal = (r: any) => (r.quantity || 0) * (r.saleRate || 0);

  subTotal() {
    return this.items().reduce((s, r) => s + this.lineTotal(r), 0);
  }

  total() {
    return Math.max(this.subTotal() - (this.discount || 0), 0);
  }

  remaining() {
  return Math.max(this.total() - (this.receivedAmount || 0), 0);
}

async saveBill(print = false) {
  if (this.items().length === 0) {
     this.notify.error('Add at least one item');
    return;
  }
  if (this.paymentType === 'Credit' && !this.partyId) {
     this.notify.error('Select a party for credit bill');
    return;
  }

  const payload = {
    paymentType: this.paymentType,
    partyId: this.paymentType === 'Credit' ? this.partyId : null,
    customerName: this.paymentType === 'Cash' ? this.customerName : null,
    discount: this.discount || 0,
    paidAmount: this.paymentType === 'Credit' ? (this.receivedAmount || 0) : 0,
    items: this.items().map(r => ({
       productItemId: r.itemId, 
      quantity: r.quantity,
      saleRate: r.saleRate
    }))
  };

  try {
   const res: any = this.editId()
  ? await firstValueFrom(this.pos.putsale(this.editId()!, payload))
  : await firstValueFrom(this.pos.postsale(payload));
  
   if(print){
    const credit = this.paymentType === 'Credit';
    this.printData.set({
      billno: res.billNo,
      date: new Date(),
      customer: credit
      ? (this.parties().find(p => p.id === this.partyId)?.name || '')
      : (this.customerName.trim() || 'Walk-In Customer'),
      paymentType: this.paymentType,
      items: this.items().map(r =>({...r, total: this.lineTotal(r)})),
      subtotal: this.subTotal(),
      discount: this.discount || 0,
      total: this.total(),
      paid: credit ? (this.receivedAmount || 0) : this.total(),
      remaining: credit? this.remaining() : 0
    });
   } else{
      this.notify.success(`${res.message} (${res.billNo})`);
   }

    
    this.items.set([]);
    this.discount = 0;
    this.receivedAmount = 0;
    this.customerName = '';
    this.partyId = null;
    this.paymentType = 'Cash';
    this.getproducts(); 
    
    if (print) {
  setTimeout(() => { window.print(); this.finishEdit(); }, 150);
} else {
  this.finishEdit();
}
  } catch (error: any) {
     this.notify.error(error?.error?.message || 'Something Went Wrong');
  }
}

finishEdit() {
  if (this.editId()) {
    this.editId.set(null);
    this.router.navigate(['/billrecord']);
  }
}

cancelEdit() {
  this.items.set([]);
  this.discount = 0;
  this.receivedAmount = 0;
  this.customerName = '';
  this.partyId = null;
  this.paymentType = 'Cash';
  this.editId.set(null);
  this.router.navigate(['/billrecord']);
}


async loadBillForEdit(id: number) {
  try {
    const b: any = await firstValueFrom(this.pos.getsale(id));
    this.editId.set(b.id);
    this.editBillNo = b.billNo;
    this.paymentType = b.paymentType;
    this.partyId = b.partyId;
    this.customerName = b.paymentType === 'Cash' ? b.customerName : '';
    this.discount = b.discount;
    this.receivedAmount = b.paymentType === 'Credit' ? b.paidAmount : 0;
    this.items.set(b.items.map((r: any) => ({
      itemId: r.productItemId,
      fabricName: r.fabricName,
      size: r.size, 
      unit: r.unit,
      quantity: r.quantity,
      saleRate: r.saleRate,
      available: r.available
    })));
  } catch (error: any) {
     this.notify.error(error?.error?.message || 'Could Not Load Bill');
  }
}

}