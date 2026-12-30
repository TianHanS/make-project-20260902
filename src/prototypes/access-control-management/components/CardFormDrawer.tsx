import React, { useEffect, useState } from 'react';
import { Button, Drawer, Form, Input } from 'antd';
import type { AccessCard } from '../data';

interface CardFormDrawerProps {
  open: boolean;
  editing: AccessCard | null;
  existingCardNos: string[];
  onClose: () => void;
  onSave: (payload: { cardNo: string; holderName: string }) => void;
}

export default function CardFormDrawer({
  open,
  editing,
  existingCardNos,
  onClose,
  onSave,
}: CardFormDrawerProps) {
  const [cardNo, setCardNo] = useState('');
  const [holderName, setHolderName] = useState('');
  const [cardNoError, setCardNoError] = useState('');
  const [holderError, setHolderError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCardNo(editing.cardNo);
      setHolderName(editing.holderName);
    } else {
      setCardNo('');
      setHolderName('');
    }
    setCardNoError('');
    setHolderError('');
  }, [open, editing]);

  const validateCardNo = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setCardNoError('请输入门禁卡编号');
      return false;
    }
    const dup = existingCardNos.some(
      (n) => n.toLowerCase() === trimmed.toLowerCase() && n !== editing?.cardNo,
    );
    if (dup) {
      setCardNoError('卡编号重复，请检查！');
      return false;
    }
    setCardNoError('');
    return true;
  };

  const handleSave = () => {
    const okNo = validateCardNo(cardNo);
    const trimmedHolder = holderName.trim();
    let okHolder = true;
    if (!trimmedHolder) {
      setHolderError('请输入人员名字');
      okHolder = false;
    } else {
      setHolderError('');
    }
    if (!okNo || !okHolder) return;
    onSave({ cardNo: cardNo.trim(), holderName: trimmedHolder });
  };

  return (
    <Drawer
      open={open}
      title={editing ? '编辑门禁卡信息' : '新增门禁卡信息'}
      width={460}
      onClose={onClose}
      footer={
        <div className="acm-drawer-footer">
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
          <Button onClick={onClose}>关闭</Button>
        </div>
      }
    >
      <Form layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 18 }}>
        <Form.Item
          label="卡编号"
          required
          validateStatus={cardNoError ? 'error' : undefined}
          help={cardNoError || undefined}
        >
          <Input
            value={cardNo}
            placeholder="请输入唯一卡编号"
            onChange={(e) => {
              setCardNo(e.target.value);
              if (cardNoError) setCardNoError('');
            }}
            onBlur={() => {
              if (cardNo.trim()) validateCardNo(cardNo);
            }}
          />
        </Form.Item>
        <Form.Item
          label="人员名字"
          required
          validateStatus={holderError ? 'error' : undefined}
          help={holderError || undefined}
        >
          <Input
            value={holderName}
            placeholder="请输入持卡人姓名"
            onChange={(e) => {
              setHolderName(e.target.value);
              if (holderError) setHolderError('');
            }}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
