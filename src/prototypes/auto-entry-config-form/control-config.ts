/**
 * 模块控制操作配置 · 数据模型与持久化
 * 供自动化配置「控制设置」抽屉与监测页共用（localStorage）
 */

export const CONTROL_CONFIG_STORAGE_KEY = 'aef-module-control-configs-v3';

/** 控制点类型：脉冲 / 遥调 时二次确认前端禁用并固定为 0 */
export type ControlPointType = 'pulse' | 'setpoint' | 'remote' | 'other';

/**
 * 控制逻辑字典：与控制点编码对应（单选）
 * 原型用 mock；实际由后端按点编码下发
 */
export const CONTROL_LOGIC_DICT_BY_POINT: Record<string, Array<{ value: string; label: string }>> = {
    YKRecognizeAgain: [
        { value: 'capture-once', label: '立即抓拍' },
        { value: 'capture-retry', label: '识别失败后补拍' },
    ],
    YKBarrierGateUp: [
        { value: 'raise-safe', label: '安全抬杆' },
        { value: 'raise-force', label: '强制抬杆' },
        { value: 'raise-idle', label: '空闲抬杆' },
    ],
    YKBarrierGateDown: [
        { value: 'lower-safe', label: '安全落杆' },
        { value: 'lower-force', label: '强制落杆' },
        { value: 'lower-after-pass', label: '通行后落杆' },
    ],
};

export const CONTROL_LOGIC_DICT_FALLBACK = [
    { value: 'always', label: '无条件执行' },
    { value: 'online', label: '设备在线执行' },
];

export function getControlLogicOptions(pointCode: string) {
    return CONTROL_LOGIC_DICT_BY_POINT[pointCode] ?? CONTROL_LOGIC_DICT_FALLBACK;
}

/** 交互：单次点击、长按、文本输入、下拉单选 */
export const INTERACTION_OPTIONS = [
    { value: 'single-click', label: '单次点击' },
    { value: 'long-press', label: '长按' },
    { value: 'text-input', label: '文本输入' },
    { value: 'select-dropdown', label: '下拉单选' },
] as const;

/** 展示分类 · 字典 OPERATION_CLASSIFICATION */
export const OPERATION_CLASSIFICATION = [
    { value: 'default', label: '默认' },
    { value: 'quick-zone', label: '快捷操作区' },
    { value: 'advanced', label: '高级' },
    { value: 'device', label: '设备控制' },
] as const;

/** 按钮分类字典 */
export const BUTTON_CATEGORY_OPTIONS = [
    { value: 'monitor', label: '监测操作' },
    { value: 'barrier', label: '道闸控制' },
    { value: 'capture', label: '识别抓拍' },
    { value: 'other', label: '其他' },
] as const;

export type InteractionValue = (typeof INTERACTION_OPTIONS)[number]['value'];
export type DisplayCategoryValue = (typeof OPERATION_CLASSIFICATION)[number]['value'] | '';
export type ButtonCategoryValue = (typeof BUTTON_CATEGORY_OPTIONS)[number]['value'] | '';

export const BUTTON_NAME_MAX = 5;
export const REMARK_MAX = 15;
export const CONTROL_REASON_MAX = 20;

export const REQUIRE_REASON_FORCE_CONFIRM_TIP =
    '此控制操作必须录入控制原因，二次确认无法禁用！请先取消操作必须录入控制原因配置。';

/** 点表预置控制点 */
export interface ControlPointPreset {
    id: string;
    pointName: string;
    pointCode: string;
    pointType: ControlPointType;
    kind: 'snapshot' | 'raise' | 'lower' | 'custom';
    /** 点表同步顺序，未配排序时用户侧按此展示 */
    defaultOrder: number;
}

