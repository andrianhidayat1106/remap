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
  has_roadmap: boolean;
  tree: RepoFileNode[];
}

export interface ParsedSegment {
  kind: "text" | "file_link" | "symbol" | "url" | string;
  text: string;
  file: string | null;
  line: number | null;
}

export interface ParsedAnnotationTag {
  tag: "explain" | "why" | "warning" | "concept" | "path" | "category" | string;
  label: string;
  segments: ParsedSegment[];
}

export interface ParsedCodeLine {
  line_number: number;
  raw: string;
  annotation: ParsedAnnotationTag | null;
}

export interface RepoFileContent {
  repo_id: string;
  path: string;
  content: string;
  lines_count: number;
  parsed_lines: ParsedCodeLine[];
}

export interface RoadmapCall {
  file: string;
  function: string;
  line: number | null;
}

export interface RoadmapFunction {
  name: string;
  line: number | null;
  summary: string | null;
  calls: RoadmapCall[];
}

export interface RoadmapFileNode {
  file: string;
  functions: RoadmapFunction[];
}

export interface RepoRoadmapResponse {
  source: "file" | "auto" | string;
  name: string;
  entry: string | null;
  nodes: RoadmapFileNode[];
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
