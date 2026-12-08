import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { DocumentItem } from '../../models/document.model';
import { DocumentService } from '../../services/document.service';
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

  beforeEach(async () => {
    mockDocumentService = {
      getDocuments: vi.fn().mockReturnValue(of(MOCK_DOCUMENTS)),
      submitDecision: vi.fn().mockReturnValue(of({ updatedCount: 1 })),
    };

    await TestBed.configureTestingModule({
      imports: [ApprovalPageComponent],
      providers: [{ provide: DocumentService, useValue: mockDocumentService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ApprovalPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads documents on init and renders IT 03-1 with example.com branding', () => {
    expect(mockDocumentService.getDocuments).toHaveBeenCalledTimes(1);
    expect(component.documents().length).toBe(4);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('IT 03-1');
    expect(text).toContain('example.com');
    expect(text).toContain('รออนุมัติ');
    expect(text).toContain('อนุมัติ');
    expect(text).toContain('ไม่อนุมัติ');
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
});
