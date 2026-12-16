import { TestBed } from '@angular/core/testing';

import { Notifyservice } from './notifyservice';

describe('Notifyservice', () => {
  let service: Notifyservice;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Notifyservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
