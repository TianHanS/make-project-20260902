import React, { useEffect, useState } from 'react';
import { Button, Drawer, Form, Select, Switch } from 'antd';
import {
  CONTROL_COMMAND_OPTIONS,
  type AccessAddress,
  type ControlCommand,
} from '../data';

export interface ControlPermissionPayload {
  remoteControl: boolean;
  controlCommands: ControlCommand[];
}

interface ControlPermissionDrawerProps {
  open: boolean;
  address: AccessAddress | null;
  onClose: () => void;
  onSave: (addressId: string, payload: ControlPermissionPayload) => void;
}

export default function ControlPermissionDrawer({
  open,
  address,
  onClose,
  onSave,
}: ControlPermissionDrawerProps) {
  const [remoteControl, setRemoteControl] = useState(false);
  const [controlCommands, setControlCommands] = useState<ControlCommand[]>([]);

  useEffect(() => {
    if (!open || !address) return;
    setRemoteControl(address.remoteControl);
    setControlCommands([...address.controlCommands]);
  }, [open, address]);

  if (!address) return null;

  const handleSave = () => {
    onSave(address.id, {
      remoteControl,
      controlCommands: remoteControl ? controlCommands : [],
    });
  };

  return (
    <Drawer
      open={open}
      title={`控制权限 · ${address.location}`}
      width={480}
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
        <Form.Item label="门禁编号">
          <span>{address.code}</span>
        </Form.Item>

        <Form.Item label="门禁位置">
          <span>{address.location}</span>
        </Form.Item>

        <Form.Item label="远程控制">
          <Switch
            checked={remoteControl}
            checkedChildren="启用"
            unCheckedChildren="禁用"
            onChange={(checked) => setRemoteControl(checked)}
          />
          <p className="acm-field-hint">默认禁用；启用后可配置允许的远程门禁控制指令</p>
        </Form.Item>

        {remoteControl ? (
          <Form.Item label="控制选项">
            <Select
              mode="multiple"
              allowClear
              placeholder="请选择允许的门禁控制操作"
              value={controlCommands}
              options={CONTROL_COMMAND_OPTIONS}
              onChange={(vals) => setControlCommands(vals)}
            />
          </Form.Item>
        ) : null}
      </Form>
    </Drawer>
  );
}
