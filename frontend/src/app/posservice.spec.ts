import { TestBed } from '@angular/core/testing';

import { Posservice } from './posservice';

describe('Posservice', () => {
  let service: Posservice;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Posservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
