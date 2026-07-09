export interface PaginatedResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export interface UserDto {
  id: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'STREAM_ADMIN' | 'VIEWER';
  status: 'ACTIVE' | 'INACTIVE';
  active?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  role: 'ADMIN' | 'STREAM_ADMIN' | 'VIEWER';
  password?: string;
}

export interface UpdateUserRequest {
  email?: string;
  role?: 'ADMIN' | 'STREAM_ADMIN' | 'VIEWER';
  status?: 'ACTIVE' | 'INACTIVE';
  active?: boolean;
}

export interface DomainDto {
  key: string;
  name: string;
  description?: string;
  status?: string;
  createdAt?: string;
}

export interface StreamDto {
  key: string;
  name: string;
  description?: string;
  domainKey: string;
  version: number;
  status: string;
}

export interface StreamVersionDto {
  version: number;
  changelog: string;
  createdAt: string;
  status?: string;
}

export interface AuditLogDto {
  id: string;
  timestamp: string;
  action: string;
  entityType: string;
  entityId: string;
  userId?: string;
  username?: string;
  ipAddress?: string;
  details?: Record<string, unknown>;
}

export interface FeedbackDto {
  id: string;
  runId: string;
  artifactId: string;
  userId?: string;
  rating: number;
  comment?: string;
  feedbackType?: string;
  createdAt: string;
}

export interface FeedbackStatsDto {
  totalFeedback: number;
  averageRating: number;
  byType: Record<string, number>;
}

export interface CreateFeedbackRequest {
  runId: string;
  artifactId: string;
  rating: number;
  comment?: string;
}

export interface SuggestionDto {
  id: string;
  type: string;
  content: string;
  relevanceScore: number;
  accepted: boolean;
  createdAt: string;
}

export interface TrainingDataDto {
  id: string;
  skillId: string;
  version: number;
  status: string;
  createdAt: string;
}
