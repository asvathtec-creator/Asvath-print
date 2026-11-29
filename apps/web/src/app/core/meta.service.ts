import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

/** Indica se existem dados de exemplo (sintéticos) na base de dados: mostra o selo "Dados de exemplo". */
@Injectable({ providedIn: 'root' })
export class MetaService {
  private readonly api = inject(ApiService);
  readonly demoData = signal(false);

  async refresh(): Promise<void> {
    try {
      this.demoData.set((await this.api.meta()).demoData);
    } catch {
      // o selo é informativo; um erro aqui não deve bloquear a interface
    }
  }
}
