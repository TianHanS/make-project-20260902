import type { Mapping, Point, Sheet } from './model';
import { saveSpreadsheet, type DownloadFormat, type Grid } from './spreadsheet';

export const types: Point['type'][] = ['遥信', '遥测', '遥控'];
// 原数据类型：采集端读取的原始格式
export const sourceFormats = ['INT16', 'INT32', 'FLOAT32', 'FLOAT64', 'BOOL', 'STRING', 'INT8', 'INT', 'REAL', 'BYTE'];
// 目标数据类型：转换后写入平台的格式，在原数据类型基础上增加 INT64
export const targetFormats = ['INT64', ...sourceFormats];
export const orders = ['ABCD', 'BADC', 'CDAB', 'DCBA', 'AB', 'BA'];

export type Entry = Mapping & { signal: Point };

export const csvHeader = ['点位编码', '点位名称', '所属设备', '点位类型', '地址', '原类型', '目标类型', '系数', '字节序'];

export const editableFields: { key: keyof Omit<Mapping, 'point'>; label: string }[] = [
  { key: 'address', label: '地址' },
  { key: 'source', label: '原类型' },
  { key: 'target', label: '目标类型' },
  { key: 'factor', label: '系数' },
  { key: 'order', label: '字节序' },
];
export const lockedFields = ['点位编码', '点位名称', '所属设备', '点位类型'];

export const downloadFormats: { value: DownloadFormat; label: string }[] = [
  { value: 'xlsx', label: 'Excel（.xlsx）' },
  { value: 'csv', label: 'CSV（.csv）' },
];

export function download(name: string, rows: (string | number)[][], format: DownloadFormat = 'xlsx') {
  saveSpreadsheet(name, [csvHeader, ...rows], format);
}

export const entryRow = (r: Entry) =>
  [r.point, r.signal.name, r.signal.device, r.signal.type, r.address, r.source, r.target, r.factor, r.order];

export interface FieldDiff { label: string; from: string | number; to: string | number }
export interface RowChange { point: string; name: string; type: Point['type']; diffs: FieldDiff[] }
export interface RowError { line: number; point: string; message: string }
export interface UploadResult {
  total: number;
  changes: RowChange[];
  unchanged: number;
  missing: number;
  errors: RowError[];
  rows: Mapping[];
}

function trimTail(row: string[] = []) {
  const cells = [...row];
  while (cells.length && !cells[cells.length - 1]) cells.pop();
  return cells;
}

/** 解析上传文件：只允许修改当前点表已选测点的映射字段，错误全部收集后统一返回 */
export function parseUpload(grid: Grid, sheet: Sheet, library: Point[]): UploadResult {
  const [head, ...lines] = grid;
  const empty: UploadResult = { total: 0, changes: [], unchanged: 0, missing: 0, errors: [], rows: sheet.rows };
  if (trimTail(head).join() !== csvHeader.join())
    return { ...empty, errors: [{ line: 1, point: '-', message: '表头与下载的点表不一致，请勿增删或改名列' }] };

  const existing = new Map(sheet.rows.map(r => [r.point, r]));
  const byId = new Map(library.map(p => [p.id, p]));
  const seen = new Set<string>();
  const updated = new Map<string, Mapping>();
  const changes: RowChange[] = [];
  const errors: RowError[] = [];
  let total = 0, unchanged = 0;

  lines.forEach((line, i) => {
    const cells = trimTail(line);
    if (!cells.length) return;
    total += 1;
    const lineNo = i + 2;
    const [code, name, device, kind, address, source, target, factor, order] = csvHeader.map((_, c) => cells[c] ?? '');
    const fail = (message: string) => errors.push({ line: lineNo, point: code || '（空）', message });
    if (cells.length > csvHeader.length) return fail('存在多余列，请勿增删列');
    const old = code ? existing.get(code) : undefined;
    if (!old) return fail('不在当前点表已选测点中，禁止自行添加测点');
    if (seen.has(code)) return fail('点位编码重复出现');
    seen.add(code);
    const signal = byId.get(code)!;
    if (signal.name !== name || signal.device !== device || signal.type !== kind)
      return fail('点位名称、所属设备、点位类型为锁定字段，不可修改');
    const problems: string[] = [];
    if (!address) problems.push('地址不能为空');
    if (!sourceFormats.includes(source)) problems.push(`原类型「${source || '空'}」不支持`);
    if (!targetFormats.includes(target)) problems.push(`目标类型「${target || '空'}」不支持`);
    if (!factor || !Number.isFinite(Number(factor))) problems.push('系数须为数字');
    if (!orders.includes(order)) problems.push(`字节序「${order || '空'}」不支持`);
    if (problems.length) return fail(problems.join('；'));

    const next: Mapping = { point: code, address, source, target, factor: Number(factor), order };
    const diffs = editableFields
      .filter(f => String(old[f.key]) !== String(next[f.key]))
      .map(f => ({ label: f.label, from: old[f.key], to: next[f.key] }));
    if (diffs.length) {
      changes.push({ point: code, name: signal.name, type: signal.type, diffs });
      updated.set(code, next);
    } else unchanged += 1;
  });

  return {
    total,
    changes,
    unchanged,
    missing: sheet.rows.filter(r => !seen.has(r.point)).length,
    errors,
    rows: sheet.rows.map(r => updated.get(r.point) ?? r),
  };
}
