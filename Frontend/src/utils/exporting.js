import { api } from '../api/client.js';
import { APP_NAME } from '../config/app.js';
import { dayFromNow, describe, formatDate, formatDay, formatMoney, formatQuantity, titleCase } from './format.js';

const PAGE = 100; // the most the API returns at once
const MAX_ROWS = 5000;

/** Every row that matches the filters, not only the page on screen. */
export async function fetchAllRows(endpoint, filters = {}) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const { data: body } = await api.get(endpoint, { params: { ...filters, page, per_page: PAGE } });
    rows.push(...body.data);
    if (!body.meta || page >= body.meta.pages) return rows;
    if (rows.length >= MAX_ROWS) throw new Error(`There are more than ${MAX_ROWS} records. Use the filters to export fewer.`);
  }
}

function asText({ type }, value, row) {
  if (type === 'boolean') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '';
  if (type === 'date') return formatDate(value);
  if (type === 'day') return formatDay(value);
  if (type === 'money') return formatMoney(value);
  if (type === 'quantity') return formatQuantity(value, row.unit);
  if (type === 'label' || type === 'status') return titleCase(value);
  if (type === 'details') return describe(value);
  return String(value);
}

/** Real numbers and dates, so sums and sorting work in Excel. */
function asCell(column, value, row) {
  if (value !== null && value !== undefined && value !== '') {
    if (column.type === 'money') return { value: Number(value), type: Number, format: '#,##0.00' };
    if (column.type === 'quantity') return { value: Number(value), type: Number, format: `#,##0.### "${row.unit}"` };
    if (column.type === 'day') return { value: new Date(value), type: Date, format: 'dd mmm yyyy' };
  }
  return { value: asText(column, value, row), type: String };
}

const printable = (columns) => columns.filter((column) => column.type !== 'photo');
const fileName = (name) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${dayFromNow()}`;

/**
 * A report is { title, facts: [[label, value]], tables: [{ heading, columns, rows }] }.
 * Columns are the same definitions that DataTable uses.
 */
export async function downloadPdf({ title, facts = [], tables }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  // The built-in PDF fonts have no rupee sign or special spaces.
  const plain = (text) => String(text ?? '').replaceAll('₹', 'Rs. ').replace(/[\u00a0\u202f]/g, ' ').replaceAll('—', '-');
  const wide = tables.some((table) => printable(table.columns).length > 6);
  const doc = new jsPDF({ orientation: wide ? 'landscape' : 'portrait' });
  doc.setFontSize(16).text(plain(title), 14, 17);
  doc.setFontSize(9).setTextColor(90).text(`${APP_NAME} · ${plain(formatDate(new Date()))}`, 14, 23);
  const shared = { margin: { left: 14, right: 14, bottom: 16 }, styles: { fontSize: 8.5, cellPadding: 2, overflow: 'linebreak' } };
  let top = 29;
  if (facts.length) {
    autoTable(doc, { ...shared, startY: top, theme: 'plain', body: facts.map((row) => row.map(plain)), columnStyles: { 0: { cellWidth: 46, textColor: 90 } } });
    top = doc.lastAutoTable.finalY + 8;
  }
  for (const { heading, columns, rows } of tables) {
    const shown = printable(columns);
    if (heading) {
      if (top > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); top = 20; }
      doc.setFontSize(11).setTextColor(30).text(plain(heading), 14, top);
      top += 3;
    }
    const numeric = Object.fromEntries(shown.map((c, i) => [i, c]).filter(([, c]) => ['money', 'quantity'].includes(c.type)).map(([i]) => [i, { halign: 'right' }]));
    autoTable(doc, {
      ...shared, startY: top, theme: 'grid', headStyles: { fillColor: [29, 92, 135] }, columnStyles: numeric,
      head: [shown.map((c, i) => ({ content: plain(c.label), styles: numeric[i] || {} }))],
      body: rows.length ? rows.map((row) => shown.map((c) => plain(asText(c, row[c.key], row)))) : [[{ content: 'No records', colSpan: shown.length }]],
    });
    top = doc.lastAutoTable.finalY + 9;
  }
  const pages = doc.getNumberOfPages();
  const { width, height } = { width: doc.internal.pageSize.getWidth(), height: doc.internal.pageSize.getHeight() };
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8).setTextColor(120).text(`Page ${page} of ${pages}`, width - 14, height - 8, { align: 'right' });
  }
  doc.save(`${fileName(title)}.pdf`);
}

export async function downloadExcel({ title, facts = [], tables }) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const bold = (value) => ({ value, type: String, fontWeight: 'bold' });
  const data = [[bold(title)], [{ value: `${APP_NAME}, ${formatDate(new Date())}`, type: String }], []];
  facts.forEach(([label, value]) => data.push([bold(label), { value: String(value ?? ''), type: String }]));
  if (facts.length) data.push([]);
  const widths = [];
  for (const { heading, columns, rows } of tables) {
    const shown = printable(columns);
    if (heading) data.push([bold(heading)]);
    data.push(shown.map((c) => ({ ...bold(c.label), backgroundColor: '#e4eef5' })));
    rows.forEach((row) => data.push(shown.map((c) => asCell(c, row[c.key], row))));
    data.push([]);
    shown.forEach((c, i) => {
      const longest = Math.max(c.label.length, ...rows.slice(0, 200).map((row) => asText(c, row[c.key], row).length));
      widths[i] = Math.max(widths[i] || 12, Math.min(longest + 3, 50));
    });
  }
  await writeExcelFile(data, { columns: widths.map((width) => ({ width })), sheet: title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) }).toFile(`${fileName(title)}.xlsx`);
}
