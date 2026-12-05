import { TestBed } from '@angular/core/testing';

import { Umservice } from './umservice';

describe('Umservice', () => {
  let service: Umservice;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Umservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
