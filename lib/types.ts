/**
 * BRIGHT EDGE AI — Shared database types.
 *
 * These types mirror the Supabase schema in supabase/migrations/0001_init.sql.
 * They are hand-maintained during foundation phase; a codegen step can be
 * introduced later via `supabase gen types`.
 */

export type UserRole = "owner" | "member";

export interface Profile {
  id: string; // auth.users.id
  email: string;
  full_name: string | null;
  company_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  industry: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "converted"
  | "lost";

export interface Lead {
  id: string;
  owner_id: string;
  business_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  status: LeadStatus;
  score: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CustomerStatus = "active" | "paused" | "churned";

export interface Customer {
  id: string;
  owner_id: string;
  business_id: string | null;
  name: string;
  email: string | null;
  status: CustomerStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ProjectStatus = "draft" | "active" | "paused" | "completed" | "archived";

export interface Project {
  id: string;
  owner_id: string;
  customer_id: string | null;
  business_id: string | null;
  name: string;
  description: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export type WebsiteStatus =
  | "generating"
  | "draft"
  | "review"
  | "published"
  | "approved"
  | "failed";

export interface Website {
  id: string;
  owner_id: string;
  project_id: string | null;
  business_id: string | null;
  name: string;
  slug: string;
  status: WebsiteStatus;
  preview_url: string | null;
  production_url: string | null;
  current_version: number;
  business_description: string | null;
  industry: string | null;
  services: string | null;
  target_audience: string | null;
  location: string | null;
  design_notes: string | null;
  generation_count: number;
  edit_count: number;
  last_error: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type WebsiteVersionSource = "generate" | "edit" | "restore";

/** A generated website file set: path → file content. */
export type WebsiteFiles = Record<string, string>;

export interface WebsiteVersion {
  id: string;
  website_id: string;
  owner_id: string;
  version: number;
  /** JSONB content tree: { files: WebsiteFiles } for generated sites. */
  content: { files?: WebsiteFiles } | unknown;
  changelog: string | null;
  created_by: string | null;
  source: WebsiteVersionSource | null;
  files_changed: string[] | null;
  prompt: string | null;
  job_id: string | null;
  created_at: string;
}

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface Task {
  id: string;
  owner_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  owner_id: string;
  actor_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface Approval {
  id: string;
  owner_id: string;
  requested_by: string | null;
  entity_type: string;
  entity_id: string;
  title: string;
  status: ApprovalStatus;
  decided_at: string | null;
  created_at: string;
}

export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export interface Payment {
  id: string;
  owner_id: string;
  customer_id: string | null;
  amount: number; // minor units (cents)
  currency: string;
  status: PaymentStatus;
  stripe_payment_id: string | null;
  description: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: never; Update: never };
      businesses: { Row: Business; Insert: never; Update: never };
      leads: { Row: Lead; Insert: never; Update: never };
      customers: { Row: Customer; Insert: never; Update: never };
      projects: { Row: Project; Insert: never; Update: never };
      websites: { Row: Website; Insert: never; Update: never };
      website_versions: { Row: WebsiteVersion; Insert: never; Update: never };
      tasks: { Row: Task; Insert: never; Update: never };
      activity_logs: { Row: ActivityLog; Insert: never; Update: never };
      approvals: { Row: Approval; Insert: never; Update: never };
      payments: { Row: Payment; Insert: never; Update: never };
      ai_conversations: { Row: AiConversation; Insert: never; Update: never };
      ai_messages: { Row: AiMessage; Insert: never; Update: never };
      ai_preferences: { Row: AiPreferencesRow; Insert: never; Update: never };
      agent_runs: { Row: AgentRun; Insert: never; Update: never };
      jobs: { Row: Job; Insert: never; Update: never };
      website_tests: { Row: WebsiteTest; Insert: never; Update: never };
    };
  };
}

/* ── Phase 02: Central AI engine ────────────────────────────────────────── */

export type AiContextType = "assistant" | "website_builder";

export interface AiConversation {
  id: string;
  owner_id: string;
  title: string;
  context_type: AiContextType;
  context_id: string | null;
  model: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: string;
  owner_id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  model: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  created_at: string;
}

export interface AiPreferencesRow {
  owner_id: string;
  best_free_model: string | null;
  fast_model: string | null;
  coding_model: string | null;
  manual_model: string | null;
  updated_at: string;
}

export type AgentRunStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentRun {
  id: string;
  owner_id: string;
  agent_id: string;
  status: AgentRunStatus;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  job_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export type JobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface Job {
  id: string;
  owner_id: string;
  type: string;
  status: JobStatus;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  attempts: number;
  max_attempts: number;
  cancel_requested: boolean;
  worker_id: string | null;
  available_at: string;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

/* ── Phase 03: Website testing ──────────────────────────────────────────── */

export interface WebsiteTest {
  id: string;
  owner_id: string;
  website_id: string;
  version: number;
  passed: boolean;
  results: unknown;
  summary: string | null;
  created_at: string;
}
