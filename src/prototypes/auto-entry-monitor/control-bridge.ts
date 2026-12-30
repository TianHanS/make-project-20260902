/**
 * 从自动化配置「控制设置」读取模块控制操作（共用 localStorage）
 */
import { type ControlAction } from './data';

const STORAGE_KEY = 'aef-module-control-configs-v3';
const LEGACY_KEYS = [
  'aef-module-control-configs-v2',
  'aef-module-control-configs-v1',
];

/** 监测入厂点 → 自动化配置模块 id */
export const GATE_TO_MODULE: Record<string, string> = {
  'gate-1': 'm-aer9',
  'gate-2': 'm-aer2',
  'gate-3': 'm-aer10',
  'gate-4': 'm-aer4',
};

type StoredOp = {
  id: string;
  buttonName: string;
  sort?: number | null;
  defaultOrder?: number;
  pointName: string;
  pointCode: string;
  kind: ControlAction['kind'];
  enabled: boolean;
  requireReason: boolean;
  requireConfirm: boolean;
};

type StoredModule = {
  moduleId: string;
  ops: StoredOp[];
};

const FALLBACK_OPS: ControlAction[] = [
  {
    id: 'op-barrier-up',
    label: '升道闸',
    kind: 'raise',
    pointCode: 'YKBarrierGateUp',
    requireReason: false,
    requireConfirm: false,
  },
  {
    id: 'op-barrier-down',
    label: '落道闸',
    kind: 'lower',
    pointCode: 'YKBarrierGateDown',
    requireReason: false,
    requireConfirm: false,
  },
];

function mapOp(op: StoredOp): ControlAction {
  const requireReason = Boolean(op.requireReason);
  return {
    id: op.id,
    label: op.buttonName || op.pointName,
    kind: op.kind || 'custom',
    pointCode: op.pointCode,
    requireReason,
    requireConfirm: requireReason || Boolean(op.requireConfirm),
  };
}

function sortOps(ops: StoredOp[]): StoredOp[] {
  return [...ops].sort((a, b) => {
    const aKey = a.sort != null && a.sort >= 1 ? a.sort : (a.defaultOrder ?? 0) + 10000;
    const bKey = b.sort != null && b.sort >= 1 ? b.sort : (b.defaultOrder ?? 0) + 10000;
    if (aKey !== bKey) return aKey - bKey;
    return (a.defaultOrder ?? 0) - (b.defaultOrder ?? 0);
  });
}

function readRaw(): string | null {
  const current = localStorage.getItem(STORAGE_KEY);
  if (current) return current;
  for (const key of LEGACY_KEYS) {
    const legacy = localStorage.getItem(key);
    if (legacy) return legacy;
  }
  return null;
}

/** 进入监测页一次性加载：仅启用项；有排序优先，否则点表默认序 */
export function loadControlActionsForGate(gateId: string): ControlAction[] {
  const moduleId = GATE_TO_MODULE[gateId];
  if (!moduleId) return [...FALLBACK_OPS];

  try {
    const raw = readRaw();
    if (!raw) return [...FALLBACK_OPS];
    const map = JSON.parse(raw) as Record<string, StoredModule>;
    const ops = map?.[moduleId]?.ops;
    if (!Array.isArray(ops) || ops.length === 0) return [...FALLBACK_OPS];
    return sortOps(ops.filter((op) => op.enabled)).map(mapOp);
  } catch {
    return [...FALLBACK_OPS];
  }
}
