import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Productstock } from './productstock';

describe('Productstock', () => {
  let component: Productstock;
  let fixture: ComponentFixture<Productstock>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Productstock],
    }).compileComponents();

    fixture = TestBed.createComponent(Productstock);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
