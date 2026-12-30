import React, { useEffect, useState } from 'react';
import { Button, Drawer, Form, Input } from 'antd';
import type { AccessAddress } from '../data';

export interface AddressFormPayload {
  code: string;
  location: string;
}

interface AddressFormDrawerProps {
  open: boolean;
  editing: AccessAddress | null;
  existingCodes: string[];
  onClose: () => void;
  onSave: (payload: AddressFormPayload) => void;
}

export default function AddressFormDrawer({
  open,
  editing,
  existingCodes,
  onClose,
  onSave,
}: AddressFormDrawerProps) {
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [codeError, setCodeError] = useState('');
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCode(editing.code);
      setLocation(editing.location);
    } else {
      setCode('');
      setLocation('');
    }
    setCodeError('');
    setLocationError('');
  }, [open, editing]);

  const isDuplicateCode = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return false;
    return existingCodes.some(
      (c) => c.toLowerCase() === trimmed.toLowerCase() && c !== editing?.code,
    );
  };

  const validateCode = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setCodeError('请输入门禁编号');
      return false;
    }
    if (isDuplicateCode(trimmed)) {
      setCodeError('编号重复，请检查！');
      return false;
    }
    setCodeError('');
    return true;
  };

  const handleSave = () => {
    const okCode = validateCode(code);
    const trimmedLoc = location.trim();
    let okLoc = true;
    if (!trimmedLoc) {
      setLocationError('请输入门禁位置');
      okLoc = false;
    } else {
      setLocationError('');
    }
    if (!okCode || !okLoc) return;

    onSave({
      code: code.trim(),
      location: trimmedLoc,
    });
  };

  return (
    <Drawer
      open={open}
      title={editing ? '编辑门禁地址' : '新增门禁地址'}
      width={480}
      onClose={onClose}
      destroyOnClose={false}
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
          label="门禁编号"
          required
          validateStatus={codeError ? 'error' : undefined}
          help={codeError || undefined}
        >
          <Input
            id="acm-address-code"
            value={code}
            placeholder="请输入全局唯一的门禁编号"
            onChange={(e) => {
              setCode(e.target.value);
              if (codeError) setCodeError('');
            }}
            onBlur={() => {
              if (code.trim()) validateCode(code);
            }}
          />
        </Form.Item>

        <Form.Item
          label="门禁位置"
          required
          validateStatus={locationError ? 'error' : undefined}
          help={locationError || undefined}
        >
          <Input
            id="acm-address-location"
            value={location}
            placeholder="请输入门禁位置名称"
            onChange={(e) => {
              setLocation(e.target.value);
              if (locationError) setLocationError('');
            }}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