export interface ControlOpConfig {
    id: string;
    /** 按钮名称：默认=控制点名，可编辑，≤5 字 */
    buttonName: string;
    /** 排序：默认为空；正整数；有值则用户侧优先按此排序 */
    sort: number | null;
    pointName: string;
    pointCode: string;
    pointType: ControlPointType;
    kind: ControlPointPreset['kind'];
    defaultOrder: number;
    /** 控制逻辑：单选，必选（启用时校验） */
    controlLogic: string;
    /** 交互：必选，默认单次点击 */
    interaction: InteractionValue;
    /** 展示分类：非必选 · OPERATION_CLASSIFICATION */
    displayCategory: DisplayCategoryValue;
    /** 按钮分类：非必填 */
    buttonCategory: ButtonCategoryValue;
    /** 备注：≤15 */
    remark: string;
    /** 启用：0 默认 / 1 启用 */
    enabled: boolean;
    /** 快捷操作：仅启用时可改 */
    quickAction: boolean;
    /** 必须录入控制原因：默认关；启用时连带强制二次确认（脉冲/遥调除外） */
    requireReason: boolean;
    /** 二次确认：默认关；脉冲/遥调禁用且固定 0 */
    requireConfirm: boolean;
}

export interface ModuleControlConfig {
    moduleId: string;
    ops: ControlOpConfig[];
    updatedAt: string;
}

export const CONTROL_POINT_PRESETS: ControlPointPreset[] = [
    {
        id: 'op-snapshot',
        pointName: '抓拍',
        pointCode: 'YKRecognizeAgain',
        pointType: 'pulse',
        kind: 'snapshot',
        defaultOrder: 1,
    },
    {
        id: 'op-barrier-up',
        pointName: '升道闸',
        pointCode: 'YKBarrierGateUp',
        pointType: 'remote',
        kind: 'raise',
        defaultOrder: 2,
    },
    {
        id: 'op-barrier-down',
        pointName: '落道闸',
        pointCode: 'YKBarrierGateDown',
        pointType: 'remote',
        kind: 'lower',
        defaultOrder: 3,
    },
];

/** 脉冲、遥调：二次确认不可编辑，固定不启用 */
export function isConfirmLockedOff(pointType: ControlPointType): boolean {
    return pointType === 'pulse' || pointType === 'setpoint';
}

export function resolveRequireConfirm(
    pointType: ControlPointType,
    requireReason: boolean,
    requireConfirm: boolean,
): boolean {
    if (isConfirmLockedOff(pointType)) return false;
    if (requireReason) return true;
    return Boolean(requireConfirm);
}

function parseSort(raw: unknown): number | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const n = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(n) || n < 1) return null;
    return Math.floor(n);
}

function normalizeOp(raw: Partial<ControlOpConfig> & { id: string; controlLogics?: string[] }): ControlOpConfig {
    const preset = CONTROL_POINT_PRESETS.find((p) => p.id === raw.id);
    const pointCode = raw.pointCode ?? preset?.pointCode ?? '';
    const pointType = raw.pointType ?? preset?.pointType ?? 'other';
    const logicOptions = getControlLogicOptions(pointCode);
    const legacyLogic =
        Array.isArray(raw.controlLogics) && raw.controlLogics[0] ? raw.controlLogics[0] : '';
    const controlLogic =
        raw.controlLogic && logicOptions.some((o) => o.value === raw.controlLogic)
            ? raw.controlLogic
            : logicOptions.some((o) => o.value === legacyLogic)
              ? legacyLogic
              : logicOptions[0]?.value ?? '';

    const requireReason = Boolean(raw.requireReason);
    const requireConfirm = resolveRequireConfirm(
        pointType,
        requireReason,
        Boolean(raw.requireConfirm),
    );
    const enabled = Boolean(raw.enabled);

    return {
        id: raw.id,
        buttonName: (raw.buttonName ?? preset?.pointName ?? '').slice(0, BUTTON_NAME_MAX),
        sort: parseSort(raw.sort),
        pointName: raw.pointName ?? preset?.pointName ?? '',
        pointCode,
        pointType,
        kind: raw.kind ?? preset?.kind ?? 'custom',
        defaultOrder: raw.defaultOrder ?? preset?.defaultOrder ?? 0,
        controlLogic,
        interaction: (raw.interaction as InteractionValue) || 'single-click',
        displayCategory: (raw.displayCategory as DisplayCategoryValue) ?? '',
        buttonCategory: (raw.buttonCategory as ButtonCategoryValue) ?? '',
        remark: (raw.remark ?? '').slice(0, REMARK_MAX),
        enabled,
        quickAction: enabled ? Boolean(raw.quickAction) : false,
        requireReason,
        requireConfirm,
    };
}

