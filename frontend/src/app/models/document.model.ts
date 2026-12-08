export type DocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type DecisionAction = 'APPROVE' | 'REJECT';

export interface DocumentItem {
  id: number;
  title: string;
  reason: string;
  status: DocumentStatus;
  updatedAt: string;
}

export interface DocumentListResponse {
  documents: DocumentItem[];
}

export interface DecisionRequest {
  ids: number[];
  action: DecisionAction;
  reason: string;
}

export interface DecisionResponse {
  updatedCount?: number;
  documents?: DocumentItem[];
  message?: string;
}
