import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PartyReport } from './party-report';

describe('PartyReport', () => {
  let component: PartyReport;
  let fixture: ComponentFixture<PartyReport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PartyReport],
    }).compileComponents();

    fixture = TestBed.createComponent(PartyReport);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
