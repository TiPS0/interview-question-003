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

  it('computes IT 03-2 labels in APPROVE mode and IT-03-3 labels in REJECT mode', () => {
    fixture.componentRef.setInput('mode', 'APPROVE');
    fixture.detectChanges();
    expect(component.screenCode()).toBe('IT 03-2');
    expect(component.dialogTitle()).toBe('ยืนยันการอนุมัติ');
    expect(component.confirmLabel()).toBe('อนุมัติ');

    fixture.componentRef.setInput('mode', 'REJECT');
    fixture.detectChanges();
    expect(component.screenCode()).toBe('IT-03-3');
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

  it('does not set showValidationError on backdrop/outside close (onDialogClosed) when reason is empty and emits cancelled', () => {
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const cancelledSpy = vi.fn();
    component.cancelled.subscribe(cancelledSpy);

    component.touched.set(true);
    component.reason.set('');
    component.onDialogClosed();

    expect(component.touched()).toBe(false);
    expect(component.reason()).toBe('');
    expect(component.showValidationError()).toBe(false);
    expect(cancelledSpy).toHaveBeenCalledTimes(1);
  });

  it('does not set showValidationError on cancel when reason is empty and resets touched to false', () => {
    const cancelledSpy = vi.fn();
    component.cancelled.subscribe(cancelledSpy);

    component.touched.set(true);
    component.reason.set('');
    component.onCancel();

    expect(component.touched()).toBe(false);
    expect(component.reason()).toBe('');
    expect(component.showValidationError()).toBe(false);
    expect(cancelledSpy).toHaveBeenCalledTimes(1);
  });

  it('sets showValidationError to true and does not emit confirmed when onConfirm is called with empty reason', () => {
    const confirmedSpy = vi.fn();
    component.confirmed.subscribe(confirmedSpy);

    component.reason.set('');
    component.onConfirm();

    expect(component.touched()).toBe(true);
    expect(component.showValidationError()).toBe(true);
    expect(confirmedSpy).not.toHaveBeenCalled();
  });

  it('sets touched and showValidationError on textarea blur when reason is empty', () => {
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    expect(component.touched()).toBe(false);
    expect(component.showValidationError()).toBe(false);

    const textarea = document.querySelector('#decision-reason') as HTMLTextAreaElement | null;
    expect(textarea).not.toBeNull();

    textarea?.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(component.touched()).toBe(true);
    expect(component.showValidationError()).toBe(true);
    expect(document.body.textContent).toContain('กรุณาระบุเหตุผลก่อนยืนยัน');
  });
});
