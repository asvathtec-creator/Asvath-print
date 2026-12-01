import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from './config.service';
import {
  Agent, ApiErrorBody, ComputerRow, Granularity, GroupRow, JobFilters, JobQuery, Meta, Paged, PrintJob, PrinterRow,
  ReportGroup, ReportResult, Summary, TimelinePoint, User,
} from './models';

function toParams(obj: object): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
  return params;
}

export type ErrorKind = 'offline' | 'network' | 'server' | 'forbidden' | 'client' | 'unknown';
export interface ErrorInfo { kind: ErrorKind; message: string }

/**
 * Classifica o erro e devolve uma mensagem em português, sem detalhes internos.
 * "offline" (sem internet no telemóvel) é distinto de "network" (há internet, mas o servidor não responde) e de "server" (erro 5xx).
 */
export function describeError(error: unknown, online: boolean = typeof navigator === 'undefined' || navigator.onLine !== false): ErrorInfo {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return online
        ? { kind: 'network', message: 'Não foi possível contactar o servidor. Verifique se o endereço está correto e se o servidor está ligado.' }
        : { kind: 'offline', message: 'Sem ligação à internet. Verifique o Wi-Fi ou os dados móveis e tente de novo.' };
    }
    if (error.status >= 500) return { kind: 'server', message: 'O servidor teve um problema ao tratar o pedido. Tente novamente dentro de instantes.' };
    if (error.status === 403) return { kind: 'forbidden', message: 'Não tem permissão para esta operação.' };
    const body = error.error as Partial<ApiErrorBody> | null;
    if (body?.error?.message) return { kind: 'client', message: body.error.message };
    return { kind: 'client', message: `Não foi possível concluir o pedido (erro ${error.status}).` };
  }
  return { kind: 'unknown', message: error instanceof Error ? error.message : 'Ocorreu um erro inesperado.' };
}

/** Mensagem legível (português) para qualquer erro de pedido. */
export function errorMessage(error: unknown): string {
  return describeError(error).message;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private url(path: string): string { return `${this.config.apiUrl}${path}`; }
  private get<T>(path: string, params: object = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.url(path), { params: toParams(params) }));
  }

  meta() { return this.get<Meta>('/meta'); }
  jobs(query: JobQuery) { return this.get<Paged<PrintJob>>('/print-jobs', query); }
  job(id: string) { return this.get<PrintJob>(`/print-jobs/${encodeURIComponent(id)}`); }
  summary(filters: Pick<JobFilters, 'from' | 'to'> = {}) { return this.get<Summary>('/stats/summary', filters); }
  by(kind: 'user' | 'computer' | 'printer', filters: JobFilters = {}) { return this.get<{ items: GroupRow[] }>(`/stats/by-${kind}`, filters); }
  timeline(filters: JobFilters, granularity: Granularity) { return this.get<{ items: TimelinePoint[]; timezone: string }>('/stats/timeline', { ...filters, granularity }); }
  computers() { return this.get<{ items: ComputerRow[] }>('/computers'); }
  printers() { return this.get<{ items: PrinterRow[] }>('/printers'); }
  agents() { return this.get<{ items: Agent[]; inactiveAfterSeconds: number }>('/agents'); }
  report(filters: JobFilters, groupBy: ReportGroup) { return this.get<ReportResult>('/reports/print-jobs', { ...filters, groupBy }); }

  /** Descarrega o CSV (pedido autenticado) e devolve o ficheiro como Blob + nome sugerido. */
  async reportCsv(filters: JobFilters, groupBy: ReportGroup): Promise<{ blob: Blob; filename: string }> {
    const res = await firstValueFrom(
      this.http.get(this.url('/reports/print-jobs'), { params: toParams({ ...filters, groupBy, format: 'csv' }), responseType: 'blob', observe: 'response' }),
    );
    const match = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '');
    return { blob: res.body as Blob, filename: match?.[1] ?? 'relatorio-impressoes.csv' };
  }

  users() { return this.get<{ items: User[] }>('/users'); }
  createUser(body: { email: string; name: string; role: string; password: string }) { return firstValueFrom(this.http.post<User>(this.url('/users'), body)); }
  updateUser(id: string, body: Partial<Pick<User, 'name' | 'role' | 'active'>>) { return firstValueFrom(this.http.patch<User>(this.url(`/users/${id}`), body)); }
  resetPassword(id: string, password: string) { return firstValueFrom(this.http.post<User>(this.url(`/users/${id}/reset-password`), { password })); }
}
