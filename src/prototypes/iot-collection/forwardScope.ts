import type { Data, Forward, ForwardScope, Point, Sheet } from './model';

export type ScopeSheet = { sheet: Sheet; points: Point[] };
export type ScopeModule = { name: string; sheets: ScopeSheet[]; points: Point[] };
export type ScopePoint = Point & { sheet: Sheet };

export const endpoint = (f: Pick<Forward, 'host' | 'port'>) => `${f.host}:${f.port}`;

export function scopeTree(d: Data): ScopeModule[] {
  const points = new Map(d.points.map(p => [p.id, p]));
  const modules = new Map<string, ScopeModule>();
  for (const sheet of d.sheets) {
    const list = sheet.rows.map(r => points.get(r.point)).filter((p): p is Point => !!p);
    if (!list.length) continue;
    const m = modules.get(sheet.module) ?? { name: sheet.module, sheets: [], points: [] };
    m.sheets.push({ sheet, points: list });
    m.points.push(...list);
    modules.set(sheet.module, m);
  }
  return [...modules.values()];
}

export function scopePoints(tree: ScopeModule[], scope: ForwardScope): ScopePoint[] {
  const chosen = new Set(scope.points);
  return tree.flatMap(m => {
    const whole = scope.all || scope.modules.includes(m.name);
    return m.sheets.flatMap(({ sheet, points }) =>
      points.filter(p => whole || chosen.has(p.id)).map(p => ({ ...p, sheet })));
  });
}

/** A module whose points are all chosen is stored as a dynamic module range. */
export function toScope(tree: ScopeModule[], chosen: Set<string>): ForwardScope {
  const scope: ForwardScope = { all: false, modules: [], points: [] };
  for (const m of tree) {
    const picked = m.points.filter(p => chosen.has(p.id));
    if (picked.length === m.points.length) scope.modules.push(m.name);
    else scope.points.push(...picked.map(p => p.id));
  }
  return scope;
}

export function scopeText(d: Data, scope: ForwardScope) {
  const list = scopePoints(scopeTree(d), scope);
  if (scope.all) return `全部转发 · ${list.length} 个测点`;
  return `${new Set(list.map(p => p.sheet.module)).size} 个模块 · ${list.length} 个测点`;
}

export function covers(d: Data, f: Forward, sheetId: string, device?: string) {
  if (f.scope.all) return true;
  const sheet = d.sheets.find(s => s.id === sheetId);
  if (!sheet) return false;
  const whole = f.scope.modules.includes(sheet.module);
  const chosen = new Set(f.scope.points);
  return sheet.rows.some(r => (whole || chosen.has(r.point)) &&
    (!device || d.points.find(p => p.id === r.point)?.device === device));
}

export function includes(d: Data, f: Forward, point: string) {
  return d.sheets.some(s => s.rows.some(r => r.point === point) &&
    (f.scope.all || f.scope.modules.includes(s.module) || f.scope.points.includes(point)));
}
