import { TestBed } from '@angular/core/testing';

import { Partyservice } from './partyservice';

describe('Partyservice', () => {
  let service: Partyservice;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Partyservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
