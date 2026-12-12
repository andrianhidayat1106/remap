export type NavTab = "home" | "repository";

export interface HealthInfo {
  app: string;
  version: string;
  mode: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface RepoSummary {
  id: string;
  name: string;
  description: string;
  language: string;
  pinned: boolean;
  annotations_count: number;
  files_count: number;
  latest_explanation: string;
  explanation_updated_at: string;
  uploaded_at: string;
}

export interface DailyActivityDot {
  date: string;
  label: string;
  explanation_updates: number;
  repo_uploads: number;
  highlights: string[];
}

export interface RepoHistoryItem {
  id: string;
  repo_id: string;
  repo_name: string;
  action: "explanation_updated" | "repo_uploaded" | string;
  summary: string;
  timestamp: string;
}

export interface HomeDashboardResponse {
  repos: RepoSummary[];
  daily_activity: DailyActivityDot[];
  history: RepoHistoryItem[];
}
