/**
 * @name 设备管理 · 关联区域（无人转运调度）
 *
 * 设备管理中无人小车模块（WRXC）下的信号灯（SL）、广播设备（AB）通过「参数配置」选择关联区域；
 * 区域通过字典维护。
 */
import React, { useState } from 'react';
import { App, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import DeviceManagementView from './components/DeviceManagementView';
import { INITIAL_REGIONS, type Region } from './data';
import './style.css';

function DeviceApp() {
  const [regions, setRegions] = useState<Region[]>(INITIAL_REGIONS);

  const handleSaveDeviceRegions = (deviceId: string, regionIds: string[]) => {
    setRegions((prev) =>
      prev.map((r) => {
        const has = r.deviceIds.includes(deviceId);
        const want = regionIds.includes(r.id);
        if (has === want) return r;
        const deviceIds = want ? [...r.deviceIds, deviceId] : r.deviceIds.filter((id) => id !== deviceId);
        return { ...r, deviceIds };
      }),
    );
  };

  return (
    <div className="urm-page">
      <DeviceManagementView regions={regions} onSaveDeviceRegions={handleSaveDeviceRegions} />
    </div>
  );
}

export default function Component() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#1677ff' } }}>
      <App>
        <DeviceApp />
      </App>
    </ConfigProvider>
  );
}
