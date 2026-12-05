import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Supp } from './supp';

describe('Supp', () => {
  let component: Supp;
  let fixture: ComponentFixture<Supp>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Supp],
    }).compileComponents();

    fixture = TestBed.createComponent(Supp);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
