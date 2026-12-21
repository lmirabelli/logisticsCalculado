import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AgregarGanancia } from './agregar-ganancia';

describe('AgregarGanancia', () => {
  let component: AgregarGanancia;
  let fixture: ComponentFixture<AgregarGanancia>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgregarGanancia],
    }).compileComponents();

    fixture = TestBed.createComponent(AgregarGanancia);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
