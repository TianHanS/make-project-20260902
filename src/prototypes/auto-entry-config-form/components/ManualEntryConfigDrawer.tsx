import React, { useEffect, useRef, useState } from 'react';
import type { ModuleItem, NotifyItem } from '../data';
import {
    MANUAL_PLACEHOLDERS,
    ManualEntryConfig,
    applyDefaultLedNotify,
    applyEnteredNotify,
    createDefaultManualConfig,
    toDefaultLedNotify,
    toEnteredNotify,
} from '../manual-data';
import { NotifyTextInput } from './FlowDialogs';
import { Button, Checkbox, Drawer, Field, Switch, message } from './ui';

type FocusTarget = { cardKey: 'entered' | 'defaultLed'; field: 'broadcast' | 'led' };
type ErrorKey = 'ledEntered' | 'gbEntered' | 'ledDefault' | 'ledResetDuration';

function renderTestContent(template: string): string {
    return template
        .replace(/\{\/n\/\}/g, '\n')
        .replace(/\{[^{}]+\}/g, '— —')
        .trim();
}

/** 人工入厂登记（MER）· 自动化配置：消息通知卡片 + 登记后联动 */
export function ManualEntryConfigDrawer({
    open,
    module,
    initial,
    onClose,
    onSave,
}: {
    open: boolean;
    module: ModuleItem | null;
    initial: ManualEntryConfig | null;
    onClose: () => void;
    onSave: (values: ManualEntryConfig) => void;
}) {
    const [values, setValues] = useState<ManualEntryConfig>(createDefaultManualConfig);
    const [durationText, setDurationText] = useState('');
    const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
    const [focusKey, setFocusKey] = useState<string | null>(null);
    const focusRef = useRef<{ target: FocusTarget; el: HTMLInputElement } | null>(null);
    const initialRef = useRef(initial);
    initialRef.current = initial;

    useEffect(() => {
        if (!open) return;
        const next = initialRef.current ? { ...initialRef.current } : createDefaultManualConfig();
        setValues(next);
        setDurationText(String(next.ledResetDuration));
        setErrors({});
        setFocusKey(null);
        focusRef.current = null;
    }, [open, module?.id]);

    if (!module) return null;

    const entered = toEnteredNotify(values);
    const defaultLed = toDefaultLedNotify(values);

    const clearError = (key: ErrorKey) =>
        setErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });

    const patchEntered = (notify: NotifyItem) => {
        setValues((prev) => applyEnteredNotify(prev, notify));
        if (!notify.ledEnabled || notify.led.trim()) clearError('ledEntered');
        if (!notify.broadcastEnabled || notify.broadcast.trim()) clearError('gbEntered');
    };

    const patchDefaultLed = (notify: NotifyItem) => {
        setValues((prev) => applyDefaultLedNotify(prev, notify));
        if (!notify.ledEnabled || notify.led.trim()) clearError('ledDefault');
    };

    const insertToken = (token: string) => {
        const cur = focusRef.current;
        if (!cur) return;
        const notify = cur.target.cardKey === 'entered' ? entered : defaultLed;
        const field = cur.target.field;
        if (cur.target.cardKey === 'defaultLed' && field === 'broadcast') return;
        const enabled = field === 'broadcast' ? notify.broadcastEnabled : notify.ledEnabled;
        if (!enabled) return;
        const text = notify[field];
        const start = cur.el.selectionStart ?? text.length;
        const end = cur.el.selectionEnd ?? text.length;
        const nextText = text.slice(0, start) + token + text.slice(end);
        const nextNotify = { ...notify, [field]: nextText };
        if (cur.target.cardKey === 'entered') patchEntered(nextNotify);
        else patchDefaultLed(nextNotify);
        const caret = start + token.length;
        const el = cur.el;
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(caret, caret);
        });
    };

    const sendTest = (title: string, notify: NotifyItem, ledOnly = false) => {
        const broadcastEnabled = !ledOnly && notify.broadcastEnabled;
        const ledEnabled = notify.ledEnabled;
        if (!broadcastEnabled && !ledEnabled) {
            message.warning('请先启用广播或 LED 后再发送测试');
            return;
        }
        const parts: string[] = [];
        let pushed = 0;
        if (!ledOnly) {
            if (broadcastEnabled) {
                const text = notify.broadcast.trim() ? renderTestContent(notify.broadcast) : '';
                if (text) {
                    parts.push(`广播「${text}」`);
                    pushed += 1;
                } else {
                    parts.push('广播（内容为空，已跳过）');
                }
            } else {
                parts.push('广播（未启用）');
            }
        }
        if (ledEnabled) {
            const text = notify.led.trim() ? renderTestContent(notify.led) : '';
            if (text) {
                parts.push(`LED「${text}」`);
                pushed += 1;
            } else {
                parts.push('LED（内容为空，已跳过）');
            }
        } else {
            parts.push('LED（未启用）');
        }
        if (pushed === 0) {
            message.warning('已启用通道内容均为空，未推送');
            return;
        }
        message.success(
            `已下发「${title}」测试至对应设备（变量以 — — 占位）：${parts.join('；')}`,
        );
    };

    const handleSave = () => {
        const nextErrors: Partial<Record<ErrorKey, string>> = {};
        if (values.ledEnteredEnabled && !values.ledEntered.trim()) {
            nextErrors.ledEntered = '请填写登记成功 LED 推送内容';
        }
        if (values.gbEnteredEnabled && !values.gbEntered.trim()) {
            nextErrors.gbEntered = '请填写登记成功广播内容';
        }
        if (values.ledDefaultEnabled && !values.ledDefault.trim()) {
            nextErrors.ledDefault = '请填写 LED 默认设定推送内容';
        }
        const duration = Number(durationText);
        if (!durationText) {
            nextErrors.ledResetDuration = '请填写信息复位时长';
        } else if (!Number.isInteger(duration) || duration <= 0) {
            nextErrors.ledResetDuration = '信息复位时长须为大于 0 的整数';
        }
        setErrors(nextErrors);
        const first = Object.values(nextErrors)[0];
        if (first) {
            message.error(first);
            return;
        }
        onSave({ ...values, ledResetDuration: duration });
        message.success('自动化配置已保存');
        onClose();
    };

    const renderChannel = (
        cardKey: FocusTarget['cardKey'],
        field: 'broadcast' | 'led',
        notify: NotifyItem,
        onChange: (next: NotifyItem) => void,
        error?: string,
    ) => {
        const enabled = field === 'broadcast' ? notify.broadcastEnabled : notify.ledEnabled;
        const off = !enabled;
        return (
            <div
                className={`ae-msg-channel${
                    focusKey === `${cardKey}:${field}` ? ' is-focus' : ''
                }${off ? ' is-off' : ''}`}
            >
                <Checkbox
                    checked={enabled}
                    onChange={(checked) =>
                        onChange({
                            ...notify,
                            [field === 'broadcast' ? 'broadcastEnabled' : 'ledEnabled']: checked,
                        })
                    }
                >
                    {field === 'broadcast' ? '广播' : 'LED'}
                </Checkbox>
                <NotifyTextInput
                    id={`aef-manual-${cardKey}-${field}`}
                    className={error ? 'is-error' : ''}
                    value={notify[field]}
                    disabled={off}
                    placeholder={field === 'broadcast' ? '广播内容' : 'LED 推送内容'}
                    onFocusField={(el) => {
                        focusRef.current = { target: { cardKey, field }, el };
                        setFocusKey(`${cardKey}:${field}`);
                    }}
                    onChange={(text) => onChange({ ...notify, [field]: text })}
                />
            </div>
        );
    };

    return (
        <Drawer
            open={open}
            title={`自动化配置 · ${module.name}`}
            onClose={onClose}
            width={880}
            maskClosable={false}
            bodyClassName="aef-drawer-body--form"
            footer={
                <div className="ae-drawer-actions">
                    <Button onClick={onClose}>取消</Button>
                    <Button variant="primary" onClick={handleSave}>
                        保存
                    </Button>
                </div>
            }
        >
            <div className="aef-form-scroll aef-manual-scroll">
                <section className="aef-step-block">
                    <header className="aef-step-head">
                        <span className="aef-step-badge aef-step-badge--mark" aria-hidden>
                            *
                        </span>
                        <div className="aef-step-head-text">
                            <h3>登记后联动</h3>
                            <p>完成入厂登记后的道闸联动与提示信息复位</p>
                        </div>
                    </header>
                    <div className="aef-step-body">
                        <div className="aef-field-grid aef-field-grid--2">
                            <Field
                                label="登记后自动抬杆"
                                extra={
                                    <span className="ae-field-guide">
                                        默认否。开启后，完成入厂登记即自动联动道闸抬杆
                                    </span>
                                }
                            >
                                <Switch
                                    checked={values.barrierAutoUp}
                                    checkedChildren="是"
                                    unCheckedChildren="否"
                                    onChange={(barrierAutoUp) =>
                                        setValues((prev) => ({ ...prev, barrierAutoUp }))
                                    }
                                />
                            </Field>
                            <Field
                                label="信息复位时长 s"
                                required
                                extra={
                                    errors.ledResetDuration ? (
                                        <span className="aef-manual-error">
                                            {errors.ledResetDuration}
                                        </span>
                                    ) : (
                                        <span className="ae-field-guide">
                                            默认 30。完成入厂登记并提示对应信息后，间隔多久清除
                                            LED 提示内容
                                        </span>
                                    )
                                }
                            >
                                <input
                                    id="aef-manual-ledResetDuration"
                                    className={`ae-input aef-manual-duration${
                                        errors.ledResetDuration ? ' is-error' : ''
                                    }`}
                                    inputMode="numeric"
                                    value={durationText}
                                    placeholder="30"
                                    onChange={(e) => {
                                        const text = e.target.value;
                                        if (!/^\d{0,4}$/.test(text)) return;
                                        setDurationText(text);
                                        clearError('ledResetDuration');
                                    }}
                                />
                            </Field>
                        </div>
                    </div>
                </section>

                <section className="ae-msg-cfg">
                    <header className="ae-msg-cfg-head">
                        <h4>
                            <span className="ae-msg-cfg-dot" />
                            消息通知配置
                        </h4>
                        <p>
                            每组可分别设定广播 / LED 是否启用及推送内容；未启用或内容为空则不推送该通道。启用后推送内容必填。
                        </p>
                    </header>

                    <div className="ae-msg-placeholders">
                        <div className="ae-msg-placeholders-label">插入占位符（光标点选按钮）</div>
                        <div className="ae-msg-placeholders-btns">
                            {MANUAL_PLACEHOLDERS.map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    className="ae-msg-ph-btn"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => insertToken(p.token)}
                                    title={`插入 ${p.token}`}
                                >
                                    {p.key}
                                </button>
                            ))}
                        </div>
                        {!focusKey ? (
                            <p className="ae-msg-ph-tip">
                                先点击下方任一输入框，再点选变量插入到光标位置
                            </p>
                        ) : null}
                    </div>

                    <div className="ae-msg-grid">
                        <article
                            className={`ae-msg-card${
                                focusKey?.startsWith('entered') ? ' is-active' : ''
                            }`}
                        >
                            <div className="ae-msg-card-title-row">
                                <h5>登记成功消息内容</h5>
                                <Button
                                    size="small"
                                    disabled={!entered.broadcastEnabled && !entered.ledEnabled}
                                    onClick={() => sendTest('登记成功消息内容', entered)}
                                    title="仅向已启用且内容非空的通道下发测试，变量以 — — 占位"
                                >
                                    发送测试
                                </Button>
                            </div>
                            {renderChannel(
                                'entered',
                                'broadcast',
                                entered,
                                patchEntered,
                                errors.gbEntered,
                            )}
                            {errors.gbEntered ? (
                                <p className="aef-manual-error">{errors.gbEntered}</p>
                            ) : null}
                            {renderChannel(
                                'entered',
                                'led',
                                entered,
                                patchEntered,
                                errors.ledEntered,
                            )}
                            {errors.ledEntered ? (
                                <p className="aef-manual-error">{errors.ledEntered}</p>
                            ) : null}
                        </article>

                        <article
                            className={`ae-msg-card${
                                focusKey?.startsWith('defaultLed') ? ' is-active' : ''
                            }`}
                        >
                            <div className="ae-msg-card-title-row">
                                <h5>LED默认设定内容</h5>
                                <Button
                                    size="small"
                                    disabled={!defaultLed.ledEnabled}
                                    onClick={() => sendTest('LED默认设定内容', defaultLed, true)}
                                    title="仅向已启用且内容非空的通道下发测试，变量以 — — 占位"
                                >
                                    发送测试
                                </Button>
                            </div>
                            {renderChannel(
                                'defaultLed',
                                'led',
                                defaultLed,
                                patchDefaultLed,
                                errors.ledDefault,
                            )}
                            {errors.ledDefault ? (
                                <p className="aef-manual-error">{errors.ledDefault}</p>
                            ) : null}
                        </article>
                    </div>
                </section>
            </div>
        </Drawer>
    );
}
