import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { HealthService } from '../../services/health.service';

export type StatusFilter = 'ALL' | DocumentStatus;
export type ApiStatus = 'checking' | 'online' | 'offline';
export type PageItem = number | 'ellipsis';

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
  private readonly healthService = inject(HealthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = 10;
  readonly filterOptions: ReadonlyArray<{ value: StatusFilter; label: string }> = [
    { value: 'ALL', label: 'ทั้งหมด' },
    { value: 'PENDING', label: 'รออนุมัติ' },
    { value: 'APPROVED', label: 'อนุมัติ' },
    { value: 'REJECTED', label: 'ไม่อนุมัติ' },
  ];

  readonly apiStatus = signal<ApiStatus>('checking');
  readonly documents = signal<DocumentItem[]>([]);
  readonly selectedIds = signal<Set<number>>(new Set());
  readonly loading = signal<boolean>(true);
  readonly loadError = signal<string | null>(null);

  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly searchQuery = signal<string>('');
  readonly currentPage = signal<number>(1);

  readonly modalOpen = signal<boolean>(false);
  readonly modalMode = signal<DecisionAction>('APPROVE');
  readonly submitting = signal<boolean>(false);
  readonly submitError = signal<string | null>(null);
  readonly feedback = signal<FeedbackBanner | null>(null);

  readonly statusCounts = computed(() => {
    const docs = this.documents();
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const doc of docs) {
      if (doc.status === 'PENDING') pending++;
      else if (doc.status === 'APPROVED') approved++;
      else if (doc.status === 'REJECTED') rejected++;
    }
    return {
      ALL: docs.length,
      PENDING: pending,
      APPROVED: approved,
      REJECTED: rejected,
    };
  });

  readonly filteredDocuments = computed(() => {
    const status = this.statusFilter();
    const query = this.searchQuery().trim().toLowerCase();
    return this.documents().filter((doc) => {
      if (status !== 'ALL' && doc.status !== status) {
        return false;
      }
      if (query) {
        return (
          doc.title.toLowerCase().includes(query) ||
          doc.reason.toLowerCase().includes(query)
        );
      }
      return true;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredDocuments().length / this.pageSize)),
  );

  readonly safeCurrentPage = computed(() => Math.min(this.currentPage(), this.totalPages()));

  readonly pagedDocuments = computed(() => {
    const page = this.safeCurrentPage();
    const start = (page - 1) * this.pageSize;
    return this.filteredDocuments().slice(start, start + this.pageSize);
  });

  readonly pageRangeLabel = computed(() => {
    const total = this.filteredDocuments().length;
    if (total === 0) {
      return '0 รายการ';
    }
    const start = (this.safeCurrentPage() - 1) * this.pageSize + 1;
    const end = Math.min(start + this.pageSize - 1, total);
    return `แสดง ${start}-${end} จาก ${total} รายการ`;
  });

  readonly visiblePages = computed<PageItem[]>(() => {
    const total = this.totalPages();
    const current = this.safeCurrentPage();
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages: PageItem[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) {
      pages.push('ellipsis');
    }
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    if (end < total - 1) {
      pages.push('ellipsis');
    }
    pages.push(total);
    return pages;
  });

  readonly pageSelectableDocuments = computed(() =>
    this.pagedDocuments().filter((doc) => doc.status === 'PENDING'),
  );

  readonly selectedCount = computed(() => this.selectedIds().size);

  readonly hasNoSelectable = computed(() => this.pageSelectableDocuments().length === 0);

  readonly allSelectableChecked = computed(() => {
    const pending = this.pageSelectableDocuments();
    const selected = this.selectedIds();
    return pending.length > 0 && pending.every((doc) => selected.has(doc.id));
  });

  readonly someSelectableChecked = computed(() => {
    const pending = this.pageSelectableDocuments();
    const selected = this.selectedIds();
    return pending.some((doc) => selected.has(doc.id)) && !this.allSelectableChecked();
  });

  ngOnInit(): void {
    this.checkHealth();
    this.loadDocuments();

    if (typeof window !== 'undefined') {
      const onOnline = () => this.refresh();
      const onOffline = () => this.apiStatus.set('offline');
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      this.destroyRef.onDestroy(() => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      });
    }
  }

  refresh(): void {
    this.checkHealth();
    this.loadDocuments();
  }

  checkHealth(): void {
    this.apiStatus.set('checking');
    this.healthService
      .getHealth()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.apiStatus.set('online'),
        error: () => this.apiStatus.set('offline'),
      });
  }

  loadDocuments(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.documentService
      .getDocuments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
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
        this.documents.set([]);
        this.selectedIds.set(new Set());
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

  setStatusFilter(status: StatusFilter): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target) {
      this.onSearchChange(target.value);
    }
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    const clamped = Math.max(1, Math.min(page, this.totalPages()));
    this.currentPage.set(clamped);
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  toggleAll(checked: boolean): void {
    const pageIds = this.pageSelectableDocuments().map((doc) => doc.id);
    this.selectedIds.update((current) => {
      const next = new Set(current);
      for (const id of pageIds) {
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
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

    this.documentService
      .submitDecision({ ids, action, reason })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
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
