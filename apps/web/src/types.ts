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
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface RepoSummary {
  id: string;
  owner_id: string;
  title: string;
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

export interface RepoFileInput {
  path: string;
  content: string;
}

export interface CreateRepoRequest {
  title: string;
  name: string;
  description?: string;
  files: RepoFileInput[];
}

export interface UpdateRepoRequest {
  title?: string;
  name?: string;
  description?: string;
  pinned?: boolean;
}

export interface RepoFileNode {
  name: string;
  path: string;
  kind: "file" | "folder" | string;
  children: RepoFileNode[];
}

export interface RepoTreeResponse {
  repo: RepoSummary;
  tree: RepoFileNode[];
}

export interface RepoFileContent {
  repo_id: string;
  path: string;
  content: string;
  lines_count: number;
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
  account_created_at: string;
  repos: RepoSummary[];
  daily_activity: DailyActivityDot[];
  history: RepoHistoryItem[];
}
