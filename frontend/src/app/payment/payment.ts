import { Component, OnInit, signal, computed } from '@angular/core';
import { Payservice } from '../payservice';
import { firstValueFrom } from 'rxjs';
import { DecimalPipe, DatePipe  } from '@angular/common';
import { DxDataGridModule, DxSelectBoxModule } from 'devextreme-angular';
import { Supplierservice } from '../supplierservice';
import { FabricSupplierservice} from '../fabric-supplier-service'; 
import { Partyservice } from '../partyservice';
import { Posservice } from '../posservice';
import { environment } from '../environment';
import { NotifyService } from '../notifyservice';
import { PrintBrand } from '../print-brand/print-brand';



@Component({
  selector: 'app-payment',
 imports: [DxDataGridModule, DxSelectBoxModule, DecimalPipe, DatePipe, PrintBrand],
  templateUrl: './payment.html',
  styleUrl: './payment.css',
})
export class Payment implements OnInit{

   ngOnInit(){
    this.getallpay();
    this.getsuppliers();
     this.getparty();
     this.getcashsales();
     this.getfabricsuppliers();
  }

  constructor(private pay:Payservice,
     private supp:Supplierservice,
     private party: Partyservice,
    private pos: Posservice,
    private notify:NotifyService,
  private fabricsupp: FabricSupplierservice ){}

   gridData= signal<any>([]);
   parties = signal<any[]>([]);
     suppliers = signal<any[]>([]);
     fabricSuppliers = signal<any[]>([]);
   filterType = signal<string>('all');
    sales = signal<any[]>([]);
    rangeDays = signal<number>(30);


filterOptions = [
  { id: 'all', text: 'All' },
  { id: 'received', text: 'Received' },
  { id: 'paid', text: 'Paid' },
];

rangeOptions =[
  { days: 1, text: '1D' },
  {days: 10 , text: '10D'},
  {days: 30 , text: '30D'},
  {days: 365 , text: '1Y'}
];


   partyTotal = computed(() =>
  this.parties().reduce((sum, p) => sum + (p.openingBalance ?? 0), 0)
);

supplierTotal = computed(() =>
  this.suppliers().reduce((sum, s) => sum + (s.openingBalance ?? 0), 0)
);

fabricTotal = computed(() =>
  this.fabricSuppliers().reduce((sum, s) => sum + (s.openingBalance ?? 0), 0)
);

cashTotal = computed(()=>{

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - this.rangeDays());
  cutoff.setHours(0,0,0,0);

  return this.sales()
  .filter(s=> s.paymentType?.toLowerCase() === 'cash')
  .filter(s => new Date(s.date)>= cutoff)
  .reduce((sum, s)=> sum + (s.paidAmount ?? 0), 0);


});



filteredData = computed(() => {
  const type = this.filterType();
  const data: any[] = this.gridData();

  if (type === 'received') return data.filter(x => x.partyId != null);
  if (type === 'paid') return data.filter(x => x.supplierId != null || x.fabricSupplierId != null);
  return data;
});

slip = signal<any>(null);

printSlip(id: number) {
  const p = this.gridData().find((x: any) => x.id === id);
  if (!p) return;
  const received = p.partyId != null;

  this.slip.set({
    no: 'PMT-' + String(p.id).padStart(4, '0'),
    title: received ? 'PAYMENT RECEIPT' : 'PAYMENT VOUCHER',
    label: received ? 'Received from' : 'Paid to',
    name: p.name,
    date: p.paymentDate,
    amount: p.amount,
    method: p.method,
    reference: p.reference,
    note: p.note,
    balance: p.balanceAfter
  });

  setTimeout(() => window.print(), 150);
}

async askPrint(id: number) {
  if (await this.notify.confirm('Payment saved. Print the slip?')) this.printSlip(id);
}

 proofFile: File | null = null;

onProofPick(ev: any) {
  const f: File | undefined = ev.target.files?.[0];
  if (f && f.size > 5 * 1024 * 1024) {
   this.notify.error('The file must be smaller than 5 MB');
    ev.target.value = '';
    this.proofFile = null;
    return;
  }
  this.proofFile = f ?? null;
}
uploadsUrl = environment.apiUrl.replace('/api', '') + '/uploads/';

async getparty(){
    try{
    const res:any = await firstValueFrom(this.party.getparty());
    this.parties.set([...res]);
  } catch(error:any){
    this.notify.error(error?.error?.message || 'Could Not Load Parties');
  }
}

  async getsuppliers(){
    try{
    const res:any = await firstValueFrom(this.supp.getsupp());
    this.suppliers.set([...res]);
  } catch(error:any){
    this.notify.error(error?.error?.message || 'Could Not Load Suppliers');
  }
}
  
  async getallpay(){
    try {
      const res: any = await firstValueFrom(this.pay.getpay());
    this.gridData.set([...res]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  } 

  async reversepay(id: number) {
    const ok = await this.notify.confirm(
      'Do you want to reverse this payment? The balance will be refunded, and the entry will be deleted.'
    );
    if (!ok) return;

    try {
      const res: any = await firstValueFrom(this.pay.reversepayment(id));
      this.notify.success(res?.message || 'Payment Reversed Successfully');
      await this.getallpay();
      this.getparty();
      this.getsuppliers();
      this.getfabricsuppliers();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }


 onRowInserting(e: any) {
    e.cancel = (async () => {
      try {
        if (this.proofFile) {
          const up: any = await firstValueFrom(this.pay.uploadproof(this.proofFile));
          e.data.proofImage = up.fileName;
        }
        const res: any = await firstValueFrom(this.pay.postpay(e.data));
        this.notify.success(res?.message || 'Payment Added Successfully'); 
        await this.getallpay();
        this.getparty();     
        this.getsuppliers();
        this.getfabricsuppliers();
        this.proofFile = null;
        this.askPrint(res.id);
        return false; 
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed To Add Payment');
        return true;
      }
    })();
  }


onField(e: any) {
  if (e.dataField !== 'payType') return;
  const fields: any = { party: 'partyId', supplier: 'supplierId', fabric: 'fabricSupplierId' };
  for (const key in fields) {
    const selected = key === e.value;
    e.component.itemOption(fields[key], 'visible', selected);
    if (!selected) e.component.updateData(fields[key], null);
  }
}

async getfabricsuppliers() {
  try {
    const res: any = await firstValueFrom(this.fabricsupp.getfabricsupp());
    this.fabricSuppliers.set([...res]);
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Could Not Load Fabric Suppliers');
  }
}


async getcashsales(){
  try {
    const res: any= await firstValueFrom(this.pos.getsales());
  this.sales.set([...res]); 
  } catch (error: any) {
    this.notify.error(error?.error?.message || 'Could Not Load Bills');
  }
  
} 


}
