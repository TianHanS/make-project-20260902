/**
 * 控制操作交互例举：文本输入 / 下拉单选 / 脉冲 / 单次点击 / 长按
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from './toast';

const REASON_MAX = 20;
const LONG_PRESS_MS = 600;

const DROPDOWN_OPTIONS = [
  '菜单选项1',
  '菜单选项2',
  '菜单选项3',
  '菜单选项4',
  '菜单选项5',
  '菜单选项6',
];

function useOutsideClose(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, ref]);
}

function ConfirmModal({
  open,
  title,
  requireReason,
  onCancel,
  onOk,
}: {
  open: boolean;
  title: string;
  requireReason?: boolean;
  onCancel: () => void;
  onOk: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  if (!open) return null;
  const trimmed = reason.trim();
  const okDisabled = Boolean(requireReason) && !trimmed;
  return createPortal(
    <div className="coe-modal-root" role="presentation">
      <div className="coe-modal-mask" onClick={onCancel} />
      <div className="coe-modal" role="dialog" aria-modal="true">
        <div className="coe-modal-head">
          <h3 className="coe-modal-title">{title}</h3>
          <button type="button" className="coe-modal-close" onClick={onCancel} aria-label="关闭">
            ×
          </button>
        </div>
        <div className="coe-modal-body">
          <p style={{ margin: 0 }}>确认下发该控制指令？请确认现场安全后再执行。</p>
          {requireReason ? (
            <label className="coe-reason-field">
              <span className="coe-reason-label">
                <em>*</em>控制原因
              </span>
              <div className="coe-reason-wrap">
                <textarea
                  value={reason}
                  maxLength={REASON_MAX}
                  placeholder="请输入控制原因"
                  onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
                />
                <span className="coe-reason-count">
                  {reason.length}/{REASON_MAX}
                </span>
              </div>
            </label>
          ) : null}
        </div>
        <div className="coe-modal-foot">
          <button type="button" className="coe-btn" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="coe-btn coe-btn-primary"
            disabled={okDisabled}
            onClick={() => onOk(trimmed)}
          >
            确认下发
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function LogLine({ text }: { text: string }) {
  return (
    <div className="coe-log">
      最近操作：<strong>{text || '尚未操作'}</strong>
    </div>
  );
}

/** 文本输入交互（含必须录入控制原因） */
export function TextInputExample() {
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState('21.25');
  const [reason, setReason] = useState('');
  const [log, setLog] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  useOutsideClose(open, () => setOpen(false), wrapRef);

  const openPopover = () => {
    setReason('');
    setOpen((v) => !v);
  };

  const submit = () => {
    const v = value.trim();
    const r = reason.trim();
    if (!v) {
      toast('请输入操作值');
      return;
    }
    if (!r) {
      toast('请填写控制原因');
      return;
    }
    const msg = `集样器装桶 · 文本输入「${v}」，原因：${r}`;
    setLog(msg);
    toast(msg);
    setOpen(false);
  };

  return (
    <section className="coe-card">
      <div className="coe-card-head">
        <h2 className="coe-card-title">文本输入</h2>
        <span className="coe-card-tag">文本输入 + 必须录入原因</span>
      </div>
      <p className="coe-card-desc">
        点击按钮弹出输入气泡：既要填写操作值，也要录入控制原因（必填，≤{REASON_MAX} 字），再点确定下发。
      </p>
      <div className="coe-stage">
        <div className="coe-anchor" ref={wrapRef}>
          {open ? (
            <div className="coe-popover coe-popover-with-reason" role="dialog">
              <label className="coe-popover-field">
                <span className="coe-popover-label">
                  <em>*</em>操作值
                </span>
                <input
                  className="coe-popover-input"
                  value={value}
                  placeholder="请输入"
                  onChange={(e) => setValue(e.target.value)}
                />
              </label>
              <label className="coe-popover-field">
                <span className="coe-popover-label">
                  <em>*</em>控制原因
                </span>
                <div className="coe-popover-reason-wrap">
                  <textarea
                    className="coe-popover-textarea"
                    value={reason}
                    maxLength={REASON_MAX}
                    placeholder="请输入控制原因"
                    rows={3}
                    onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
                  />
                  <span
                    className={`coe-popover-count${reason.length >= REASON_MAX ? ' is-full' : ''}`}
                  >
                    {reason.length}/{REASON_MAX}
                  </span>
                </div>
              </label>
              <div className="coe-popover-actions">
                <button
                  type="button"
                  className="coe-mini-btn"
                  disabled={!value.trim() || !reason.trim()}
                  onClick={submit}
                >
                  确定
                </button>
                <button
                  type="button"
                  className="coe-mini-btn is-icon"
                  aria-label="关闭"
                  onClick={() => setOpen(false)}
                >
                  ×
                </button>
              </div>
            </div>
          ) : null}
          <button type="button" className="coe-op-btn" onClick={openPopover}>
            集样器装桶
          </button>
        </div>
      </div>
      <LogLine text={log} />
    </section>
  );
}

