import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HealthResponse, HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HealthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getHealth() should GET /api/health and return status payload', () => {
    const mockHealth: HealthResponse = {
      status: 'ok',
      service: 'example.com/interview-question-003-api',
      timestamp: '2026-12-08T10:00:00Z',
    };

    let result: HealthResponse | undefined;
    service.getHealth().subscribe((res) => {
      result = res;
    });

    const req = httpMock.expectOne('/api/health');
    expect(req.request.method).toBe('GET');
    req.flush(mockHealth);

    expect(result).toEqual(mockHealth);
  });

  it('getHealth() should propagate HTTP error when backend is unreachable', () => {
    let statusCode: number | undefined;
    service.getHealth().subscribe({
      error: (err) => {
        statusCode = err.status;
      },
    });

    const req = httpMock.expectOne('/api/health');
    req.flush({ message: 'service unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    expect(statusCode).toBe(503);
  });
});
