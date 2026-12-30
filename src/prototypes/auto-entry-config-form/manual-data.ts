/** 人工入厂登记（MER）· 自动化配置表单 */

import type { ModuleItem, NotifyItem } from './data';
import { MESSAGE_PLACEHOLDERS } from './data';

/** 对应后端参数：字段名即注释中的参数编码 */
export interface ManualEntryConfig {
    /** manual_LED_entered_enable：登记成功 LED 启用，1 启用；0 禁用（默认） */
    ledEnteredEnabled: boolean;
    /** manual_LED_entered：登记成功 LED 推送内容 */
    ledEntered: string;
    /** manual_GB_entered_enable：登记成功广播启用，1 启用；0 禁用（默认） */
    gbEnteredEnabled: boolean;
    /** manual_GB_entered：登记成功广播内容 */
    gbEntered: string;
    /** manual_LED_default_enable：LED 默认设定启用，1 启用；0 禁用（默认） */
    ledDefaultEnabled: boolean;
    /** manual_LED_default：LED 默认设定推送内容 */
    ledDefault: string;
    /** barrier_Auto_up：登记后自动抬杆，0 否（默认）；1 是 */
    barrierAutoUp: boolean;
    /** LED_reset_duration：信息复位时长（秒），默认 30 */
    ledResetDuration: number;
}

export interface ManualEntryModuleConfig {
    moduleId: string;
    values: ManualEntryConfig;
    updatedAt: string;
}

export type ManualTextKey = 'ledEntered' | 'gbEntered' | 'ledDefault';

/** 与 AER / WBM 共用同一套程序变量占位符 */
export const MANUAL_PLACEHOLDERS = MESSAGE_PLACEHOLDERS;

export const MANUAL_LED_DEFAULT_TEXT = '{车牌号} {/n/}已经入厂{/n/}{采样位}';
export const MANUAL_GB_DEFAULT_TEXT = '{车牌号} 已经入厂{采样位}';
export const MANUAL_RESET_DEFAULT_SECONDS = 30;

export function isManualEntryModule(m: Pick<ModuleItem, 'type'>): boolean {
    return m.type === 'MER';
}

export function createDefaultManualConfig(): ManualEntryConfig {
    return {
        ledEnteredEnabled: false,
        ledEntered: MANUAL_LED_DEFAULT_TEXT,
        gbEnteredEnabled: false,
        gbEntered: MANUAL_GB_DEFAULT_TEXT,
        ledDefaultEnabled: false,
        ledDefault: MANUAL_LED_DEFAULT_TEXT,
        barrierAutoUp: false,
        ledResetDuration: MANUAL_RESET_DEFAULT_SECONDS,
    };
}

export function toEnteredNotify(values: ManualEntryConfig): NotifyItem {
    return {
        broadcastEnabled: values.gbEnteredEnabled,
        broadcast: values.gbEntered,
        ledEnabled: values.ledEnteredEnabled,
        led: values.ledEntered,
    };
}

export function toDefaultLedNotify(values: ManualEntryConfig): NotifyItem {
    return {
        broadcastEnabled: false,
        broadcast: '',
        ledEnabled: values.ledDefaultEnabled,
        led: values.ledDefault,
    };
}

export function applyEnteredNotify(
    values: ManualEntryConfig,
    notify: NotifyItem,
): ManualEntryConfig {
    return {
        ...values,
        gbEnteredEnabled: notify.broadcastEnabled,
        gbEntered: notify.broadcast,
        ledEnteredEnabled: notify.ledEnabled,
        ledEntered: notify.led,
    };
}

export function applyDefaultLedNotify(
    values: ManualEntryConfig,
    notify: NotifyItem,
): ManualEntryConfig {
    return {
        ...values,
        ledDefaultEnabled: notify.ledEnabled,
        ledDefault: notify.led,
    };
}

function normalizeManualConfig(raw: unknown): ManualEntryConfig {
    const base = createDefaultManualConfig();
    if (!raw || typeof raw !== 'object') return base;
    const r = raw as Partial<Record<keyof ManualEntryConfig, unknown>>;
    const text = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);
    const duration = Number(r.ledResetDuration);
    return {
        ledEnteredEnabled: r.ledEnteredEnabled === true,
        ledEntered: text(r.ledEntered, base.ledEntered),
        gbEnteredEnabled: r.gbEnteredEnabled === true,
        gbEntered: text(r.gbEntered, base.gbEntered),
        ledDefaultEnabled: r.ledDefaultEnabled === true,
        ledDefault: text(r.ledDefault, base.ledDefault),
        barrierAutoUp: r.barrierAutoUp === true,
        ledResetDuration:
            Number.isInteger(duration) && duration > 0 ? duration : base.ledResetDuration,
    };
}

const STORAGE_KEY = 'aef-manual-entry-configs-v1';

export function loadManualConfigs(): Record<string, ManualEntryModuleConfig> {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as Record<string, Partial<ManualEntryModuleConfig>>;
        const out: Record<string, ManualEntryModuleConfig> = {};
        Object.entries(parsed).forEach(([moduleId, cfg]) => {
            if (!cfg || typeof cfg !== 'object') return;
            // 旧 mock 键 m-ve1 迁移到 m-mer1
            const nextId = moduleId === 'm-ve1' ? 'm-mer1' : moduleId;
            out[nextId] = {
                moduleId: nextId,
                values: normalizeManualConfig(cfg.values),
                updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : '',
            };
        });
        return out;
    } catch {
        return {};
    }
}

export function saveManualConfigs(map: Record<string, ManualEntryModuleConfig>) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function hasManualSavedConfig(cfg?: ManualEntryModuleConfig | null): boolean {
    return !!cfg?.values;
}
