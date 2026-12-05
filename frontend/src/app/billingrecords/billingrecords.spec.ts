import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Billingrecords } from './billingrecords';

describe('Billingrecords', () => {
  let component: Billingrecords;
  let fixture: ComponentFixture<Billingrecords>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Billingrecords],
    }).compileComponents();

    fixture = TestBed.createComponent(Billingrecords);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
