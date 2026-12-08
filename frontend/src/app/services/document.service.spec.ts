import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DecisionRequest, DocumentItem } from '../models/document.model';
import { DocumentService } from './document.service';

describe('DocumentService', () => {
  let service: DocumentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DocumentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getDocuments() should GET /api/documents and unwrap documents array', () => {
    const mockDocs: DocumentItem[] = [
      {
        id: 1,
        title: 'รายการที่ 1',
        reason: '',
        status: 'PENDING',
        updatedAt: '2026-12-08T10:00:00Z',
      },
    ];

    let result: DocumentItem[] | undefined;
    service.getDocuments().subscribe((docs) => {
      result = docs;
    });

    const req = httpMock.expectOne('/api/documents');
    expect(req.request.method).toBe('GET');
    req.flush({ documents: mockDocs });

    expect(result).toEqual(mockDocs);
  });

  it('submitDecision() should POST /api/documents/decision with payload', () => {
    const payload: DecisionRequest = {
      ids: [1, 2],
      action: 'APPROVE',
      reason: 'เอกสารครบถ้วน',
    };

    let responseBody: unknown;
    service.submitDecision(payload).subscribe((res) => {
      responseBody = res;
    });

    const req = httpMock.expectOne('/api/documents/decision');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ updatedCount: 2 });

    expect(responseBody).toEqual({ updatedCount: 2 });
  });

  it('submitDecision() should propagate 409 Conflict errors', () => {
    let errorStatus: number | undefined;
    service
      .submitDecision({ ids: [2], action: 'APPROVE', reason: 'duplicate' })
      .subscribe({
        error: (err) => {
          errorStatus = err.status;
        },
      });

    const req = httpMock.expectOne('/api/documents/decision');
    req.flush(
      { error: 'conflict', message: 'one or more documents are not in PENDING status' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(errorStatus).toBe(409);
  });
});
