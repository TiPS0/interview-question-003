import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DecisionModalComponent } from './decision-modal.component';

describe('DecisionModalComponent', () => {
  let fixture: ComponentFixture<DecisionModalComponent>;
  let component: DecisionModalComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DecisionModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DecisionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('computes IT 03-2 labels in APPROVE mode and IT 03-3 labels in REJECT mode', () => {
    fixture.componentRef.setInput('mode', 'APPROVE');
    fixture.detectChanges();
    expect(component.screenCode()).toBe('IT 03-2');
    expect(component.dialogTitle()).toBe('ยืนยันการอนุมัติ');
    expect(component.confirmLabel()).toBe('อนุมัติ');

    fixture.componentRef.setInput('mode', 'REJECT');
    fixture.detectChanges();
    expect(component.screenCode()).toBe('IT 03-3');
    expect(component.dialogTitle()).toBe('ยืนยันการไม่อนุมัติ');
    expect(component.confirmLabel()).toBe('ไม่อนุมัติ');
  });

  it('blocks blank or whitespace-only reason and emits trimmed reason when valid', () => {
    const confirmedSpy = vi.fn();
    component.confirmed.subscribe(confirmedSpy);

    component.onReasonInput('   \n\t  ');
    component.onConfirm();

    expect(component.isReasonValid()).toBe(false);
    expect(component.showValidationError()).toBe(true);
    expect(confirmedSpy).not.toHaveBeenCalled();

    component.onReasonInput('  ตรวจสอบแล้วถูกต้อง  ');
    component.onConfirm();

    expect(component.isReasonValid()).toBe(true);
    expect(confirmedSpy).toHaveBeenCalledWith('ตรวจสอบแล้วถูกต้อง');
  });

  it('emits cancelled on cancel', () => {
    const cancelledSpy = vi.fn();
    component.cancelled.subscribe(cancelledSpy);

    component.onCancel();
    expect(cancelledSpy).toHaveBeenCalledTimes(1);
  });
});
