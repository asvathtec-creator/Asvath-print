export type Role = 'ADMIN' | 'VIEWER';
export type AgentStatus = 'connected' | 'inactive' | 'disabled';

export interface User { id: string; email: string; name: string; role: Role; active: boolean; createdAt: string; lastLoginAt: string | null }
export interface LoginResponse { token: string; expiresAt: string; user: User }

export interface PrintJob {
  id: string; printedAt: string; receivedAt: string; computerId: string; hostname: string; printerId: string; printerName: string;
  windowsUser: string | null; documentName: string; pages: number | null; copies: number | null; sizeBytes: number | string | null;
  status: string; synthetic: boolean;
}
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number; totalPages: number }
export interface JobFilters { from?: string; to?: string; computerId?: string; printerId?: string; user?: string; q?: string }
export interface JobQuery extends JobFilters { sortBy?: string; sortDir?: 'asc' | 'desc'; page?: number; pageSize?: number }

export interface Summary {
  jobs: number; pages: number; jobsWithPages: number; jobsWithoutPages: number; activeComputers: number; printers: number;
  demoJobs: number; recent: PrintJob[];
}
export interface GroupRow { id: string | null; label: string | null; jobs: number; pages: number; jobsWithoutPages: number; hostname?: string }
export interface TimelinePoint { period: string; jobs: number; pages: number; jobsWithoutPages: number }
export type Granularity = 'day' | 'week' | 'month';

export interface Agent {
  id: string; name: string; computerId: string; hostname: string; synthetic: boolean; active: boolean; status: AgentStatus;
  lastSeenAt: string | null; createdAt: string; version: string | null;
}
export interface ComputerRow {
  id: string; hostname: string; synthetic: boolean; status: AgentStatus | 'none'; agents: Agent[]; printers: number;
  jobs: number; pages: number; jobsWithoutPages: number; lastJobAt: string | null;
}
export interface PrinterRow {
  id: string; name: string; computerId: string; hostname: string; synthetic: boolean; jobs: number; pages: number;
  jobsWithoutPages: number; lastJobAt: string | null;
}
export interface Meta { demoData: boolean; agentInactiveAfterSeconds: number; defaultTimezone: string; serverTime: string }

export type ReportGroup = 'none' | 'day' | 'week' | 'month' | 'user' | 'computer' | 'printer';
export interface ReportResult {
  groupBy: ReportGroup; timezone: string; from: string | null; to: string | null; generatedAt: string;
  totals: { jobs: number; pages: number; jobsWithoutPages: number }; demoJobs: number;
  rows: Array<Record<string, unknown>>; truncated: boolean; previewLimit?: number;
}
export interface ApiErrorBody { error: { code: string; message: string; details?: Array<{ field: string; message: string }> } }
