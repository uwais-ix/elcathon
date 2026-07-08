export interface UserDto {
  id: number;
  username: string;
  email: string;
  role: 'ADMIN' | 'STREAM_ADMIN' | 'VIEWER';
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface DomainDto {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminStreamDto {
  id: number;
  key: string;
  name: string;
  domain: string;
  version: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDto {
  id: number;
  timestamp: string;
  action: string;
  entityType: string;
  entityId: string;
  user: string;
  ip: string;
  details: Record<string, unknown>;
}

export interface FeedbackDto {
  id: number;
  artifactId: number;
  rating: number;
  comment: string;
  user: string;
  createdAt: string;
}

export interface FeedbackStatsDto {
  artifactId: number;
  total: number;
  averageRating: number;
  distribution: Record<number, number>;
}

export interface SuggestionDto {
  id: number;
  runId: number;
  content: string;
  status: string;
  createdAt: string;
}

export interface TrainingDataDto {
  id: number;
  name: string;
  description: string;
  type: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface AuditFilter {
  page: number;
  size: number;
  action?: string;
  entityType?: string;
  fromDate?: string;
  toDate?: string;
}
