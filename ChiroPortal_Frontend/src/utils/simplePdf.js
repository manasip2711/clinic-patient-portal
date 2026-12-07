/* A very small PDF maker for plain text forms (no extra package needed).
   makePdf({ title, lines }) returns a Blob of a US Letter PDF.
   lines: [{ text, bold?, size?, gap? }]  - each one is a paragraph; long text wraps onto new lines and new pages.
   Uses the PDF built-in Helvetica font, so only plain Western characters are supported
   (curly quotes and dashes are converted; anything else becomes "?"). */

const PAGE_W = 612;      // 8.5 in x 72
const PAGE_H = 792;      // 11 in x 72
const MARGIN = 64;

// Characters outside plain ASCII that Helvetica (WinAnsi) can print, and their codes
const WIN_ANSI = { '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '©': 0xa9, '·': 0xb7, 'é': 0xe9, ' ': 0x20 };
const toWinAnsi = (text) => [...text].map((ch) => {
  const code = ch.charCodeAt(0);
  if (code >= 32 && code < 127) return ch;
  if (WIN_ANSI[ch]) return String.fromCharCode(WIN_ANSI[ch]);
  if (ch === '☐') return '[  ]';
  if (ch === '☑' || ch === '✓') return '[X]';
  return '?';
}).join('');

// Rough Helvetica letter widths (in 1/1000 of the font size), good enough to wrap lines
const width = (text, size, bold) => {
  let units = 0;
  for (const ch of text) {
    if (ch === ' ') units += 278;
    else if ('il.,:;\'!|Ijtf'.includes(ch)) units += 278;
    else if ('r()-[]'.includes(ch)) units += 333;
    else if ('mwMW'.includes(ch)) units += 870;
    else if (ch >= 'A' && ch <= 'Z') units += 690;
    else if (ch >= '0' && ch <= '9') units += 556;
    else units += 556;
  }
  return (units * size * (bold ? 1.06 : 1)) / 1000;
};

const wrap = (text, size, bold, maxWidth) => {
  const out = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (width(next, size, bold) <= maxWidth || !line) line = next;
    else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out.length ? out : [''];
};

const escapePdf = (text) => text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

export const makePdf = ({ title, lines }) => {
  // 1. Lay the words out on pages
  const pages = [[]];
  let y = PAGE_H - MARGIN;
  const put = (text, size, bold) => {
    if (y - size * 1.35 < MARGIN) { pages.push([]); y = PAGE_H - MARGIN; }
    y -= size * 1.35;
    pages[pages.length - 1].push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${MARGIN} ${y.toFixed(1)} Td (${escapePdf(toWinAnsi(text))}) Tj ET`);
  };
  [{ text: title, bold: true, size: 16, gap: 10 }, ...lines].forEach(({ text, bold = false, size = 11.5, gap = 7 }) => {
    wrap(toWinAnsi(text), size, bold, PAGE_W - MARGIN * 2).forEach((part) => put(part, size, bold));
    y -= gap;
  });

  // 2. Write the PDF objects: 1 catalog, 2 page list, 3-4 fonts, then a page + its contents for each page
  const objects = [];
  const pageIds = pages.map((_, i) => 5 + i * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pages.forEach((ops, i) => {
    const pageNo = `BT /F1 9 Tf ${PAGE_W - MARGIN - 60} ${MARGIN / 2} Td (Page ${i + 1} of ${pages.length}) Tj ET`;
    const stream = [...ops, pageNo].join('\n');
    objects[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`;
    objects[pageIds[i] + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  // Every character above is one byte (WinAnsi), so the string length is the byte length
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
};
