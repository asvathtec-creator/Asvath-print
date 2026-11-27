/**
 * MAPEAMENTO DO EVENT ID 307  ->  CAMPOS NORMALIZADOS
 * ====================================================
 * ESTADO: NÃO VERIFICADO.
 *
 * Os índices abaixo são a hipótese de partida (a ordem em que o Windows costuma documentar
 * o evento 307 "Printing a document"). NÃO foram confirmados em computadores reais da ASVATH.
 * O "npm run agent:inspect" e o "--dry-run" cruzam estes índices com dados verificáveis
 * (nome do computador, impressoras instaladas, utilizador atual, valores numéricos) e mostram
 * OK / suspeito / não encontrado. Se algo falhar, o agente RECUSA enviar.
 *
 * Para corrigir o mapeamento basta alterar ESTE ficheiro (índices em FIELD_INDEX).
 */
export const MAPPING_STATUS = 'NAO_VERIFICADO';

export const EVENT_ID = 307;

/** Número de propriedades esperado no evento 307 (hipótese). */
export const EXPECTED_PROPERTY_COUNT = 8;

/** Índice (na lista Properties do evento) de cada campo. null = o evento não traz esse campo. */
export const FIELD_INDEX = Object.freeze({
  jobId: 0,
  documentName: 1,
  windowsUser: 2,
  clientMachine: 3,
  printerName: 4,
  port: 5,
  sizeBytes: 6,
  pages: 7,
  copies: null, // o evento 307 não é conhecido por trazer cópias: fica sempre null
});

/** Campos que, se falharem na autovalidação, impedem o envio. */
export const BLOCKING_FIELDS = Object.freeze(['documentName', 'printerName', 'sizeBytes', 'pages']);
