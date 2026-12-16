import { Routes } from '@angular/router';
import { Uoms } from './screen/uoms/uoms';
import { Supp } from './screen/supp/supp';
import { Part } from './screen/part/part';
import { Fabricstock } from './fabricstock/fabricstock';
import { Pos } from './pos/pos';
import { Billingrecords } from './billingrecords/billingrecords';
import { Payment } from './payment/payment';
import { SupplierReport } from './reports/supplier-report/supplier-report';
import { PartyReport } from './reports/party-report/party-report';
import { SalesReport } from './reports/sales-report/sales-report';
import { StockReport } from './reports/stock-report/stock-report';
import { Expense } from './expense/expense';
import { Dashboard } from './dashboard/dashboard';

export const routes: Routes = [

     {path: '', component:Dashboard},
    {path:'um', component:Uoms},
    {path: 'supplier', component:Supp},
    {path: 'parties', component:Part},
    {path: 'fabric', component:Fabricstock},
    {path: 'pos', component:Pos},
    {path: 'billrecord', component: Billingrecords},
    {path: 'payment', component:Payment},
    {path: 'reports/suppliers', component: SupplierReport},
    {path: 'reports/parties', component: PartyReport},
    {path: 'reports/sales', component: SalesReport},
    {path: 'reports/stock', component: StockReport},
    {path: 'expense', component: Expense},
    {path: 'dashboard', component:Dashboard}
];
