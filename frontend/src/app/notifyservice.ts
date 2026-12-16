import { Injectable } from '@angular/core';
import notify from 'devextreme/ui/notify';
import { confirm } from 'devextreme/ui/dialog';

@Injectable({
  providedIn: 'root', 
})
export class NotifyService {
  
  success(message: string) {
    notify(
      {
        message,
        width: 'auto',
        position: { my: 'top', at: 'top', of: window, offset: '0 20' },
      },
      'success',
      3000
    );
  }

  error(message: string) {
    notify(
      {
        message,
        width: 'auto',
        position: { my: 'top', at: 'top', of: window, offset: '0 20' },
      },
      'error',
      4000
    );
  }

   confirm(message: string, title = ''): Promise<boolean> {
    return confirm(message, title);
  }

}
