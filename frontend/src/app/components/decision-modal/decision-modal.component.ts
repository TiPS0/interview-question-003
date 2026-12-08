import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { BrnDialogContent } from '@spartan-ng/brain/dialog';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import {
  HlmDialog,
  HlmDialogContent,
  HlmDialogDescription,
  HlmDialogFooter,
  HlmDialogHeader,
  HlmDialogTitle,
} from '@spartan-ng/helm/dialog';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { DecisionAction } from '../../models/document.model';

@Component({
  selector: 'app-decision-modal',
  standalone: true,
  imports: [
    BrnDialogContent,
    HlmDialog,
    HlmDialogContent,
    HlmDialogHeader,
    HlmDialogTitle,
    HlmDialogDescription,
    HlmDialogFooter,
    HlmButton,
    HlmTextarea,
    HlmBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hlm-dialog
      [state]="open() ? 'open' : 'closed'"
      [disableClose]="submitting()"
      (closed)="onDialogClosed()"
    >
      <hlm-dialog-content
        *brnDialogContent="let ctx"
        [showCloseButton]="!submitting()"
        closeLabel="ปิดหน้าต่าง"
        class="sm:max-w-md"
      >
        <hlm-dialog-header class="space-y-1.5 text-left">
          <div class="flex items-center gap-2">
            <span
              hlmBadge
              variant="outline"
              class="font-mono text-[11px] font-semibold text-slate-600"
            >
              {{ screenCode() }}
            </span>
            <h2 hlmDialogTitle class="text-lg font-semibold text-slate-900">
              {{ dialogTitle() }}
            </h2>
          </div>
          <p hlmDialogDescription class="text-sm text-slate-600">
            รายการที่เลือกทั้งหมด {{ selectedCount() }} รายการ
          </p>
        </hlm-dialog-header>

        <div class="space-y-2 py-2">
          <label
            for="decision-reason"
            class="block text-sm font-medium text-slate-800"
          >
            เหตุผล : <span class="text-red-600">*</span>
          </label>
          <textarea
            id="decision-reason"
            hlmTextarea
            rows="4"
            class="w-full resize-none"
            [value]="reason()"
            [disabled]="submitting()"
            [forceInvalid]="showValidationError()"
            placeholder="กรุณาระบุเหตุผล..."
            (input)="onReasonEvent($event)"
            (blur)="onReasonBlur()"
          ></textarea>
          @if (showValidationError()) {
            <p class="text-xs font-medium text-red-600" role="alert">
              กรุณาระบุเหตุผลก่อนยืนยัน
            </p>
          }
          @if (errorMessage(); as error) {
            <p
              class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              role="alert"
            >
              {{ error }}
            </p>
          }
        </div>

        <hlm-dialog-footer class="gap-2 sm:justify-end">
          <button
            type="button"
            hlmBtn
            variant="outline"
            [disabled]="submitting()"
            (click)="onCancel()"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            hlmBtn
            [class]="confirmButtonClass()"
            [disabled]="!isReasonValid() || submitting()"
            (click)="onConfirm()"
          >
            @if (submitting()) {
              กำลังบันทึก...
            } @else {
              {{ confirmLabel() }}
            }
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class DecisionModalComponent {
  readonly open = input<boolean>(false);
  readonly mode = input<DecisionAction>('APPROVE');
  readonly selectedCount = input<number>(0);
  readonly submitting = input<boolean>(false);
  readonly errorMessage = input<string | null>(null);

  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  readonly reason = signal('');
  readonly touched = signal(false);

  readonly trimmedReason = computed(() => this.reason().trim());
  readonly isReasonValid = computed(() => this.trimmedReason().length > 0);
  readonly showValidationError = computed(() => this.touched() && !this.isReasonValid());

  readonly screenCode = computed(() => (this.mode() === 'APPROVE' ? 'IT 03-2' : 'IT-03-3'));
  readonly dialogTitle = computed(() =>
    this.mode() === 'APPROVE' ? 'ยืนยันการอนุมัติ' : 'ยืนยันการไม่อนุมัติ',
  );
  readonly confirmLabel = computed(() => (this.mode() === 'APPROVE' ? 'อนุมัติ' : 'ไม่อนุมัติ'));
  readonly confirmButtonClass = computed(() =>
    this.mode() === 'APPROVE'
      ? 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500/40'
      : 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500/40',
  );

  constructor() {
    effect(() => {
      if (this.open()) {
        this.reason.set('');
        this.touched.set(false);
      }
    });
  }

  onReasonEvent(event: Event): void {
    const target = event.target as HTMLTextAreaElement | null;
    if (target) {
      this.onReasonInput(target.value);
    }
  }

  onReasonBlur(): void {
    this.touched.set(true);
  }

  onReasonInput(value: string): void {
    this.reason.set(value);
  }

  onConfirm(): void {
    this.touched.set(true);
    if (!this.isReasonValid() || this.submitting()) {
      return;
    }
    this.confirmed.emit(this.trimmedReason());
  }

  onCancel(): void {
    if (this.submitting()) {
      return;
    }
    this.touched.set(false);
    this.reason.set('');
    this.cancelled.emit();
  }

  onDialogClosed(): void {
    if (this.open() && !this.submitting()) {
      this.touched.set(false);
      this.reason.set('');
      this.cancelled.emit();
    }
  }
}
