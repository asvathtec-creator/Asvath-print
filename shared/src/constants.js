// Constantes partilhadas entre o agente e o backend.

/** Máximo de eventos aceites num único pedido. */
export const MAX_BATCH_SIZE = 50;

/** Estados de trabalho aceites na Fase 1. (Falhas de impressão ficam para a Fase 3.) */
export const PRINT_JOB_STATUSES = Object.freeze(['completed']);

/** Campos permitidos no evento enviado pelo agente. Qualquer outro é rejeitado. */
export const EVENT_FIELDS = Object.freeze([
  'eventKey',
  'printedAt',
  'printerName',
  'documentName',
  'windowsUser',
  'pages',
  'copies',
  'sizeBytes',
  'status',
  'rawEvent',
]);

export const LIMITS = Object.freeze({
  eventKeyMin: 3,
  eventKeyMax: 200,
  printerNameMax: 256,
  documentNameMax: 1024,
  windowsUserMax: 256,
  pagesMax: 10_000_000,
  copiesMax: 100_000,
  rawEventMaxBytes: 65_536,
});

/** eventKey: letras, números, ponto, dois pontos, hífen e sublinhado. Sem espaços. */
export const EVENT_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;

/** Data ISO 8601 com fuso horário explícito (Z ou +hh:mm). */
export const ISO_8601_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

/** Formato do token do agente: prefixo + 32 bytes aleatórios em base64url. */
export const TOKEN_PATTERN = /^asv_[A-Za-z0-9_-]{43}$/;

/** Hostname registado: letras, números e hífen (convertido para maiúsculas). */
export const HOSTNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/;

export const PRINT_EVENT_ID = 307;
export const PRINT_LOG_NAME = 'Microsoft-Windows-PrintService/Operational';

/** Texto usado quando o evento do Windows não traz nome de documento (campo obrigatório na BD). */
export const PLACEHOLDER_DOCUMENT_NAME = '(documento sem nome)';

// ---- Fase 2: utilizadores, sessões e dados de exemplo ----

/** Papéis de utilizador. ADMIN: tudo, incluindo gerir utilizadores. VIEWER: só consulta. */
export const ROLES = Object.freeze(['ADMIN', 'VIEWER']);

/** Token de sessão de utilizador (distinto do token de agente, que começa por "asv_"). */
export const USER_TOKEN_PATTERN = /^usr_[A-Za-z0-9_-]{43}$/;

/** Os computadores de exemplo (dados SINTÉTICOS) têm sempre este prefixo no hostname. */
export const DEMO_HOSTNAME_PREFIX = 'DEMO-';

export const PASSWORD_LIMITS = Object.freeze({ min: 10, max: 128 });
