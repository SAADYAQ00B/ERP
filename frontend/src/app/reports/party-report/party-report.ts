import { Component, OnInit, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DxButtonModule, DxDataGridModule, DxDateBoxModule, DxSelectBoxModule } from 'devextreme-angular';
import { Reportservice } from '../../reportservice';
import { Partyservice } from '../../partyservice';
import { Posservice } from '../../posservice';
import { Payservice } from '../../payservice';
import { exportGrid, rs, dateRange } from '../../export-helper';

@Component({
  selector: 'app-party-report',
  imports: [DxSelectBoxModule, DxDateBoxModule, DxButtonModule, DxDataGridModule, DecimalPipe],
  templateUrl: './party-report.html',
  styleUrl: './party-report.css',
})
export class PartyReport implements OnInit {
  constructor(private report: Reportservice, private party: Partyservice,
              private pos: Posservice, private pay: Payservice) {}

  data = signal<any>({ summary: {}, parties: [] });
  partyList = signal<any[]>([]);
  partyId = signal<number | null>(null);
  fromDate = signal<string | null>(null);
  toDate = signal<string | null>(null);

  bills = signal<any[]>([]);
  payments = signal<any[]>([]);
  applied = signal<{ partyId: number | null; from: string | null; to: string | null }>(
    { partyId: null, from: null, to: null });

  cards = computed(() => {
    const s = this.data().summary;
    return [
      { label: 'TOTAL PARTIES', value: s.totalParties, prefix: '' },
      { label: 'TOTAL BILLED', value: s.billed, prefix: 'Rs. ' },
      { label: 'RECEIVED', value: s.paid, prefix: 'Rs. ' },
      { label: 'REMAINING', value: s.remaining, prefix: 'Rs. ' }
    ];
  });

  top = computed(() =>
    [...this.data().parties].filter((p: any) => p.remaining > 0)
      .sort((a: any, b: any) => b.remaining - a.remaining).slice(0, 5)
  );

  party_ = computed(() => this.partyList().find(p => p.id === this.applied().partyId));

  ledger = computed(() => {
    const p = this.party_();
    if (!p) return null;
    const { from, to } = this.applied();

    const entries = [
      ...this.bills().filter(b => b.partyId === p.id).map(b => ({
        date: b.date, type: 'Bill', ref: b.billNo, method: '', debit: b.totalAmount, credit: b.paidAmount })),
      ...this.payments().filter(x => x.partyId === p.id).map(x => ({
        date: x.paymentDate, type: 'Payment', ref: x.reference ?? '', method: x.method, debit: 0, credit: x.amount }))
    ].sort((a, b) => a.date.localeCompare(b.date));

    const day = (d: string) => d.slice(0, 10);
    const net = (list: any[]) => list.reduce((sum, e) => sum + e.debit - e.credit, 0);
    const before = from ? entries.filter(e => day(e.date) < from) : [];
    const shown = entries.filter(e => (!from || day(e.date) >= from) && (!to || day(e.date) <= to));

    let balance = p.openingBalance - net(entries) + net(before);
const opening = balance;
const rows = shown.map(e => ({ ...e, balance: (balance += e.debit - e.credit) }));
return { opening, rows };
  });

  ngOnInit() {
    this.load();
    this.loadParties();
    this.loadLedgerData();
  }

  async load() {
    try {
      const res = await firstValueFrom(
        this.report.getpartyreports({
          partyId: this.partyId(), fromDate: this.fromDate(), toDate: this.toDate()
        })
      );
      this.data.set(res);
      this.applied.set({ partyId: this.partyId(), from: this.fromDate(), to: this.toDate() });
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load parties report');
    }
  }

  async loadParties() {
    try {
      const res: any = await firstValueFrom(this.party.getparty());
      this.partyList.set([...res]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load parties');
    }
  }

  async loadLedgerData() {
    try {
      this.bills.set(await firstValueFrom(this.pos.getsales()) as any[]);
      this.payments.set(await firstValueFrom(this.pay.getpay()) as any[]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load bills and payments');
    }
  }

  onExporting(e: any) {
    const s = this.data().summary;
    const range = dateRange(this.fromDate(), this.toDate());
    exportGrid(e, `Parties_${range}`, [
      `Parties Report (${range})`,
      `Total Billed: ${rs(s.billed)}`,
      `Received: ${rs(s.paid)}`,
      `Remaining: ${rs(s.remaining)}`
    ]);
  }

  onLedgerExporting(e: any) {
    const p = this.party_();
    const { from, to } = this.applied();
    const range = dateRange(from, to);
    exportGrid(e, `${p.name}_Statement_${range}`, [
      `Party Account Statement (${range})`,
      `Party: ${p.name}`,
      `Phone: ${p.phone}`,
      `Address: ${p.address}`,
      `Opening Balance: ${rs(this.ledger()!.opening)}`,
      `Current Balance: ${rs(p.openingBalance)}`
    ]);
  }
}