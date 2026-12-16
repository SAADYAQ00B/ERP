import { Component, OnInit, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DxDataGridModule, DxSelectBoxModule } from 'devextreme-angular';
import { Partyservice } from '../../partyservice';
import { firstValueFrom } from 'rxjs';
import { NotifyService } from '../../notifyservice';

@Component({
  selector: 'app-part',
  imports: [DxDataGridModule, DxSelectBoxModule, DecimalPipe],
  templateUrl: './part.html',
  styleUrl: './part.css',
})
export class Part implements OnInit {
  constructor(private party: Partyservice, private notify: NotifyService) {}

  all = signal<any[]>([]);
  status = signal<string>('active');
  statusOptions = [
    { id: 'active', text: 'Active' },
    { id: 'deactive', text: 'Deactivated' },
    { id: 'all', text: 'All' },
  ];

  gridData = computed(() => {
    const s = this.status();
    return this.all().filter(x => s === 'all' || (s === 'active' ? x.isActive : !x.isActive));
  });

  cards = computed(() => {
    const list = this.all();
    const active = list.filter(x => x.isActive);
    return [
      { label: 'TOTAL PARTIES', value: active.length, prefix: '' },
      { label: 'TOTAL RECEIVABLE', value: active.reduce((sum, x) => sum + x.openingBalance, 0), prefix: 'Rs. ' },
      { label: 'WITH BALANCE', value: active.filter(x => x.openingBalance > 0).length, prefix: '' },
      { label: 'DEACTIVATED', value: list.length - active.length, prefix: '' },
    ];
  });

  ngOnInit(): void {
    this.getallparty();
  }

  onStatusChange(e: any) {
    this.status.set(e.value);
  }

  async getallparty() {
    try {
      const res: any = await firstValueFrom(this.party.getparty('all'));
      this.all.set([...res]);
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  isActiveRow = (e: any) => e.row.data.isActive;
  isInactiveRow = (e: any) => !e.row.data.isActive;
  canDeactivate = (e: any) => e.row.data.isActive && e.row.data.openingBalance === 0;

  onDeactivate = (e: any) => { e.event?.preventDefault(); this.deactivate(e.row.data); };
  onActivate = (e: any) => { e.event?.preventDefault(); this.activate(e.row.data); };

  async deactivate(row: any) {
    if (!confirm(`"${row.name}" Deactivate ?`)) return;
    try {
      const res: any = await firstValueFrom(this.party.deactivateparty(row.id));
      this.notify.success(res?.message || 'Party Deactivated');
      await this.getallparty();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  async activate(row: any) {
    try {
      const res: any = await firstValueFrom(this.party.activateparty(row.id));
      this.notify.success(res?.message || 'Party Activated');
      await this.getallparty();
    } catch (error: any) {
      this.notify.error(error?.error?.message || 'Something Went Wrong');
    }
  }

  onGridAdding(e: any) {
    e.cancel = (async () => {
      try {
        const res: any = await firstValueFrom(this.party.postparty(e.data));
        this.notify.success(res?.message || 'Party Added Successfully');
        await this.getallparty();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed To Add Parties');
        return true;
      }
    })();
  }

  onGridEditing(e: any) {
    const updateddata = Object.assign({}, e.oldData, e.newData);

    e.cancel = (async () => {
      try {
        const res: any = await firstValueFrom(this.party.editparty(updateddata));
        this.notify.success(res?.message || 'Party Updated Successfully');
        await this.getallparty();
        return false;
      } catch (error: any) {
        this.notify.error(error?.error?.message || 'Failed to Edit Parties');
        return true;
      }
    })();
  }

  onEditorPreparing(e: any) {
    if (e.parentType === 'dataRow' && e.dataField === 'openingBalance') {
      e.editorOptions.readOnly = !e.row.isNewRow;
    }
  }
}