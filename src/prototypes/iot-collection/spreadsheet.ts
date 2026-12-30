/** 点表文件读写：CSV、XLSX、XLS */
export type Grid = string[][];
export type DownloadFormat = 'xlsx' | 'csv';

export const uploadFormats = ['xlsx', 'xls', 'csv'];
export const uploadAccept = uploadFormats.map(f => `.${f}`).join(',');
export const formatLabel = 'XLSX、XLS、CSV';

const encoder = new TextEncoder();
const extOf = (name: string) => name.toLowerCase().split('.').pop() || '';
export const isSupported = (name: string) => name.includes('.') && uploadFormats.includes(extOf(name));

function numberText(n: number) {
  return Number.isFinite(n) ? String(Number(n.toPrecision(15))) : String(n);
}

function put(grid: Grid, row: number, col: number, value: string) {
  (grid[row] ??= [])[col] = value;
}

function normalize(grid: Grid): Grid {
  return Array.from(grid, row => Array.from(row ?? [], v => (v ?? '').trim()));
}

/* ---------- CSV ---------- */
function decodeText(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('gb18030').decode(bytes);
  }
}

function readCsv(text: string): Grid {
  const src = text.replace(/^\ufeff/, '');
  const firstLine = src.split(/\r?\n/, 1)[0];
  const sep = !firstLine.includes(',') && firstLine.includes('\t') ? '\t' : ',';
  const grid: Grid = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); grid.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); grid.push(row); }
  return grid;
}

/* ---------- XLSX 读取 ---------- */
async function inflate(data: Uint8Array) {
  const stream = new Blob([data.slice().buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function unzip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('zip');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map<string, { method: number; size: number; offset: number }>();
  for (let i = 0; i < count; i++) {
    const nameLen = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen));
    files.set(name, { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true) });
    at += 46 + nameLen + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return async (name: string) => {
    const file = files.get(name);
    if (!file) return undefined;
    const start = file.offset + 30 + view.getUint16(file.offset + 26, true) + view.getUint16(file.offset + 28, true);
    const raw = bytes.subarray(start, start + file.size);
    const data = file.method === 0 ? raw : await inflate(raw);
    return new DOMParser().parseFromString(new TextDecoder().decode(data), 'application/xml');
  };
}

const tags = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS('*', name));
const richText = (node: Element) => tags(node, 't')
  .filter(t => t.parentElement?.localName !== 'rPh')
  .map(t => t.textContent || '').join('');

function columnIndex(ref: string) {
  let n = 0;
  for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

async function readXlsx(bytes: Uint8Array): Promise<Grid> {
  const read = unzip(bytes);
  const book = await read('xl/workbook.xml');
  const rels = await read('xl/_rels/workbook.xml.rels');
  if (!book || !rels) throw new Error('xlsx');
  const first = tags(book, 'sheet')[0];
  const rid = first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const target = tags(rels, 'Relationship').find(r => r.getAttribute('Id') === rid)?.getAttribute('Target') || 'worksheets/sheet1.xml';
  const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
  const sheet = await read(path);
  if (!sheet) throw new Error('sheet');
  const shared = await read('xl/sharedStrings.xml');
  const strings = shared ? tags(shared, 'si').map(richText) : [];
  const grid: Grid = [];
  tags(sheet, 'row').forEach((row, ri) => {
    const r = Number(row.getAttribute('r') || ri + 1) - 1;
    let next = 0;
    tags(row, 'c').forEach(c => {
      const ref = c.getAttribute('r');
      const col = ref ? columnIndex(ref) : next;
      next = col + 1;
      const type = c.getAttribute('t');
      const v = tags(c, 'v')[0]?.textContent ?? '';
      const value = type === 's' ? strings[Number(v)] ?? ''
        : type === 'inlineStr' ? richText(c)
        : type === 'b' ? (v === '1' ? 'TRUE' : 'FALSE')
        : type === 'str' || type === 'e' || type === 'd' || v === '' ? v
        : numberText(Number(v));
      if (value !== '') put(grid, r, col, value);
    });
  });
  return grid;
}

/* ---------- XLS（BIFF8）读取 ---------- */
function compoundStream(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = 1 << view.getUint16(30, true);
  const miniSize = 1 << view.getUint16(32, true);
  const sector = (i: number) => bytes.subarray((i + 1) * size, (i + 2) * size);
  const words = (data: Uint8Array) => {
    const d = new DataView(data.buffer, data.byteOffset, data.byteLength);
    return Array.from({ length: data.length >> 2 }, (_, i) => d.getUint32(i * 4, true));
  };
  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) fatSectors.push(view.getUint32(76 + i * 4, true));
  let difat = view.getUint32(68, true);
  for (let n = view.getUint32(72, true); n > 0 && difat < 0xfffffffa; n--) {
    const list = words(sector(difat));
    difat = list.pop()!;
    fatSectors.push(...list);
  }
  const fat = fatSectors.filter(s => s < 0xfffffffa).flatMap(s => words(sector(s)));
  const chain = (start: number, table: number[], get: (i: number) => Uint8Array) => {
    const parts: Uint8Array[] = [];
    for (let i = start; i < 0xfffffffa && parts.length <= table.length; i = table[i]) parts.push(get(i));
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let at = 0;
    parts.forEach(p => { out.set(p, at); at += p.length; });
    return out;
  };
  const dir = chain(view.getUint32(48, true), fat, sector);
  const dv = new DataView(dir.buffer);
  const entries = Array.from({ length: dir.length >> 7 }, (_, i) => {
    const o = i * 128;
    const len = dv.getUint16(o + 64, true);
    return {
      name: new TextDecoder('utf-16le').decode(dir.subarray(o, o + Math.max(0, len - 2))),
      start: dv.getUint32(o + 116, true),
      size: dv.getUint32(o + 120, true),
    };
  });
  const entry = entries.find(e => e.name === 'Workbook' || e.name === 'Book');
  if (!entry) throw new Error('xls');
  if (entry.size >= view.getUint32(56, true)) return chain(entry.start, fat, sector).subarray(0, entry.size);
  const miniFat = words(chain(view.getUint32(60, true), fat, sector));
  const mini = chain(entries[0].start, fat, sector);
  return chain(entry.start, miniFat, i => mini.subarray(i * miniSize, (i + 1) * miniSize)).subarray(0, entry.size);
}

