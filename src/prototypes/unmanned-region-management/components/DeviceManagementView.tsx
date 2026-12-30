import React, { useEffect, useMemo, useState } from 'react';
import { App, Button, Descriptions, Drawer, Form, Input, Popconfirm, Table, Tooltip, Tree } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { DataNode } from 'antd/es/tree';
import { FileSearch, FileText, FileUp, Settings, SquarePen, Trash2 } from 'lucide-react';
import {
  DEVICES,
  DEVICE_TYPE_NAME,
  PLANT_NAME,
  STATION_MODULES,
  deviceFullCode,
  isRegionDevice,
  moduleName,
  type Region,
  type TransferDevice,
} from '../data';
import DeviceParamDrawer from './DeviceParamDrawer';

interface DeviceManagementViewProps {
  regions: Region[];
  onSaveDeviceRegions: (deviceId: string, regionIds: string[]) => void;
}

const ROOT_KEY = 'plant';

function DeviceEditDrawer({
  device,
  devices,
  onClose,
  onSave,
}: {
  device: TransferDevice | null;
  devices: TransferDevice[];
  onClose: () => void;
  onSave: (next: TransferDevice) => void;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    if (!device) return;
    setName(device.name);
    setDesc(device.desc ?? '');
    setNameError('');
  }, [device]);

  if (!device) return null;

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('请输入设备名');
      return;
    }
    if (devices.some((d) => d.id !== device.id && d.moduleId === device.moduleId && d.name === trimmed)) {
      setNameError('同一模块下设备名重复，请检查！');
      return;
    }
    onSave({ ...device, name: trimmed, desc: desc.trim() || undefined });
  };

  return (
    <Drawer
      open
      title={`编辑设备 · ${device.name}`}
      width={480}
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
          <Input value={moduleName(device.moduleId)} disabled />
        </Form.Item>
        <Form.Item label="设备类型">
          <Input value={`${device.type} - ${DEVICE_TYPE_NAME[device.type]}`} disabled />
        </Form.Item>
        <Form.Item label="设备编号">
          <Input value={device.code} disabled />
        </Form.Item>
        <Form.Item
          label="设备名"
          required
          validateStatus={nameError ? 'error' : undefined}
          help={nameError || undefined}
        >
          <Input
            value={name}
            maxLength={30}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError('');
            }}
          />
        </Form.Item>
        <Form.Item label="设备描述">
          <Input.TextArea rows={3} maxLength={100} showCount value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Form.Item>
      </Form>
    </Drawer>
  );
}

