import React, { useEffect, useState } from 'react';
import { App, Button, Drawer, Form, Input, Select } from 'antd';
import {
  DEVICES,
  DEVICE_TYPE_NAME,
  MAX_SIGNAL_LIGHTS,
  deviceFullCode,
  moduleName,
  type Region,
  type TransferDevice,
} from '../data';

interface DeviceParamDrawerProps {
  device: TransferDevice | null;
  regions: Region[];
  onClose: () => void;
  onSave: (deviceId: string, regionIds: string[]) => void;
}

export default function DeviceParamDrawer({ device, regions, onClose, onSave }: DeviceParamDrawerProps) {
  const { message } = App.useApp();
  const [regionIds, setRegionIds] = useState<string[]>([]);

  useEffect(() => {
    if (!device) return;
    setRegionIds(regions.filter((r) => r.deviceIds.includes(device.id)).map((r) => r.id));
  }, [device, regions]);

  if (!device) return null;

  const options = [...regions]
    .sort((a, b) => a.code - b.code)
    .map((r) => ({ value: r.id, label: `${r.code} - ${r.name}` }));

  const handleSave = () => {
    if (device.type === 'SL') {
      const full = regions.find((r) => {
        if (!regionIds.includes(r.id) || r.deviceIds.includes(device.id)) return false;
        const lights = r.deviceIds.filter((id) => DEVICES.find((d) => d.id === id)?.type === 'SL').length;
        return lights >= MAX_SIGNAL_LIGHTS;
      });
      if (full) {
        message.error(`区域「${full.name}」已关联 ${MAX_SIGNAL_LIGHTS} 个信号灯设备，无法继续关联！`);
        return;
      }
    }
    onSave(device.id, regionIds);
  };

  return (
    <Drawer
      open
      title={`设备参数配置 · ${device.name}`}
      width={520}
      onClose={onClose}
      footer={
        <div className="urm-drawer-footer">
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
          <Button onClick={onClose}>关闭</Button>
        </div>
      }
    >
      <Form layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 18 }}>
        <Form.Item label="所属模块">
          <Input value={`${moduleName(device.moduleId)}（WRXC 无人小车）`} disabled />
        </Form.Item>
        <Form.Item label="设备名">
          <Input value={device.name} disabled />
        </Form.Item>
        <Form.Item label="设备类型">
          <Input value={`${device.type} - ${DEVICE_TYPE_NAME[device.type]}`} disabled />
        </Form.Item>
        <Form.Item label="设备编号全">
          <Input value={deviceFullCode(device)} disabled />
        </Form.Item>
        <Form.Item label="关联区域">
          <Select
            id="urm-device-regions"
            mode="multiple"
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="请选择关联区域"
            options={options}
            value={regionIds}
            onChange={setRegionIds}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
