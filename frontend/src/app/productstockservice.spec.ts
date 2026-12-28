import { TestBed } from '@angular/core/testing';

import { Productstockservice } from './productstockservice';

describe('Productstockservice', () => {
  let service: Productstockservice;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Productstockservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
