import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  DecisionRequest,
  DecisionResponse,
  DocumentItem,
  DocumentListResponse,
} from '../models/document.model';

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly http = inject(HttpClient);

  /** Fetch all documents ordered by ID ascending. */
  getDocuments(): Observable<DocumentItem[]> {
    return this.http
      .get<DocumentListResponse>('/api/documents')
      .pipe(map((res) => res.documents ?? []));
  }

  /** Atomically approve or reject one or more PENDING documents. */
  submitDecision(req: DecisionRequest): Observable<DecisionResponse> {
    return this.http.post<DecisionResponse>('/api/documents/decision', req);
  }
}
