import { Component, signal, computed } from '@angular/core';
import { DxButtonModule, DxCheckBoxModule, DxTextBoxModule } from 'devextreme-angular';
import { Authservice } from '../authservice';
import { NotifyService } from '../notifyservice';

@Component({
  selector: 'app-change-password',
  imports: [DxTextBoxModule, DxButtonModule, DxCheckBoxModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.css',
})
export class ChangePassword {
  constructor(private auth: Authservice, private notify: NotifyService) {}

  current = signal('');
  next = signal('');
  confirm = signal('');
  show = signal(false);
  saving = signal(false);

  rules = computed(() => [
    { text: 'At least 10 characters', ok: this.next().length >= 10 },
    { text: 'Letters and numbers both', ok: /[A-Za-z]/.test(this.next()) && /\d/.test(this.next()) },
    { text: 'Same as confirm password', ok: this.next() !== '' && this.next() === this.confirm() },
    { text: 'Different from current password', ok: this.next() !== '' && this.next() !== this.current() },
  ]);

  canSave = computed(() => !!this.current() && this.rules().every(r => r.ok) && !this.saving());

  async save() {
    if (!this.canSave()) return;
    this.saving.set(true);
    try {
      const res = await this.auth.changePassword(this.current(), this.next());
      this.notify.success(res?.message || 'Password Changed Successfully');
      this.current.set('');
      this.next.set('');
      this.confirm.set('');
    } catch (e: any) {
      this.notify.error(e?.error?.message || 'Something Went Wrong');
    } finally {
      this.saving.set(false);
    }
  }
}