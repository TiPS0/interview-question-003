import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import {
  HlmTable,
  HlmTableContainer,
  HlmTBody,
  HlmTd,
  HlmTh,
  HlmTHead,
  HlmTr,
} from '@spartan-ng/helm/table';
import { DecisionModalComponent } from '../../components/decision-modal/decision-modal.component';
import { DecisionAction, DocumentItem, DocumentStatus } from '../../models/document.model';
import { DocumentService } from '../../services/document.service';

interface FeedbackBanner {
  type: 'success' | 'error';
  text: string;
}

@Component({
  selector: 'app-approval-page',
  standalone: true,
  imports: [
    HlmButton,
    HlmCheckbox,
    HlmBadge,
    HlmTableContainer,
    HlmTable,
    HlmTHead,
    HlmTBody,
    HlmTr,
    HlmTh,
    HlmTd,
    DecisionModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './approval-page.component.html',
})
export class ApprovalPageComponent implements OnInit {
  private readonly documentService = inject(DocumentService);

  readonly documents = signal<DocumentItem[]>([]);
  readonly selectedIds = signal<Set<number>>(new Set());
  readonly loading = signal<boolean>(true);
  readonly loadError = signal<string | null>(null);

  readonly modalOpen = signal<boolean>(false);
  readonly modalMode = signal<DecisionAction>('APPROVE');
  readonly submitting = signal<boolean>(false);
  readonly submitError = signal<string | null>(null);
  readonly feedback = signal<FeedbackBanner | null>(null);

  readonly selectableDocuments = computed(() =>
    this.documents().filter((doc) => doc.status === 'PENDING'),
  );

  readonly selectedCount = computed(() => this.selectedIds().size);

  readonly hasNoSelectable = computed(() => this.selectableDocuments().length === 0);

  readonly allSelectableChecked = computed(() => {
    const pending = this.selectableDocuments();
    const selected = this.selectedIds();
    return pending.length > 0 && pending.every((doc) => selected.has(doc.id));
  });

  readonly someSelectableChecked = computed(() => {
    const pending = this.selectableDocuments();
    const selected = this.selectedIds();
    return pending.some((doc) => selected.has(doc.id)) && !this.allSelectableChecked();
  });

  ngOnInit(): void {
    this.loadDocuments();
  }

  loadDocuments(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.documentService.getDocuments().subscribe({
      next: (docs) => {
        this.documents.set(docs);
        const pendingIds = new Set(docs.filter((d) => d.status === 'PENDING').map((d) => d.id));
        this.selectedIds.update((current) => {
          const pruned = new Set<number>();
          for (const id of current) {
            if (pendingIds.has(id)) {
              pruned.add(id);
            }
          }
          return pruned;
        });
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set('ไม่สามารถโหลดรายการเอกสารได้ กรุณาลองใหม่อีกครั้ง');
        this.loading.set(false);
      },
    });
  }

  isSelected(id: number): boolean {
    return this.selectedIds().has(id);
  }

  toggleRow(doc: DocumentItem, checked: boolean): void {
    if (doc.status !== 'PENDING') {
      return;
    }
    this.selectedIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(doc.id);
      } else {
        next.delete(doc.id);
      }
      return next;
    });
  }

  toggleAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    const pendingIds = this.selectableDocuments().map((doc) => doc.id);
    this.selectedIds.set(new Set(pendingIds));
  }

  openModal(mode: DecisionAction): void {
    if (this.selectedCount() === 0) {
      return;
    }
    this.modalMode.set(mode);
    this.submitError.set(null);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    if (this.submitting()) {
      return;
    }
    this.modalOpen.set(false);
    this.submitError.set(null);
  }

  onModalConfirm(reason: string): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0 || this.submitting()) {
      return;
    }

    const action = this.modalMode();
    this.submitting.set(true);
    this.submitError.set(null);

    this.documentService.submitDecision({ ids, action, reason }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.modalOpen.set(false);
        this.selectedIds.set(new Set());
        this.feedback.set({
          type: 'success',
          text:
            action === 'APPROVE'
              ? `อนุมัติเอกสารจำนวน ${ids.length} รายการเรียบร้อยแล้ว`
              : `ไม่อนุมัติเอกสารจำนวน ${ids.length} รายการเรียบร้อยแล้ว`,
        });
        this.loadDocuments();
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const message = this.extractErrorMessage(err);
        this.submitError.set(message);
        if (err instanceof HttpErrorResponse && err.status === 409) {
          this.loadDocuments();
        }
      },
    });
  }

  dismissFeedback(): void {
    this.feedback.set(null);
  }

  statusLabel(status: DocumentStatus): string {
    switch (status) {
      case 'PENDING':
        return 'รออนุมัติ';
      case 'APPROVED':
        return 'อนุมัติ';
      case 'REJECTED':
        return 'ไม่อนุมัติ';
    }
  }

  statusBadgeClass(status: DocumentStatus): string {
    switch (status) {
      case 'PENDING':
        return 'border-amber-200 bg-amber-50 text-amber-800';
      case 'APPROVED':
        return 'border-emerald-200 bg-emerald-50 text-emerald-800';
      case 'REJECTED':
        return 'border-red-200 bg-red-50 text-red-800';
    }
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as { error?: string; message?: string } | null;
      if (body?.error) {
        return body.error;
      }
      if (body?.message) {
        return body.message;
      }
      if (err.status === 409) {
        return 'เอกสารบางรายการถูกดำเนินการไปแล้ว กรุณาตรวจสอบรายการล่าสุด';
      }
    }
    return 'เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง';
  }
}
