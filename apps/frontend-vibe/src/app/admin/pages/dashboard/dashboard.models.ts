export interface DashboardSummary {
  totalUsers: number;
  activeUsers: number;
  totalStreams: number;
  totalRuns: number;
  activeRuns: number;
  completedRuns: number;
  failedRuns: number;
  avgFeedback: number;
  totalFeedback: number;
  totalSuggestions: number;
  acceptanceRate: number;
  lastRunDate: string | null;
  systemUptime: string;
}

export interface TimelineEntry {
  date: string;
  runsCreated: number;
  artifactsGenerated: number;
  feedbackSubmitted: number;
}

export interface PopularStream {
  key: string;
  name: string;
  runCount: number;
}

export interface RecentActivity {
  id: string;
  type: string;
  action: string;
  entityType: string;
  summary: string;
  timestamp: string;
}

export interface FeedbackTrend {
  date: string;
  count: number;
  avgRating: number;
}

export interface DashboardMetrics {
  liveUsers: number;
  activeRuns: number;
  feedbackToday: number;
  systemStatus: string;
  timestamp: string;
}
