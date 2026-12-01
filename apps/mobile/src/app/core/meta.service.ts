import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

/** Metadados do servidor (por agora: se a base de dados contém dados de exemplo => selo "Dados de exemplo" em todos os ecrãs). */
@Injectable({ providedIn: 'root' })
export class MetaService {
  private readonly api = inject(ApiService);
  readonly demoData = signal(false);

  async refresh(): Promise<void> {
    try { this.demoData.set((await this.api.meta()).demoData); } catch { /* o selo é informativo: falhar não deve bloquear o ecrã */ }
  }
}
