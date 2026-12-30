import React, { useEffect, useRef, useState } from 'react';
import { NotifyItem } from '../data';
import { MessageNotifySection } from './MessageNotifySection';
import { Button, Drawer } from './ui';

export type AerNonFlowValues = {
    programStartNotify: NotifyItem;
    programExitNotify: NotifyItem;
};

/** AER · 非流程参数二级抽屉：程序启动 / 退出 LED 与广播 */
export function AerNonFlowDrawer({
    open,
    initial,
    onClose,
    onSave,
}: {
    open: boolean;
    initial: AerNonFlowValues;
    onClose: () => void;
    onSave: (values: AerNonFlowValues) => void;
}) {
    const [values, setValues] = useState<AerNonFlowValues>(initial);
    const initialRef = useRef(initial);
    initialRef.current = initial;

    useEffect(() => {
        if (!open) return;
        const snap = initialRef.current;
        setValues({
            programStartNotify: { ...snap.programStartNotify },
            programExitNotify: { ...snap.programExitNotify },
        });
    }, [open]);

    return (
        <Drawer
            open={open}
            nested
            width={720}
            onClose={onClose}
            title="非流程参数配置"
            bodyClassName="aef-drawer-body--form"
            footer={
                <div className="ae-drawer-actions">
                    <Button onClick={onClose}>取消</Button>
                    <Button
                        variant="primary"
                        onClick={() => {
                            onSave(values);
                            onClose();
                        }}
                    >
                        确定
                    </Button>
                </div>
            }
        >
            <div className="aef-form-scroll aer-nonflow-scroll">
                <p className="ae-field-guide">程序启动 / 退出时设定的 LED 与广播信息</p>
                <MessageNotifySection
                    items={[
                        {
                            key: 'program-start',
                            title: '程序启动设定',
                            value: values.programStartNotify,
                            onChange: (programStartNotify) =>
                                setValues((prev) => ({ ...prev, programStartNotify })),
                        },
                        {
                            key: 'program-exit',
                            title: '程序退出设定',
                            value: values.programExitNotify,
                            onChange: (programExitNotify) =>
                                setValues((prev) => ({ ...prev, programExitNotify })),
                        },
                    ]}
                />
            </div>
        </Drawer>
    );
}
