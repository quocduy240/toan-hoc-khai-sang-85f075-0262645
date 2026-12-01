/**
 * Safe UTF-8 BOM CSV Exporter for Vietnamese Excel / Google Sheets compatibility.
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before quoting.
 */

export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  // Prevent CSV formula injection in Excel/Calc
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const needsQuotes = /[",\n\r]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function buildCsvContent<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(c.accessor(row))).join(',')
  );
  // Prepend UTF-8 BOM so Microsoft Excel renders Vietnamese diacritics accurately
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function downloadCsvFile<T>(
  filenamePrefix: string,
  rows: T[],
  columns: CsvColumn<T>[]
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const csv = buildCsvContent(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safePrefix = filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'tks-export';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safePrefix}-${dateStamp}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
