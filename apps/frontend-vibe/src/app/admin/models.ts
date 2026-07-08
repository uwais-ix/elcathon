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
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  password?: string;
}

export interface UpdateUserRequest {
  email?: string;
  role?: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  active?: boolean;
}

export interface DomainDto {
  key: string;
  name: string;
  description?: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt?: string;
}

export interface StreamDto {
  key: string;
  name: string;
  domainKey: string;
  domainName?: string;
  version: string;
  status: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface StreamVersionDto {
  version: string;
  status: string;
  createdAt: string;
  createdBy?: string;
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
  rating: number;
  comment?: string;
  feedbackType: string;
  userId?: string;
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
  feedbackType: string;
}

export interface SuggestionDto {
  id: string;
  runId: string;
  content: string;
  status: 'pending' | 'accepted' | 'dismissed';
  createdAt: string;
}

export interface TrainingDataDto {
  id: string;
  skillId: string;
  version: string;
  status: string;
  submittedBy?: string;
  createdAt: string;
}
