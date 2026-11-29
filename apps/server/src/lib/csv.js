// CSV para o Excel em português: UTF-8 com BOM, separador ";" e quebras de linha CRLF.
export const CSV_SEPARATOR = ';';
const BOM = '\uFEFF';

/**
 * Uma célula. Texto que começaria por = + - @ (ou tab/CR) é neutralizado com um apóstrofo à frente,
 * para o Excel não o executar como fórmula (nomes de documentos vêm de fora e não são de confiança).
 */
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[;"\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(CSV_SEPARATOR));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}
