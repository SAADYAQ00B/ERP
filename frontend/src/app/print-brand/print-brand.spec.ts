import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PrintBrand } from './print-brand';

describe('PrintBrand', () => {
  let component: PrintBrand;
  let fixture: ComponentFixture<PrintBrand>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrintBrand],
    }).compileComponents();

    fixture = TestBed.createComponent(PrintBrand);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