type BiffRecord = { id: number; data: DataView; at: number };

function biffRecords(stream: Uint8Array, from = 0) {
  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const list: BiffRecord[] = [];
  for (let at = from; at + 4 <= stream.length;) {
    const id = view.getUint16(at, true);
    const len = view.getUint16(at + 2, true);
    list.push({ id, at, data: new DataView(stream.buffer, stream.byteOffset + at + 4, len) });
    at += 4 + len;
    if (id === 0x000a) break;
  }
  return list;
}

function chars(d: DataView, at: number, count: number, wide: boolean) {
  let s = '';
  for (let i = 0; i < count; i++) s += String.fromCharCode(wide ? d.getUint16(at + i * 2, true) : d.getUint8(at + i));
  return s;
}

function readSst(parts: DataView[]) {
  let p = 0, at = 8;
  const total = parts[0].getUint32(4, true);
  const ensure = () => { if (at >= parts[p].byteLength) { p++; at = 0; } };
  const u8 = () => { ensure(); return parts[p].getUint8(at++); };
  const u16 = () => u8() | (u8() << 8);
  const u32 = () => (u16() | (u16() << 16)) >>> 0;
  const skip = (n: number) => {
    while (n > 0) {
      ensure();
      const step = Math.min(n, parts[p].byteLength - at);
      at += step; n -= step;
    }
  };
  const out: string[] = [];
  for (let i = 0; i < total; i++) {
    let left = u16();
    const flags = u8();
    const runs = flags & 8 ? u16() : 0;
    const ext = flags & 4 ? u32() : 0;
    let wide = !!(flags & 1);
    let s = '';
    while (left > 0) {
      if (at >= parts[p].byteLength) { p++; wide = !!(parts[p].getUint8(0) & 1); at = 1; }
      const width = wide ? 2 : 1;
      const n = Math.min(left, Math.floor((parts[p].byteLength - at) / width));
      if (!n) throw new Error('sst');
      s += chars(parts[p], at, n, wide);
      at += n * width; left -= n;
    }
    skip(runs * 4 + ext);
    out.push(s);
  }
  return out;
}

function rk(value: number) {
  let n: number;
  if (value & 2) n = value >> 2;
  else {
    const d = new DataView(new ArrayBuffer(8));
    d.setUint32(4, value & 0xfffffffc, true);
    n = d.getFloat64(0, true);
  }
  return value & 1 ? n / 100 : n;
}