/** 下拉单选交互（选中后需录入控制原因再下发） */
export function DropdownExample() {
  const [open, setOpen] = useState(true);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [selected, setSelected] = useState('菜单选项1');
  const [pending, setPending] = useState('');
  const [reason, setReason] = useState('');
  const [log, setLog] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  useOutsideClose(open || reasonOpen, () => {
    setOpen(false);
    setReasonOpen(false);
  }, wrapRef);

  const submit = () => {
    const r = reason.trim();
    if (!pending) return;
    if (!r) {
      toast('请填写控制原因');
      return;
    }
    setSelected(pending);
    const msg = `集样装桶 · 已选择「${pending}」，原因：${r}`;
    setLog(msg);
    toast(msg);
    setReasonOpen(false);
    setOpen(false);
    setPending('');
    setReason('');
  };

  return (
    <section className="coe-card">
      <div className="coe-card-head">
        <h2 className="coe-card-title">下拉单选</h2>
        <span className="coe-card-tag">下拉单选 + 必须录入原因</span>
      </div>
      <p className="coe-card-desc">
        点击按钮展开选项；选中后弹出原因录入，填写控制原因再确定下发。
      </p>
      <div className="coe-stage">
        <div className="coe-anchor" ref={wrapRef}>
          <button
            type="button"
            className="coe-op-btn"
            onClick={() => {
              setReasonOpen(false);
              setOpen((v) => !v);
            }}
          >
            集样装桶
          </button>
          {open && !reasonOpen ? (
            <div className="coe-menu" role="listbox">
              {DROPDOWN_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={item === selected}
                  className={`coe-menu-item${item === selected ? ' is-active' : ''}`}
                  onClick={() => {
                    setPending(item);
                    setReason('');
                    setOpen(false);
                    setReasonOpen(true);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}
          {reasonOpen ? (
            <div className="coe-popover coe-popover-with-reason" role="dialog">
              <div className="coe-popover-picked">
                已选：<strong>{pending}</strong>
              </div>
              <label className="coe-popover-field">
                <span className="coe-popover-label">
                  <em>*</em>控制原因
                </span>
                <div className="coe-popover-reason-wrap">
                  <textarea
                    className="coe-popover-textarea"
                    value={reason}
                    maxLength={REASON_MAX}
                    placeholder="请输入控制原因"
                    rows={3}
                    onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
                  />
                  <span
                    className={`coe-popover-count${reason.length >= REASON_MAX ? ' is-full' : ''}`}
                  >
                    {reason.length}/{REASON_MAX}
                  </span>
                </div>
              </label>
              <div className="coe-popover-actions">
                <button
                  type="button"
                  className="coe-mini-btn"
                  disabled={!reason.trim()}
                  onClick={submit}
                >
                  确定
                </button>
                <button
                  type="button"
                  className="coe-mini-btn is-icon"
                  aria-label="关闭"
                  onClick={() => {
                    setReasonOpen(false);
                    setPending('');
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <LogLine text={log} />
    </section>
  );
}

/** 脉冲控制：禁用二次确认；进行中可取消 */
export function PulseExample() {
  const [pulsing, setPulsing] = useState(false);
  const [log, setLog] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    },
    [],
  );

  const stop = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPulsing(false);
    const msg = '大车前进 · 脉冲已停止';
    setLog(msg);
    toast(msg);
  };

  const start = () => {
    if (pulsing) {
      stop();
      return;
    }
    setPulsing(true);
    const msg = '大车前进 · 脉冲下发中（无二次确认）';
    setLog(msg);
    toast(msg);
    timerRef.current = window.setInterval(() => {
      /* 原型仅演示脉冲态 */
    }, 1000);
  };

  return (
    <section className="coe-card">
      <div className="coe-card-head">
        <h2 className="coe-card-title">脉冲控制</h2>
        <span className="coe-card-tag">pointType = pulse</span>
      </div>
      <p className="coe-card-desc">脉冲控制交互，脉冲控制禁用二次确认。再次点击或点 × 可停止。</p>
      <div className="coe-note">配置侧：脉冲 / 遥调类型「二次确认」禁用且固定为 0。</div>
      <div className="coe-stage coe-stage-col">
        <div className="coe-op-row">
          <button type="button" className="coe-op-btn" onClick={start}>
            大车前进
          </button>
          <button
            type="button"
            className={`coe-op-btn${pulsing ? ' is-pulse-on is-active' : ''}`}
            onClick={start}
          >
            大车前进
            {pulsing ? <span className="coe-op-btn-x">×</span> : null}
          </button>
          <button type="button" className="coe-op-btn" onClick={start}>
            大车前进
          </button>
        </div>
      </div>
      <LogLine text={log} />
    </section>
  );
}

/** 单次点击：可演示直接下发 / 二次确认 / 录入原因 */
export function SingleClickExample() {
  const [mode, setMode] = useState<'direct' | 'confirm' | 'reason'>('direct');
  const [modalOpen, setModalOpen] = useState(false);
  const [log, setLog] = useState('');

  const fire = (reason?: string) => {
    const suffix = reason ? `，原因：${reason}` : '';
    const msg = `升道闸 · 单次点击已下发${suffix}`;
    setLog(msg);
    toast(msg);
  };

  const onClick = () => {
    if (mode === 'direct') {
      fire();
      return;
    }
    setModalOpen(true);
  };

  return (
    <section className="coe-card">
      <div className="coe-card-head">
        <h2 className="coe-card-title">单次点击</h2>
        <span className="coe-card-tag">interaction = 单次点击</span>
      </div>
      <p className="coe-card-desc">默认单击即下发；可叠加二次确认 / 必须录入控制原因。</p>
      <div className="coe-op-row" style={{ justifyContent: 'flex-start' }}>
        {(
          [
            ['direct', '直接下发'],
            ['confirm', '二次确认'],
            ['reason', '录入原因'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="coe-btn"
            style={{
              borderColor: mode === id ? '#2f7cf6' : undefined,
              color: mode === id ? '#2f7cf6' : undefined,
            }}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="coe-stage">
        <button type="button" className="coe-op-btn" onClick={onClick}>
          升道闸
        </button>
      </div>
      <LogLine text={log} />
      <ConfirmModal
        open={modalOpen}
        title="确认升道闸"
        requireReason={mode === 'reason'}
        onCancel={() => setModalOpen(false)}
        onOk={(reason) => {
          fire(reason);
          setModalOpen(false);
        }}
      />
    </section>
  );
}

/** 长按触发 */
export function LongPressExample() {
  const [progress, setProgress] = useState(0);
  const [log, setLog] = useState('');
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);

  const clear = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setProgress(0);
  };

  const onDown = () => {
    clear();
    startRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - startRef.current) / LONG_PRESS_MS);
      setProgress(p);
      if (p >= 1) {
        clear();
        const msg = '落道闸 · 长按触发已下发';
        setLog(msg);
        toast(msg);
      }
    }, 30);
  };

  const onUp = () => {
    if (progress < 1) clear();
  };

  useEffect(() => () => clear(), []);

  return (
    <section className="coe-card">
      <div className="coe-card-head">
        <h2 className="coe-card-title">长按</h2>
        <span className="coe-card-tag">interaction = 长按</span>
      </div>
      <p className="coe-card-desc">按住约 {LONG_PRESS_MS}ms 后触发下发；中途松开则取消。</p>
      <div className="coe-stage">
        <button
          type="button"
          className={`coe-op-btn${progress > 0 && progress < 1 ? ' is-active' : ''}`}
          onMouseDown={onDown}
          onMouseUp={onUp}
          onMouseLeave={onUp}
          onTouchStart={(e) => {
            e.preventDefault();
            onDown();
          }}
          onTouchEnd={onUp}
          style={{
            background:
              progress > 0
                ? `linear-gradient(90deg, #1a66e0 ${progress * 100}%, #4b91ff ${progress * 100}%)`
                : undefined,
          }}
        >
          落道闸
        </button>
      </div>
      <LogLine text={log} />
    </section>
  );
}