export function createDefaultControlOps(): ControlOpConfig[] {
    return CONTROL_POINT_PRESETS.map((preset) =>
        normalizeOp({
            id: preset.id,
            buttonName: preset.pointName,
            sort: null,
            pointName: preset.pointName,
            pointCode: preset.pointCode,
            pointType: preset.pointType,
            kind: preset.kind,
            defaultOrder: preset.defaultOrder,
            controlLogic: getControlLogicOptions(preset.pointCode)[0]?.value ?? '',
            interaction: 'single-click',
            displayCategory: '',
            buttonCategory: '',
            remark: '',
            enabled: false,
            quickAction: false,
            requireReason: false,
            requireConfirm: false,
        }),
    );
}

function readStorageMap(key: string): Record<string, ModuleControlConfig> | null {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Record<string, ModuleControlConfig>;
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

export function loadControlConfigs(): Record<string, ModuleControlConfig> {
    const parsed =
        readStorageMap(CONTROL_CONFIG_STORAGE_KEY) ??
        readStorageMap('aef-module-control-configs-v2') ??
        readStorageMap('aef-module-control-configs-v1') ??
        {};
    const normalized: Record<string, ModuleControlConfig> = {};
    for (const [id, cfg] of Object.entries(parsed)) {
        normalized[id] = {
            moduleId: cfg.moduleId ?? id,
            updatedAt: cfg.updatedAt ?? new Date().toISOString(),
            ops: (cfg.ops ?? []).map((op) => normalizeOp(op as ControlOpConfig)),
        };
    }
    return normalized;
}

export function saveControlConfigs(map: Record<string, ModuleControlConfig>) {
    localStorage.setItem(CONTROL_CONFIG_STORAGE_KEY, JSON.stringify(map));
}

export function getModuleControlOps(
    moduleId: string,
    map?: Record<string, ModuleControlConfig>,
): ControlOpConfig[] {
    const source = map ?? loadControlConfigs();
    const saved = source[moduleId]?.ops;
    if (saved && saved.length > 0) return cloneOps(saved.map((op) => normalizeOp(op)));
    return createDefaultControlOps();
}

/** 用户侧：仅启用项；有排序优先按排序，否则按点表默认顺序 */
export function getEnabledControlOpsSorted(ops: ControlOpConfig[]): ControlOpConfig[] {
    return [...ops]
        .filter((op) => op.enabled)
        .sort((a, b) => {
            const aKey = a.sort ?? a.defaultOrder + 10000;
            const bKey = b.sort ?? b.defaultOrder + 10000;
            if (aKey !== bKey) return aKey - bKey;
            return a.defaultOrder - b.defaultOrder;
        });
}

export function cloneOps(ops: ControlOpConfig[]): ControlOpConfig[] {
    return ops.map((op) => ({ ...op }));
}

/** 启用态必填校验；返回错误文案，通过则 null */
export function validateEnabledOp(op: ControlOpConfig): string | null {
    if (!op.enabled) return null;
    const name = op.buttonName.trim();
    if (!name) return `「${op.pointName}」启用时按钮名称必填`;
    if (name.length > BUTTON_NAME_MAX) {
        return `「${op.pointName}」按钮名称不能超过 ${BUTTON_NAME_MAX} 个字符`;
    }
    if (!op.controlLogic) return `「${op.pointName}」启用时控制逻辑必选`;
    if (!op.interaction) return `「${op.pointName}」启用时交互必选`;
    if (op.remark.length > REMARK_MAX) {
        return `「${op.pointName}」备注不能超过 ${REMARK_MAX} 个字符`;
    }
    if (op.sort != null && (!Number.isInteger(op.sort) || op.sort < 1)) {
        return `「${op.pointName}」排序须为正整数`;
    }
    if (!isConfirmLockedOff(op.pointType) && op.requireReason && !op.requireConfirm) {
        return `「${op.pointName}」已启用必须录入控制原因，请保持二次确认开启`;
    }
    return null;
}