export default function DeviceManagementView({ regions, onSaveDeviceRegions }: DeviceManagementViewProps) {
  const { message } = App.useApp();
  const [devices, setDevices] = useState<TransferDevice[]>(DEVICES);
  const [treeQ, setTreeQ] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('mod-wrxc1');
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([ROOT_KEY, 'mod-wrxc1']);
  const [nameInput, setNameInput] = useState('');
  const [nameQ, setNameQ] = useState('');
  const [paramDevice, setParamDevice] = useState<TransferDevice | null>(null);
  const [editDevice, setEditDevice] = useState<TransferDevice | null>(null);
  const [viewDevice, setViewDevice] = useState<TransferDevice | null>(null);

  const treeData = useMemo<DataNode[]>(() => {
    const q = treeQ.trim();
    const modules = STATION_MODULES.map((m) => {
      const list = devices.filter((d) => d.moduleId === m.id);
      const matched = q ? list.filter((d) => d.name.includes(q)) : list;
      if (q && !m.name.includes(q) && matched.length === 0) return null;
      return {
        key: m.id,
        title: m.name,
        children: (q && !m.name.includes(q) ? matched : list).map((d) => ({
          key: `dev:${d.id}`,
          title: d.name,
          isLeaf: true,
          icon: <FileText size={13} />,
        })),
      } as DataNode;
    }).filter((n): n is DataNode => !!n);
    return [{ key: ROOT_KEY, title: PLANT_NAME, children: modules }];
  }, [treeQ, devices]);

  const tableData = useMemo(() => {
    let list = devices;
    if (selectedKey.startsWith('dev:')) {
      const id = selectedKey.slice(4);
      list = list.filter((d) => d.id === id);
    } else if (selectedKey !== ROOT_KEY) {
      list = list.filter((d) => d.moduleId === selectedKey);
    }
    const q = nameQ.trim();
    if (q) list = list.filter((d) => d.name.includes(q));
    return list;
  }, [devices, selectedKey, nameQ]);

  const regionNamesOf = (deviceId: string) =>
    [...regions]
      .sort((a, b) => a.code - b.code)
      .filter((r) => r.deviceIds.includes(deviceId))
      .map((r) => r.name);

  const handleDelete = (rec: TransferDevice) => {
    setDevices((prev) => prev.filter((d) => d.id !== rec.id));
    if (isRegionDevice(rec)) onSaveDeviceRegions(rec.id, []);
    if (selectedKey === `dev:${rec.id}`) setSelectedKey(rec.moduleId);
    message.success('设备已删除');
  };

  const handleExport = (rec: TransferDevice) => {
    const payload = {
      设备名: rec.name,
      设备类型: `${rec.type} - ${DEVICE_TYPE_NAME[rec.type]}`,
      设备编号: rec.code,
      设备编号全: deviceFullCode(rec),
      所属模块: moduleName(rec.moduleId),
      设备描述: rec.desc ?? '',
      ...(isRegionDevice(rec) ? { 关联区域: regionNamesOf(rec.id) } : {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deviceFullCode(rec).replace(/:/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    message.success(`已导出「${rec.name}」设备参数`);
  };

  const columns: ColumnsType<TransferDevice> = [
    { title: '序号', width: 60, align: 'center', render: (_v, _r, idx) => idx + 1 },
    { title: '设备类型', dataIndex: 'type', width: 110, render: (t: TransferDevice['type']) => DEVICE_TYPE_NAME[t] },
    { title: '设备名', dataIndex: 'name', width: 150 },
    { title: '设备编号', dataIndex: 'code', width: 110 },
    { title: '设备编号全', width: 200, render: (_v, rec) => deviceFullCode(rec) },
    { title: '设备描述', dataIndex: 'desc', render: (v?: string) => v ?? '' },
    {
      title: '操作',
      width: 150,
      fixed: 'right',
      render: (_v, rec) => {
        const configurable = isRegionDevice(rec);
        return (
          <span className="urm-ops">
            <Tooltip title="编辑">
              <button type="button" className="urm-op" aria-label="编辑" onClick={() => setEditDevice(rec)}>
                <SquarePen size={16} />
              </button>
            </Tooltip>
            <Popconfirm
              title={`确认删除设备「${rec.name}」？`}
              okText="删除"
              cancelText="取消"
              onConfirm={() => handleDelete(rec)}
            >
              <Tooltip title="删除">
                <button type="button" className="urm-op" aria-label="删除">
                  <Trash2 size={16} />
                </button>
              </Tooltip>
            </Popconfirm>
            <Tooltip title={configurable ? '参数配置' : '该设备无需参数配置'}>
              <button
                type="button"
                className="urm-op"
                aria-label="参数配置"
                disabled={!configurable}
                onClick={() => setParamDevice(rec)}
              >
                <Settings size={16} />
              </button>
            </Tooltip>
            <Tooltip title="导出">
              <button type="button" className="urm-op" aria-label="导出" onClick={() => handleExport(rec)}>
                <FileUp size={16} />
              </button>
            </Tooltip>
            <Tooltip title="查看">
              <button type="button" className="urm-op" aria-label="查看" onClick={() => setViewDevice(rec)}>
                <FileSearch size={16} />
              </button>
            </Tooltip>
          </span>
        );
      },
    },
  ];

  return (
    <div className="urm-dm">
      <div className="urm-dm-tabs">
        <span className="urm-dm-tab is-active">设备管理</span>
        <div className="urm-dm-search">
          <Input
            placeholder="设备名称"
            allowClear
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (!e.target.value) setNameQ('');
            }}
            onPressEnter={() => setNameQ(nameInput)}
            style={{ width: 160 }}
          />
          <Button onClick={() => setNameQ(nameInput)}>查 询</Button>
        </div>
      </div>

      <div className="urm-dm-body">
        <aside className="urm-dm-tree">
          <Input.Search
            placeholder="请输入名称"
            allowClear
            value={treeQ}
            onChange={(e) => {
              setTreeQ(e.target.value);
              if (e.target.value) setExpandedKeys([ROOT_KEY, ...STATION_MODULES.map((m) => m.id)]);
            }}
          />
          <Tree
            className="urm-dm-tree-inner"
            showIcon
            blockNode
            treeData={treeData}
            expandedKeys={expandedKeys}
            onExpand={(keys) => setExpandedKeys(keys)}
            selectedKeys={[selectedKey]}
            onSelect={(keys) => {
              if (keys.length) setSelectedKey(String(keys[0]));
            }}
          />
        </aside>

        <section className="urm-dm-table">
          <Table<TransferDevice>
            rowKey="id"
            size="small"
            bordered
            columns={columns}
            dataSource={tableData}
            scroll={{ x: 980 }}
            pagination={{ defaultPageSize: 20, showSizeChanger: true, showTotal: (t) => `共 ${t} 条` }}
          />
        </section>
      </div>

      <DeviceParamDrawer
        device={paramDevice}
        regions={regions}
        onClose={() => setParamDevice(null)}
        onSave={(deviceId, regionIds) => {
          onSaveDeviceRegions(deviceId, regionIds);
          message.success('参数配置已保存');
          setParamDevice(null);
        }}
      />

      <DeviceEditDrawer
        device={editDevice}
        devices={devices}
        onClose={() => setEditDevice(null)}
        onSave={(next) => {
          setDevices((prev) => prev.map((d) => (d.id === next.id ? next : d)));
          message.success('设备已更新');
          setEditDevice(null);
        }}
      />

      <Drawer
        open={!!viewDevice}
        title={viewDevice ? `查看设备 · ${viewDevice.name}` : ''}
        width={520}
        onClose={() => setViewDevice(null)}
        footer={
          <div className="urm-drawer-footer">
            <Button type="primary" onClick={() => setViewDevice(null)}>
              关闭
            </Button>
          </div>
        }
      >
        {viewDevice ? (
          <Descriptions column={1} bordered size="small" labelStyle={{ width: 120 }}>
            <Descriptions.Item label="所属模块">{moduleName(viewDevice.moduleId)}</Descriptions.Item>
            <Descriptions.Item label="设备类型">
              {viewDevice.type} - {DEVICE_TYPE_NAME[viewDevice.type]}
            </Descriptions.Item>
            <Descriptions.Item label="设备名">{viewDevice.name}</Descriptions.Item>
            <Descriptions.Item label="设备编号">{viewDevice.code}</Descriptions.Item>
            <Descriptions.Item label="设备编号全">{deviceFullCode(viewDevice)}</Descriptions.Item>
            <Descriptions.Item label="设备描述">{viewDevice.desc || '-'}</Descriptions.Item>
            {isRegionDevice(viewDevice) ? (
              <Descriptions.Item label="关联区域">
                {regionNamesOf(viewDevice.id).join('、') || '-'}
              </Descriptions.Item>
            ) : null}
          </Descriptions>
        ) : null}
      </Drawer>
    </div>
  );
}
