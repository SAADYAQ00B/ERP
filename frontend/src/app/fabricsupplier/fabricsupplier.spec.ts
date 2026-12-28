import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Fabricsupplier } from './fabricsupplier';

describe('Fabricsupplier', () => {
  let component: Fabricsupplier;
  let fixture: ComponentFixture<Fabricsupplier>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Fabricsupplier],
    }).compileComponents();

    fixture = TestBed.createComponent(Fabricsupplier);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
