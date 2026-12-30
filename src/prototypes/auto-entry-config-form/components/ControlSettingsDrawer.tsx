/**
 * 控制操作配置 · 右侧抽屉
 * 左侧业务列可横滚；右侧四开关列（启用 / 快捷操作 / 必须录入控制原因 / 二次确认）始终固定
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    BUTTON_CATEGORY_OPTIONS,
    BUTTON_NAME_MAX,
    CONTROL_REASON_MAX,
    INTERACTION_OPTIONS,
    OPERATION_CLASSIFICATION,
    REMARK_MAX,
    REQUIRE_REASON_FORCE_CONFIRM_TIP,
    cloneOps,
    createDefaultControlOps,
    getControlLogicOptions,
    isConfirmLockedOff,
    validateEnabledOp,
    type ButtonCategoryValue,
    type ControlOpConfig,
    type DisplayCategoryValue,
    type InteractionValue,
} from '../control-config';
import type { ModuleItem } from '../data';
import { Button, Drawer, Input, Select, Switch, message } from './ui';

function SortInput({
    value,
    onChange,
}: {
    value: number | null;
    onChange: (next: number | null) => void;
}) {
    return (
        <input
            className="ae-input aef-ctrl-sort"
            type="number"
            min={1}
            step={1}
            placeholder="空"
            value={value ?? ''}
            onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                    onChange(null);
                    return;
                }
                const n = Math.floor(Number(raw));
                onChange(Number.isFinite(n) && n >= 1 ? n : null);
            }}
        />
    );
}

export default function ControlSettingsDrawer({
    open,
    module,
    initialOps,
    onClose,
    onSave,
}: {
    open: boolean;
    module: ModuleItem | null;
    initialOps?: ControlOpConfig[] | null;
    onClose: () => void;
    onSave: (ops: ControlOpConfig[]) => void;
}) {
    const [ops, setOps] = useState<ControlOpConfig[]>(() => createDefaultControlOps());
    const initialRef = useRef(initialOps);
    initialRef.current = initialOps;

    useEffect(() => {
        if (!open) return;
        const src = initialRef.current;
        setOps(cloneOps(src && src.length > 0 ? src : createDefaultControlOps()));
    }, [open, module?.id]);

    const rows = useMemo(
        () => [...ops].sort((a, b) => a.defaultOrder - b.defaultOrder),
        [ops],
    );

    const patchOp = (id: string, patch: Partial<ControlOpConfig>) => {
        setOps((list) => list.map((op) => (op.id === id ? { ...op, ...patch } : op)));
    };

    const handleEnable = (op: ControlOpConfig, next: boolean) => {
        if (!next) {
            patchOp(op.id, { enabled: false, quickAction: false });
            return;
        }
        const trial: ControlOpConfig = { ...op, enabled: true };
        const err = validateEnabledOp(trial);
        if (err) {
            message.error(err);
            return;
        }
        patchOp(op.id, { enabled: true });
    };

    const handleQuickAction = (op: ControlOpConfig, next: boolean) => {
        if (!op.enabled) {
            message.warning(`请先启用「${op.pointName}」后再配置快捷操作`);
            return;
        }
        patchOp(op.id, { quickAction: next });
    };

    const handleRequireReason = (op: ControlOpConfig, next: boolean) => {
        if (next) {
            if (isConfirmLockedOff(op.pointType)) {
                patchOp(op.id, { requireReason: true, requireConfirm: false });
                return;
            }
            patchOp(op.id, { requireReason: true, requireConfirm: true });
            return;
        }
        patchOp(op.id, { requireReason: false });
    };

    const handleRequireConfirm = (op: ControlOpConfig, next: boolean) => {
        if (isConfirmLockedOff(op.pointType)) return;
        if (!next && op.requireReason) {
            message.warning(REQUIRE_REASON_FORCE_CONFIRM_TIP);
            return;
        }
        patchOp(op.id, { requireConfirm: next });
    };

    const handleSave = () => {
        for (const op of ops) {
            if (op.buttonName.trim().length > BUTTON_NAME_MAX) {
                message.error(`「${op.pointName}」按钮名称不能超过 ${BUTTON_NAME_MAX} 个字符`);
                return;
            }
            if (op.remark.length > REMARK_MAX) {
                message.error(`「${op.pointName}」备注不能超过 ${REMARK_MAX} 个字符`);
                return;
            }
            if (op.sort != null && (!Number.isInteger(op.sort) || op.sort < 1)) {
                message.error(`「${op.pointName}」排序须为正整数`);
                return;
            }
            const err = validateEnabledOp(op);
            if (err) {
                message.error(err);
                return;
            }
        }
        onSave(cloneOps(ops));
        message.success(`「${module?.name ?? '模块'}」控制操作已保存`);
        onClose();
    };

    if (!module) return null;

    return (
        <Drawer
            open={open}
            title={`控制操作配置 · ${module.name}`}
            onClose={onClose}
            width={1180}
            maskClosable={false}
            bodyClassName="aef-ctrl-drawer-body"
            footer={
                <div className="ae-drawer-actions">
                    <Button onClick={onClose}>取消</Button>
                    <Button variant="primary" onClick={handleSave}>
                        保存
                    </Button>
                </div>
            }
        >
            <div className="aef-ctrl-hint">
                按钮名称默认同控制点名（≤{BUTTON_NAME_MAX} 字）；排序空则用户侧按点表默认序。启用后校验按钮名称 /
                控制逻辑 / 交互必填。末尾四开关列固定右侧。脉冲、遥调二次确认禁用；必须录入原因启用时强制二次确认（最多{' '}
                {CONTROL_REASON_MAX} 字）。交互效果见
                <a
                    className="aef-examples-link"
                    href="/?projectId=make-project-20260902&p=control-ops-examples"
                    target="_blank"
                    rel="noreferrer"
                >
                    控制操作例举
                </a>
                。
            </div>

            <div className="aef-ctrl-split" role="group" aria-label="控制操作配置表">
                <div className="aef-ctrl-main">
                    <table className="ae-table ae-nowrap-table aef-ctrl-table">
                        <thead>
                            <tr>
                                <th className="aef-ctrl-col-idx">序号</th>
                                <th className="aef-ctrl-col-name">
                                    <em className="aef-req">*</em>按钮名称
                                </th>
                                <th className="aef-ctrl-col-sort">排序</th>
                                <th className="aef-ctrl-col-point">控制点名</th>
                                <th className="aef-ctrl-col-code">点编码</th>
                                <th className="aef-ctrl-col-logic">
                                    <em className="aef-req">*</em>控制逻辑
                                </th>
                                <th className="aef-ctrl-col-interact">
                                    <em className="aef-req">*</em>交互
                                </th>
                                <th className="aef-ctrl-col-display">展示分类</th>
                                <th className="aef-ctrl-col-btncat">按钮分类</th>
                                <th className="aef-ctrl-col-remark">备注</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((op, index) => {
                                const logicOptions = getControlLogicOptions(op.pointCode);
                                return (
                                    <tr key={op.id} className="ae-row">
                                        <td className="aef-ctrl-col-idx">{index + 1}</td>
                                        <td className="aef-ctrl-col-name">
                                            <Input
                                                value={op.buttonName}
                                                maxLength={BUTTON_NAME_MAX}
                                                placeholder={op.pointName}
                                                onChange={(v) =>
                                                    patchOp(op.id, {
                                                        buttonName: v.slice(0, BUTTON_NAME_MAX),
                                                    })
                                                }
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-sort">
                                            <SortInput
                                                value={op.sort}
                                                onChange={(sort) => patchOp(op.id, { sort })}
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-point">
                                            <span className="aef-ctrl-readonly">{op.pointName}</span>
                                        </td>
                                        <td className="aef-ctrl-col-code">
                                            <span className="aef-ctrl-code" title={op.pointCode}>
                                                {op.pointCode}
                                            </span>
                                        </td>
                                        <td className="aef-ctrl-col-logic">
                                            <Select
                                                value={op.controlLogic}
                                                options={logicOptions}
                                                placeholder="请选择"
                                                onChange={(v) =>
                                                    patchOp(op.id, { controlLogic: v })
                                                }
                                                style={{ width: 140 }}
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-interact">
                                            <Select
                                                value={op.interaction}
                                                options={INTERACTION_OPTIONS.map((o) => ({
                                                    value: o.value,
                                                    label: o.label,
                                                }))}
                                                onChange={(v) =>
                                                    patchOp(op.id, {
                                                        interaction: v as InteractionValue,
                                                    })
                                                }
                                                style={{ width: 112 }}
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-display">
                                            <Select
                                                value={op.displayCategory}
                                                allowClear
                                                placeholder="请选择"
                                                options={OPERATION_CLASSIFICATION.map((o) => ({
                                                    value: o.value,
                                                    label: o.label,
                                                }))}
                                                onChange={(v) =>
                                                    patchOp(op.id, {
                                                        displayCategory: v as DisplayCategoryValue,
                                                    })
                                                }
                                                style={{ width: 112 }}
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-btncat">
                                            <Select
                                                value={op.buttonCategory}
                                                allowClear
                                                placeholder="请选择"
                                                options={BUTTON_CATEGORY_OPTIONS.map((o) => ({
                                                    value: o.value,
                                                    label: o.label,
                                                }))}
                                                onChange={(v) =>
                                                    patchOp(op.id, {
                                                        buttonCategory: v as ButtonCategoryValue,
                                                    })
                                                }
                                                style={{ width: 112 }}
                                            />
                                        </td>
                                        <td className="aef-ctrl-col-remark">
                                            <Input
                                                value={op.remark}
                                                maxLength={REMARK_MAX}
                                                placeholder="备注"
                                                onChange={(v) =>
                                                    patchOp(op.id, {
                                                        remark: v.slice(0, REMARK_MAX),
                                                    })
                                                }
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div className="aef-ctrl-pin" aria-label="固定开关列">
                    <table className="ae-table aef-ctrl-pin-table">
                        <thead>
                            <tr>
                                <th className="aef-ctrl-pin-col aef-ctrl-pin-enable">
                                    <em className="aef-req">*</em>启用
                                </th>
                                <th className="aef-ctrl-pin-col aef-ctrl-pin-quick">
                                    <em className="aef-req">*</em>快捷操作
                                </th>
                                <th className="aef-ctrl-pin-col aef-ctrl-pin-reason">
                                    <em className="aef-req">*</em>必须录入控制原因
                                </th>
                                <th className="aef-ctrl-pin-col aef-ctrl-pin-confirm">
                                    <em className="aef-req">*</em>二次确认
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((op) => {
                                const confirmLocked = isConfirmLockedOff(op.pointType);
                                return (
                                    <tr key={op.id} className="ae-row">
                                        <td className="aef-ctrl-pin-col aef-ctrl-pin-enable">
                                            <Switch
                                                checked={op.enabled}
                                                checkedChildren="1"
                                                unCheckedChildren="0"
                                                onChange={(v) => handleEnable(op, v)}
                                            />
                                        </td>
                                        <td className="aef-ctrl-pin-col aef-ctrl-pin-quick">
                                            <Switch
                                                checked={op.quickAction}
                                                checkedChildren="1"
                                                unCheckedChildren="0"
                                                disabled={!op.enabled}
                                                onChange={(v) => handleQuickAction(op, v)}
                                            />
                                        </td>
                                        <td className="aef-ctrl-pin-col aef-ctrl-pin-reason">
                                            <Switch
                                                checked={op.requireReason}
                                                checkedChildren="1"
                                                unCheckedChildren="0"
                                                onChange={(v) => handleRequireReason(op, v)}
                                            />
                                        </td>
                                        <td
                                            className="aef-ctrl-pin-col aef-ctrl-pin-confirm"
                                            title={
                                                confirmLocked
                                                    ? '脉冲/遥调类型同步后默认无需二次确认，不可编辑'
                                                    : undefined
                                            }
                                        >
                                            <Switch
                                                checked={op.requireConfirm}
                                                checkedChildren="1"
                                                unCheckedChildren="0"
                                                disabled={confirmLocked}
                                                onChange={(v) => handleRequireConfirm(op, v)}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </Drawer>
    );
}
