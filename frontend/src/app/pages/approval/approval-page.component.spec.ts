import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DocumentItem } from '../../models/document.model';
import { DocumentService } from '../../services/document.service';
import { HealthService } from '../../services/health.service';
import { ApprovalPageComponent } from './approval-page.component';

const MOCK_DOCUMENTS: DocumentItem[] = [
  { id: 1, title: 'รายการที่ 1', reason: '', status: 'PENDING', updatedAt: '2026-12-08T10:00:00Z' },
  {
    id: 2,
    title: 'รายการที่ 2',
    reason: 'อนุมัติแล้ว',
    status: 'APPROVED',
    updatedAt: '2026-12-08T10:00:00Z',
  },
  { id: 3, title: 'รายการที่ 3', reason: '', status: 'PENDING', updatedAt: '2026-12-08T10:00:00Z' },
  {
    id: 4,
    title: 'รายการที่ 4',
    reason: 'เอกสารไม่ครบ',
    status: 'REJECTED',
    updatedAt: '2026-12-08T10:00:00Z',
  },
];

describe('ApprovalPageComponent', () => {
  let fixture: ComponentFixture<ApprovalPageComponent>;
  let component: ApprovalPageComponent;
  let mockDocumentService: {
    getDocuments: ReturnType<typeof vi.fn>;
    submitDecision: ReturnType<typeof vi.fn>;
  };
  let mockHealthService: {
    getHealth: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockDocumentService = {
      getDocuments: vi.fn().mockReturnValue(of(MOCK_DOCUMENTS)),
      submitDecision: vi.fn().mockReturnValue(of({ updatedCount: 1 })),
    };
    mockHealthService = {
      getHealth: vi.fn().mockReturnValue(
        of({ status: 'ok', service: 'docflow-api', timestamp: '2026-12-08T10:00:00Z' }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ApprovalPageComponent],
      providers: [
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: HealthService, useValue: mockHealthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApprovalPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads documents and health status on init with DocFlow branding and IT 03-1 label', () => {
    expect(mockDocumentService.getDocuments).toHaveBeenCalledTimes(1);
    expect(mockHealthService.getHealth).toHaveBeenCalledTimes(1);
    expect(component.documents().length).toBe(4);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('DocFlow');
    expect(text).toContain('IT 03-1');
    expect(text).toContain('ระบบพร้อมใช้งาน');
    expect(text).not.toContain('example.com');
    expect(text).toContain('รออนุมัติ');
    expect(text).toContain('อนุมัติ');
    expect(text).toContain('ไม่อนุมัติ');
  });

  it('displays offline status badge when health check fails', () => {
    mockHealthService.getHealth.mockReturnValue(throwError(() => new Error('network error')));
    component.checkHealth();
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="api-status-badge"]',
    );
    expect(component.apiStatus()).toBe('offline');
    expect(badge?.textContent).toContain('ไม่สามารถเชื่อมต่อ API');
  });

  it('only allows selecting PENDING documents in toggleRow and toggleAll', () => {
    component.toggleRow(MOCK_DOCUMENTS[1], true); // APPROVED
    component.toggleRow(MOCK_DOCUMENTS[3], true); // REJECTED
    expect(component.selectedCount()).toBe(0);

    component.toggleAll(true);
    expect(component.selectedCount()).toBe(2);
    expect(component.isSelected(1)).toBe(true);
    expect(component.isSelected(3)).toBe(true);
    expect(component.isSelected(2)).toBe(false);
    expect(component.isSelected(4)).toBe(false);
    expect(component.allSelectableChecked()).toBe(true);

    component.toggleAll(false);
    expect(component.selectedCount()).toBe(0);
  });

  it('disables action buttons when zero rows are selected and enables when PENDING rows are selected', () => {
    const el = fixture.nativeElement as HTMLElement;
    const approveBtn = el.querySelector('[data-testid="approve-btn"]') as HTMLButtonElement;
    const rejectBtn = el.querySelector('[data-testid="reject-btn"]') as HTMLButtonElement;

    expect(approveBtn.disabled).toBe(true);
    expect(rejectBtn.disabled).toBe(true);

    component.toggleRow(MOCK_DOCUMENTS[0], true);
    fixture.detectChanges();

    expect(approveBtn.disabled).toBe(false);
    expect(rejectBtn.disabled).toBe(false);
  });

  it('submits decision and reloads documents on modal confirm', () => {
    component.toggleRow(MOCK_DOCUMENTS[0], true);
    component.openModal('APPROVE');
    expect(component.modalOpen()).toBe(true);
    expect(component.modalMode()).toBe('APPROVE');

    component.onModalConfirm('เอกสารครบถ้วน');

    expect(mockDocumentService.submitDecision).toHaveBeenCalledWith({
      ids: [1],
      action: 'APPROVE',
      reason: 'เอกสารครบถ้วน',
    });
    expect(component.modalOpen()).toBe(false);
    expect(component.selectedCount()).toBe(0);
    expect(mockDocumentService.getDocuments).toHaveBeenCalledTimes(2);
  });

  it('applies darker disabled styling to non-PENDING rows', () => {
    const rows = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'),
    );
    expect(rows.length).toBe(4);
    expect(rows[0].classList.contains('bg-white')).toBe(true);
    expect(rows[0].classList.contains('bg-slate-100/90')).toBe(false);
    expect(rows[1].classList.contains('bg-slate-100/90')).toBe(true);
    expect(rows[3].classList.contains('bg-slate-100/90')).toBe(true);
  });

  it('filters documents by status pills and search query, resetting to page 1', () => {
    const manyDocs: DocumentItem[] = Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      title: `รายการที่ ${i + 1}`,
      reason: i % 3 === 0 ? '' : i % 3 === 1 ? 'อนุมัติงบ' : 'เอกสารไม่ครบ',
      status: i % 3 === 0 ? 'PENDING' : i % 3 === 1 ? 'APPROVED' : 'REJECTED',
      updatedAt: '2026-12-08T10:00:00Z',
    }));
    component.documents.set(manyDocs);
    component.goToPage(2);
    fixture.detectChanges();
    expect(component.safeCurrentPage()).toBe(2);

    const approvedFilterBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="filter-APPROVED"]',
    ) as HTMLButtonElement;
    approvedFilterBtn.click();
    fixture.detectChanges();

    expect(component.statusFilter()).toBe('APPROVED');
    expect(component.safeCurrentPage()).toBe(1);
    expect(component.filteredDocuments().every((d) => d.status === 'APPROVED')).toBe(true);
    expect(component.statusCounts()).toEqual({
      ALL: 30,
      PENDING: 10,
      APPROVED: 10,
      REJECTED: 10,
    });

    const allFilterBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="filter-ALL"]',
    ) as HTMLButtonElement;
    allFilterBtn.click();
    component.goToPage(2);
    fixture.detectChanges();
    expect(component.safeCurrentPage()).toBe(2);

    const searchInput = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="search-input"]',
    ) as HTMLInputElement;
    searchInput.value = 'รายการที่ 12';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.safeCurrentPage()).toBe(1);
    expect(component.filteredDocuments().map((d) => d.id)).toEqual([12]);
  });

  it('paginates documents at fixed 10 rows per page', () => {
    const manyDocs: DocumentItem[] = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      title: `รายการที่ ${i + 1}`,
      reason: '',
      status: 'PENDING',
      updatedAt: '2026-12-08T10:00:00Z',
    }));
    component.documents.set(manyDocs);
    fixture.detectChanges();

    expect(component.pageSize).toBe(10);
    expect(component.totalPages()).toBe(5);
    expect(component.pagedDocuments().length).toBe(10);
    expect(component.pagedDocuments()[0].id).toBe(1);
    expect(component.pagedDocuments()[9].id).toBe(10);
    expect(component.pageRangeLabel()).toBe('แสดง 1-10 จาก 50 รายการ');

    const nextBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="next-page-btn"]',
    ) as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();

    expect(component.safeCurrentPage()).toBe(2);
    expect(component.pagedDocuments().length).toBe(10);
    expect(component.pagedDocuments()[0].id).toBe(11);
    expect(component.pagedDocuments()[9].id).toBe(20);
    expect(component.pageRangeLabel()).toBe('แสดง 11-20 จาก 50 รายการ');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="page-size-select"]'),
    ).toBeNull();
  });

  it('scopes select-all to current page PENDING rows while preserving selections across pages', () => {
    const manyDocs: DocumentItem[] = Array.from({ length: 15 }, (_, i) => ({
      id: i + 1,
      title: `รายการที่ ${i + 1}`,
      reason: '',
      status: 'PENDING',
      updatedAt: '2026-12-08T10:00:00Z',
    }));
    component.documents.set(manyDocs);
    fixture.detectChanges();

    component.toggleAll(true);
    expect(component.selectedCount()).toBe(10);
    expect(component.isSelected(1)).toBe(true);
    expect(component.isSelected(11)).toBe(false);

    component.goToPage(2);
    fixture.detectChanges();
    expect(component.allSelectableChecked()).toBe(false);

    component.toggleRow(manyDocs[10], true);
    expect(component.selectedCount()).toBe(11);

    component.toggleAll(false);
    expect(component.selectedCount()).toBe(10);
    expect(component.isSelected(11)).toBe(false);
    expect(component.isSelected(1)).toBe(true);

    component.clearSelection();
    expect(component.selectedCount()).toBe(0);
  });

  it('clears documents and selectedIds when getDocuments errors after previously loading data', () => {
    expect(component.documents().length).toBe(4);
    component.toggleRow(MOCK_DOCUMENTS[0], true);
    expect(component.selectedCount()).toBe(1);

    mockDocumentService.getDocuments.mockReturnValue(throwError(() => new Error('network error')));
    component.loadDocuments();
    fixture.detectChanges();

    expect(component.documents()).toEqual([]);
    expect(component.selectedCount()).toBe(0);
    expect(component.statusCounts()).toEqual({
      ALL: 0,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
    });
    expect(component.loadError()).toBe('ไม่สามารถโหลดรายการเอกสารได้ กรุณาลองใหม่อีกครั้ง');
  });

  it('updates apiStatus on window offline/online events and cleans up on destroy', () => {
    expect(component.apiStatus()).toBe('online');

    window.dispatchEvent(new Event('offline'));
    expect(component.apiStatus()).toBe('offline');

    mockHealthService.getHealth.mockClear();
    mockDocumentService.getDocuments.mockClear();
    window.dispatchEvent(new Event('online'));

    expect(mockHealthService.getHealth).toHaveBeenCalledTimes(1);
    expect(mockDocumentService.getDocuments).toHaveBeenCalledTimes(1);
    expect(component.apiStatus()).toBe('online');

    fixture.destroy();
    mockHealthService.getHealth.mockClear();
    mockDocumentService.getDocuments.mockClear();
    window.dispatchEvent(new Event('online'));
    expect(mockHealthService.getHealth).not.toHaveBeenCalled();
    expect(mockDocumentService.getDocuments).not.toHaveBeenCalled();
  });
});
