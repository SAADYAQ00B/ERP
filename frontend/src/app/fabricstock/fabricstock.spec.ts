import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Fabricstock } from './fabricstock';

describe('Fabricstock', () => {
  let component: Fabricstock;
  let fixture: ComponentFixture<Fabricstock>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Fabricstock],
    }).compileComponents();

    fixture = TestBed.createComponent(Fabricstock);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