function readXls(bytes: Uint8Array): Grid {
  const stream = compoundStream(bytes);
  const globals = biffRecords(stream);
  if (globals[0]?.id !== 0x0809 || globals[0].data.getUint16(0, true) !== 0x0600) throw new Error('biff');
  const bound = globals.find(r => r.id === 0x0085 && r.data.getUint8(5) === 0);
  if (!bound) throw new Error('sheet');
  const sstAt = globals.findIndex(r => r.id === 0x00fc);
  let strings: string[] = [];
  if (sstAt >= 0) {
    const parts = [globals[sstAt].data];
    for (let i = sstAt + 1; globals[i]?.id === 0x003c; i++) parts.push(globals[i].data);
    strings = readSst(parts);
  }
  const grid: Grid = [];
  let pending: [number, number] | undefined;
  for (const { id, data: d } of biffRecords(stream, bound.data.getUint32(0, true))) {
    const cell = (value: string) => put(grid, d.getUint16(0, true), d.getUint16(2, true), value);
    if (id === 0x00fd) cell(strings[d.getUint32(6, true)] ?? '');
    else if (id === 0x0203) cell(numberText(d.getFloat64(6, true)));
    else if (id === 0x027e) cell(numberText(rk(d.getUint32(6, true))));
    else if (id === 0x00bd) {
      const row = d.getUint16(0, true), first = d.getUint16(2, true);
      const n = (d.byteLength - 6) / 6;
      for (let i = 0; i < n; i++) put(grid, row, first + i, numberText(rk(d.getUint32(6 + i * 6, true))));
    } else if (id === 0x0204) cell(chars(d, 9, d.getUint16(6, true), !!(d.getUint8(8) & 1)));
    else if (id === 0x0205) cell(d.getUint8(7) ? '#ERR' : d.getUint8(6) ? 'TRUE' : 'FALSE');
    else if (id === 0x0006) {
      if (d.getUint16(12, true) !== 0xffff) cell(numberText(d.getFloat64(6, true)));
      else if (d.getUint8(6) === 0) pending = [d.getUint16(0, true), d.getUint16(2, true)];
      else if (d.getUint8(6) === 1) cell(d.getUint8(8) ? 'TRUE' : 'FALSE');
    } else if (id === 0x0207 && pending) {
      put(grid, pending[0], pending[1], chars(d, 3, d.getUint16(0, true), !!(d.getUint8(2) & 1)));
      pending = undefined;
    }
  }
  return grid;
}

export async function readSpreadsheet(file: File): Promise<Grid> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return normalize(await readXlsx(bytes));
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return normalize(readXls(bytes));
  if (extOf(file.name) === 'csv') return normalize(readCsv(decodeText(bytes)));
  throw new Error('format');
}

/* ---------- 写出 ---------- */
const crcTable = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (const b of data) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: [string, string][]) {
  const local: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const n = encoder.encode(name), body = encoder.encode(text), crc = crc32(body);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(12, 0x21, true);
    head.setUint32(14, crc, true); head.setUint32(18, body.length, true); head.setUint32(22, body.length, true);
    head.setUint16(26, n.length, true);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true); dir.setUint16(4, 20, true); dir.setUint16(6, 20, true); dir.setUint16(14, 0x21, true);
    dir.setUint32(16, crc, true); dir.setUint32(20, body.length, true); dir.setUint32(24, body.length, true);
    dir.setUint16(28, n.length, true); dir.setUint32(42, offset, true);
    local.push(new Uint8Array(head.buffer), n, body);
    central.push(new Uint8Array(dir.buffer), n);
    offset += 30 + n.length + body.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, central.reduce((s, p) => s + p.length, 0), true); end.setUint32(16, offset, true);
  return new Blob([...local, ...central, end.buffer] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';

function writeXlsx(rows: (string | number)[][]) {
  const cols = rows[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="16" style="1" customWidth="1"/>`).join('');
  const body = rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => {
    const ref = `${String.fromCharCode(65 + c)}${r + 1}`;
    return typeof v === 'number'
      ? `<c r="${ref}" s="0"><v>${v}</v></c>`
      : `<c r="${ref}" t="inlineStr" s="${r ? 1 : 2}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const type = (part: string, kind: string) =>
    `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${kind}+xml"/>`;
  return zip([
    ['[Content_Types].xml', `${decl}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('/xl/workbook.xml', 'sheet.main')}${type('/xl/worksheets/sheet1.xml', 'worksheet')}${type('/xl/styles.xml', 'styles')}</Types>`],
    ['_rels/.rels', `${decl}<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${decl}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="点表" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${decl}<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${decl}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="宋体"/></font><font><b/><sz val="11"/><name val="宋体"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${decl}<worksheet xmlns="${main}"><cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`],
  ]);
}

export function saveSpreadsheet(name: string, rows: (string | number)[][], format: DownloadFormat) {
  const blob = format === 'xlsx' ? writeXlsx(rows) : new Blob(
    ['\ufeff', rows.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n')],
    { type: 'text/csv;charset=utf-8' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
