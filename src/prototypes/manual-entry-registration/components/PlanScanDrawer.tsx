/**
 * 计划码扫码：右侧抽屉提示扫码；Esc / 关闭退出。
 * 扫码后由父级按 id 查计划并校验是否当日来煤计划。
 */
import React, { useEffect, useRef, useState } from 'react';
import { Button, Drawer, Space } from './ui';
import { PLANS } from '../data';

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (planId: string) => void;
}

const PlanScanDrawer: React.FC<Props> = ({ open, onClose, onSubmit }) => {
  const [buffer, setBuffer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setBuffer('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const finish = (raw: string) => {
    const id = raw.trim();
    if (!id) return;
    onSubmit(id);
  };

  const todayDemo = PLANS.find((p) => p.planDate === '2026-10-27');
  const otherDayDemo = PLANS.find((p) => p.planDate !== '2026-10-27');

  return (
    <Drawer
      title="计划码扫码"
      open={open}
      onClose={onClose}
      width={480}
      destroyOnHidden
      footer={
        <div className="mer-card-read-footer">
          <Button onClick={onClose}>关闭</Button>
        </div>
      }
    >
      <input
        ref={inputRef}
        className="mer-hidden-scan-input"
        value={buffer}
        aria-label="计划码扫码输入"
        onChange={(e) => setBuffer(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && buffer.trim()) finish(buffer.trim());
        }}
      />
      <div className="mer-yunyi-scan">
        <div className="mer-yunyi-scan-frame">
          <span className="mer-yunyi-scan-corner tl" />
          <span className="mer-yunyi-scan-corner tr" />
          <span className="mer-yunyi-scan-corner bl" />
          <span className="mer-yunyi-scan-corner br" />
          <span className="mer-yunyi-scan-line" />
        </div>
        <p className="mer-yunyi-scan-title">请扫描计划二维码</p>
        <p className="mer-yunyi-scan-desc">
          可通过 Esc 快捷键或关闭弹窗退出扫描。
        </p>
        <Space wrap className="mer-yunyi-scan-demo">
          {todayDemo && (
            <Button size="small" type="primary" onClick={() => finish(todayDemo.id)}>
              模拟：当日计划
            </Button>
          )}
          {otherDayDemo && (
            <Button size="small" danger onClick={() => finish(otherDayDemo.id)}>
              模拟：非当日计划
            </Button>
          )}
        </Space>
      </div>
    </Drawer>
  );
};

export default PlanScanDrawer;
