/**
 * 车辆卡号 · 读卡可编辑（FIELD_cardNo mode=2|3）
 * - 进入页默认聚焦；空提示「请刷卡」
 * - 仅聚焦时自动拉取读卡结果；失焦不更新
 * - 清除：清空卡号；确认：按人工输入卡号请求车辆信息
 */
import React, { useEffect, useRef, useState } from 'react';
import { DEMO_VEHICLE_CARDS } from '../data';
import { Button, message } from './ui';

interface Props {
  value?: string;
  onChange: (cardNo: string) => void;
  /** 确认 / 自动读卡成功后，用卡号请求车辆及预登记 */
  onConfirm: (cardNo: string) => void;
  /** 清除卡号（车牌由父级一并清空） */
  onClear: () => void;
  /** 切页/入厂点后重新自动聚焦 */
  autofocusKey?: string;
  /** 演示读卡卡号序列；默认来煤预入厂卡号 */
  demoCards?: string[];
}

let demoCardCursor = 0;

const VehicleCardField: React.FC<Props> = ({
  value,
  onChange,
  onConfirm,
  onClear,
  autofocusKey,
  demoCards = DEMO_VEHICLE_CARDS,
}) => {
  const cardsRef = useRef(demoCards);
  cardsRef.current = demoCards.length ? demoCards : DEMO_VEHICLE_CARDS;

  const nextDemoCard = () => {
    const list = cardsRef.current;
    const card = list[demoCardCursor % list.length];
    demoCardCursor += 1;
    return card;
  };
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [focused, setFocused] = useState(false);
  const onConfirmRef = useRef(onConfirm);
  const onChangeRef = useRef(onChange);
  const typingUntilRef = useRef(0);
  const appliedSwipeRef = useRef('');

  onConfirmRef.current = onConfirm;
  onChangeRef.current = onChange;

  useEffect(() => {
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 80);
    return () => window.clearTimeout(t);
  }, [autofocusKey]);

  /** 仅输入框激活时才自动读卡；失焦立即停止 */
  useEffect(() => {
    if (!focused) {
      appliedSwipeRef.current = '';
      return;
    }

    const swipeTimer = window.setTimeout(() => {
      if (Date.now() < typingUntilRef.current) return;
      if (document.activeElement !== inputRef.current) return;
      const card = nextDemoCard();
      if (!card || card === appliedSwipeRef.current) return;
      appliedSwipeRef.current = card;
      onChangeRef.current(card);
      onConfirmRef.current(card);
    }, 1800);
    // nextDemoCard 闭包取最新 demoCards

    return () => window.clearTimeout(swipeTimer);
  }, [focused]);

  const handleClear = () => {
    onChange('');
    onClear();
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleConfirm = () => {
    const card = (value || '').trim();
    if (!card) {
      message.warning('请刷卡');
      inputRef.current?.focus();
      return;
    }
    onConfirm(card);
  };

  return (
    <div className="mer-vehicle-card-field">
      <span className="mer-ufield-label">车辆卡号</span>
      <div className="mer-vehicle-card-ctrl">
        <input
          ref={inputRef}
          className="mer-input mer-field-input mer-vehicle-card-input"
          value={value || ''}
          placeholder="请刷卡"
          onChange={(e) => {
            typingUntilRef.current = Date.now() + 1500;
            onChange(e.target.value.trim());
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            window.setTimeout(() => {
              if (document.activeElement !== inputRef.current) setFocused(false);
            }, 120);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleConfirm();
            }
          }}
        />
        <div className="mer-vehicle-card-actions">
          <Button size="small" onClick={handleClear}>
            清除
          </Button>
          <Button size="small" type="primary" onClick={handleConfirm}>
            确认
          </Button>
        </div>
      </div>
    </div>
  );
};

export default VehicleCardField;
