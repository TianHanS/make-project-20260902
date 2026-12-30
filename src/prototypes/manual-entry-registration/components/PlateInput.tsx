/**
 * 车牌号码编辑框：输入三位及以上自动联想；不合规车牌前端提示；可选清空
 */
import React, { useMemo, useRef, useState } from 'react';
import { AutoComplete, Button, message } from './ui';
import { isValidPlate, searchPlates } from '../data';

interface Props {
  value?: string;
  onChange: (plate: string) => void;
  onSelect: (plate: string) => void;
  /** 展示【清空】按钮（出厂登记） */
  showClear?: boolean;
  onClear?: () => void;
  /** 自定义联想源；默认全库车牌 */
  searchFn?: (query: string) => string[];
}

const PlateInput: React.FC<Props> = ({
  value,
  onChange,
  onSelect,
  showClear,
  onClear,
  searchFn = searchPlates,
}) => {
  const [open, setOpen] = useState(false);
  const selectingRef = useRef(false);

  const options = useMemo(() => {
    const key = (value || '').trim();
    if (key.length < 3) return [];
    return searchFn(key).map((plate) => ({ value: plate, label: plate }));
  }, [value, searchFn]);

  const validateAndSelect = (plate: string) => {
    const key = plate.trim();
    if (key.length < 3) return;
    if (!isValidPlate(key)) {
      message.error('车牌错误');
      return;
    }
    onSelect(key);
  };

  return (
    <div className={`mer-plate-input mer-ufield-req${showClear ? ' has-clear' : ''}`}>
      <span className="mer-ufield-label">车牌号码</span>
      <div className="mer-plate-ctrl">
        <AutoComplete
          className="mer-plate-ac"
          value={value}
          open={open && options.length > 0}
          options={options}
          placeholder="请输入"
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => {
              setOpen(false);
              if (selectingRef.current) {
                selectingRef.current = false;
                return;
              }
              if (value?.trim()) validateAndSelect(value);
            }, 150);
          }}
          onSearch={(next) => {
            onChange(next.toUpperCase());
            setOpen(next.trim().length >= 3);
          }}
          onSelect={(plate) => {
            selectingRef.current = true;
            validateAndSelect(String(plate));
            setOpen(false);
          }}
          onChange={(next) => onChange(String(next).toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (value?.trim()) validateAndSelect(value);
            }
          }}
        />
        {showClear ? (
          <Button
            size="small"
            className="mer-plate-clear"
            onClick={() => {
              onChange('');
              onClear?.();
            }}
          >
            清空
          </Button>
        ) : null}
      </div>
    </div>
  );
};

export default PlateInput;
