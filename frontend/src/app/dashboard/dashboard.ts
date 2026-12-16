import { Component, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DxChartModule, DxSelectBoxModule } from 'devextreme-angular';
import { Reportservice } from '../reportservice';
import { Payservice } from '../payservice';
import { Expenseservice } from '../expenseservice';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Component({
  selector: 'app-dashboard',
  imports: [DxChartModule, DxSelectBoxModule, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  constructor(private report: Reportservice, private pay: Payservice, private exp: Expenseservice) {}

  periodItems = [
    { id: 'today', text: 'Today' },
    { id: 'week', text: 'This week' },
    { id: 'month', text: 'This month' },
    { id: 'year', text: 'This year' }
  ];
  period = signal('month');

  sales = signal<any>({ summary: {}, topFabrics: [], bills: [] });   // chuni hui period ka sales report
  sixBills = signal<any[]>([]);                                      // pichle 6 mahine ke bills
  parties = signal<any>({ summary: {} });
  suppliers = signal<any>({ summary: {} });
  stock = signal<any>({ summary: {}, items: [] });
  payments = signal<any[]>([]);
  expenses = signal<any[]>([]);

  ngOnInit() {
    this.loadSales();
    this.loadRest();
  }

  onPeriod(v: string) {
    this.period.set(v);
    this.loadSales();
  }

  // Sab periods aaj tak ki hain, isliye toDate khali (null) bhejte hain
  private fromDateOf(key: string): string | null {
    const now = new Date();
    if (key === 'today') return ymd(now);
    if (key === 'week') {
      const d = new Date(now);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));   // Monday se
      return ymd(d);
    }
    if (key === 'year') return `${now.getFullYear()}-01-01`;
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  }

  async loadSales() {
    try {
      const res = await firstValueFrom(
        this.report.getsalesreports({ fromDate: this.fromDateOf(this.period()), toDate: null })
      );
      this.sales.set(res as any);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load sales');
    }
  }

  async loadRest() {
    try {
      const now = new Date();
      const sixFrom = ymd(new Date(now.getFullYear(), now.getMonth() - 5, 1));

      const [six, parties, suppliers, stock, pays, exps] = await Promise.all([
        firstValueFrom(this.report.getsalesreports({ fromDate: sixFrom, toDate: null })),
        firstValueFrom(this.report.getpartyreports({ partyId: null, fromDate: null, toDate: null })),
        firstValueFrom(this.report.getsupplierreports({ supplierId: null, fromDate: null, toDate: null })),
        firstValueFrom(this.report.getstockreports({ supplierId: null, fromDate: null, toDate: null })),
        firstValueFrom(this.pay.getpay()),
        firstValueFrom(this.exp.getexpense())
      ]);

      this.sixBills.set((six as any).bills ?? []);
      this.parties.set(parties as any);
      this.suppliers.set(suppliers as any);
      this.stock.set(stock as any);
      this.payments.set(pays as any[]);
      this.expenses.set(exps as any[]);
    } catch (error: any) {
      alert(error?.error?.message || 'Could not load dashboard');
    }
  }

  // ---------- Formatting ----------
  short(n: number): string {
    return n >= 100000 ? (n / 100000).toFixed(2) + 'L' : (n ?? 0).toLocaleString('en-IN');
  }

  money(n: number): string {
    return (n ?? 0).toLocaleString('en-IN');
  }

  axisLabel = (a: any): string => this.money(Number(a.value));

  // ---------- Summary cards ----------
  periodLabel = computed(() => (this.periodItems.find(i => i.id === this.period())?.text ?? '').toLowerCase());

  today = computed(() => {
    const t = ymd(new Date());
    const list = this.sixBills().filter(b => (b.date ?? '').slice(0, 10) === t);
    return { total: list.reduce((s, b) => s + (b.totalAmount || 0), 0), count: list.length };
  });

  cashPct = computed(() => {
    const s = this.sales().summary;
    const total = (s.cashReceived ?? 0) + (s.creditSales ?? 0);
    return total ? Math.round((s.cashReceived / total) * 100) : 0;
  });

  creditPct = computed(() => {
    const s = this.sales().summary;
    const total = (s.cashReceived ?? 0) + (s.creditSales ?? 0);
    return total ? 100 - this.cashPct() : 0;
  });

  cards = computed(() => {
    const s = this.sales().summary;
    const p = this.parties().summary;
    const su = this.suppliers().summary;
    const t = this.today();
    return [
      { label: "Today's sales", value: t.total, icon: 'trend', tone: 'green', sub: `${t.count} bills today` },
      { label: 'Cash received', value: s.cashReceived ?? 0, icon: 'wallet', tone: 'blue', sub: `${this.cashPct()}% of ${this.periodLabel()}` },
      { label: 'Party outstanding', value: p.remaining ?? 0, icon: 'users', tone: 'orange', sub: `${p.totalParties ?? 0} parties` },
      { label: 'Supplier outstanding', value: su.remaining ?? 0, icon: 'truck', tone: 'purple', sub: `${su.totalSuppliers ?? 0} suppliers` }
    ];
  });

  // ---------- Sales trend (din ke hisaab se cash aur credit) ----------
  trend = computed(() => {
    const map = new Map<string, { cash: number; credit: number }>();
    for (const b of this.sales().bills ?? []) {
      const day = (b.date ?? '').slice(0, 10);
      const row = map.get(day) ?? { cash: 0, credit: 0 };
      const total = b.totalAmount || 0;
      if (b.paymentType === 'Credit') {
        row.cash += b.paidAmount || 0;
        row.credit += total - (b.paidAmount || 0);
      } else {
        row.cash += total;
      }
      map.set(day, row);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, v]) => ({ day: `${+day.slice(8, 10)} ${MONTHS[+day.slice(5, 7) - 1]}`, cash: v.cash, credit: v.credit }));
  });

  // ---------- Sales aur expenses (pichle 6 mahine) ----------
  monthly = computed(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, month: MONTHS[d.getMonth()], sales: 0, expenses: 0 };
    });
    for (const b of this.sixBills()) {
      const m = months.find(x => x.key === (b.date ?? '').slice(0, 7));
      if (m) m.sales += b.totalAmount || 0;
    }
    for (const e of this.expenses()) {
      const m = months.find(x => x.key === (e.expenseDate ?? '').slice(0, 7));
      if (m) m.expenses += e.price || 0;
    }
    return months;
  });

  // ---------- Top selling fabrics ----------
  topFabrics = computed(() => {
    const list: any[] = (this.sales().topFabrics ?? []).slice(0, 5);
    const max = Math.max(...list.map(f => f.amount), 1);
    return list.map(f => ({ name: f.fabricName, amount: f.amount, pct: (f.amount / max) * 100 }));
  });

  // ---------- Low stock (50 ya usse kam, jaisa Stock report me hai) ----------
  lowStock = computed(() =>
    (this.stock().items ?? [])
      .filter((i: any) => i.current <= 50)
      .sort((a: any, b: any) => a.current - b.current)
      .slice(0, 5)
      .map((i: any) => ({ name: i.fabricName, colour: i.colour, left: i.current, unit: i.unit, out: i.current <= 0 }))
  );

  // ---------- Recent payments ----------
  recent = computed(() =>
    [...this.payments()]
      .sort((a, b) => (b.paymentDate ?? '').localeCompare(a.paymentDate ?? ''))
      .slice(0, 5)
      .map(p => ({ name: p.name, method: p.method, amount: p.amount, income: p.partyId != null }))
  );
}