import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FabricReport } from './fabric-report';

describe('FabricReport', () => {
  let component: FabricReport;
  let fixture: ComponentFixture<FabricReport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FabricReport],
    }).compileComponents();

    fixture = TestBed.createComponent(FabricReport);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
