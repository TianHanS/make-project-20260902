import React, { useMemo, useState } from 'react';
import { App, Button, Drawer, Input, Popconfirm, Table, Tag, Tooltip, Tree } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { DataNode } from 'antd/es/tree';
import { Link2, Unlink } from 'lucide-react';
import {
  CAMERA_GROUPS,
  CAMERA_LIST,
  formatNow,
  type AccessAddress,
  type BoundCameraItem,
  type CameraItem,
} from '../data';

interface BindCameraModalProps {
  open: boolean;
  address: AccessAddress | null;
  onClose: () => void;
  onUpdateCameras: (addressId: string, nextCameras: BoundCameraItem[]) => void;
}

export default function BindCameraModal({
  open,
  address,
  onClose,
  onUpdateCameras,
}: BindCameraModalProps) {
  const { message } = App.useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('g-root');
  const [searchQ, setSearchQ] = useState('');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const sortedBound = useMemo(() => {
    if (!address) return [];
    return [...address.boundCameras].sort((a, b) => b.boundAt.localeCompare(a.boundAt));
  }, [address]);

  const treeData: DataNode[] = useMemo(() => {
    const build = (parentId: string | null): DataNode[] =>
      CAMERA_GROUPS.filter((g) => g.parentId === parentId).map((g) => ({
        key: g.id,
        title: g.name,
        children: build(g.id),
      }));
    return build(null);
  }, []);

  const filteredCameras = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return CAMERA_LIST.filter((c) => {
      const inGroup = selectedGroupId === 'g-root' || c.groupId === selectedGroupId;
      if (!inGroup) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.kind.toLowerCase().includes(q);
    });
  }, [selectedGroupId, searchQ]);

  if (!address) return null;

  const existingIdSet = new Set(address.boundCameras.map((b) => b.cameraId));

  const openPicker = () => {
    setSelectedGroupId('g-root');
    setSearchQ('');
    setCheckedIds(address.boundCameras.map((b) => b.cameraId));
    setPickerOpen(true);
  };

  const handleSavePicker = () => {
    const now = formatNow();
    const added: BoundCameraItem[] = [];
    checkedIds.forEach((camId) => {
      if (existingIdSet.has(camId)) return;
      const cam = CAMERA_LIST.find((c) => c.id === camId);
      if (cam) {
        added.push({
          cameraId: cam.id,
          cameraName: cam.name,
          boundAt: now,
        });
      }
    });
    if (added.length === 0) {
      message.info('未新增关联摄像头');
      setPickerOpen(false);
      return;
    }
    onUpdateCameras(address.id, [...added, ...address.boundCameras]);
    message.success(`已增量关联 ${added.length} 个摄像头`);
    setPickerOpen(false);
  };

  const handleUnbind = (cameraId: string) => {
    const next = address.boundCameras.filter((item) => item.cameraId !== cameraId);
    onUpdateCameras(address.id, next);
    message.success('已解除摄像头关联');
  };

  const boundColumns: ColumnsType<BoundCameraItem> = [
    {
      title: '序号',
      width: 68,
      align: 'center',
      render: (_v, _r, idx) => idx + 1,
    },
    {
      title: '摄像头名称',
      dataIndex: 'cameraName',
    },
    {
      title: '关联时间',
      dataIndex: 'boundAt',
      width: 190,
    },
    {
      title: '操作',
      width: 110,
      align: 'center',
      render: (_v, record) => (
        <Popconfirm
          title={`确认解除与「${record.cameraName}」的关联？`}
          okText="解除"
          cancelText="取消"
          onConfirm={() => handleUnbind(record.cameraId)}
        >
          <Tooltip title="解除关联">
            <button type="button" className="acm-icon-btn is-danger" aria-label="解除关联">
              <Unlink size={15} />
            </button>
          </Tooltip>
        </Popconfirm>
      ),
    },
  ];

  const pickerColumns: ColumnsType<CameraItem> = [
    {
      title: '摄像头名称',
      dataIndex: 'name',
      render: (name: string, rec) => (
        <span>
          {name}{' '}
          {existingIdSet.has(rec.id) ? (
            <Tag color="blue" style={{ marginLeft: 6 }}>
              已关联
            </Tag>
          ) : null}
        </span>
      ),
    },
    {
      title: '种类',
      dataIndex: 'kind',
      width: 100,
    },
  ];

  return (
    <>
      <Drawer
        open={open}
        title="关联摄像头"
        width={760}
        onClose={onClose}
        footer={
          <div className="acm-drawer-footer">
            <Button type="primary" onClick={onClose}>
              关闭
            </Button>
          </div>
        }
      >
        <div className="acm-bind-head">
          <span className="acm-bind-tab">{address.location}</span>
          <Button type="primary" icon={<Link2 size={14} />} onClick={openPicker}>
            关联
          </Button>
        </div>

        <Table<BoundCameraItem>
          rowKey="cameraId"
          size="middle"
          columns={boundColumns}
          dataSource={sortedBound}
          pagination={{
            pageSize: 20,
            showTotal: (t) => `共 ${t} 条`,
            hideOnSinglePage: false,
          }}
          locale={{ emptyText: '暂未关联摄像头，点击右上角「关联」添加' }}
        />
      </Drawer>

      <Drawer
        open={pickerOpen}
        title={`选择摄像头 · ${address.location}`}
        width={760}
        onClose={() => setPickerOpen(false)}
        footer={
          <div className="acm-drawer-footer">
            <Button type="primary" onClick={handleSavePicker}>
              保存
            </Button>
            <Button onClick={() => setPickerOpen(false)}>取消</Button>
          </div>
        }
      >
        <div className="acm-picker-layout">
          <div className="acm-picker-tree">
            <p className="acm-picker-tree-title">摄像头分组</p>
            <Tree
              defaultExpandAll
              selectedKeys={[selectedGroupId]}
              treeData={treeData}
              onSelect={(keys) => {
                if (keys[0]) setSelectedGroupId(String(keys[0]));
              }}
            />
          </div>

          <div className="acm-picker-list">
            <div className="acm-picker-bar">
              <Input.Search
                allowClear
                placeholder="搜索摄像头名称或种类"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                style={{ width: 260 }}
              />
              <span className="acm-picker-count">
                已勾选 {checkedIds.length} 个（已关联节点不可重复保存）
              </span>
            </div>

            <Table<CameraItem>
              rowKey="id"
              size="small"
              columns={pickerColumns}
              dataSource={filteredCameras}
              pagination={false}
              scroll={{ y: 420 }}
              rowSelection={{
                selectedRowKeys: checkedIds,
                onChange: (keys) => setCheckedIds(keys.map(String)),
                getCheckboxProps: (record) => ({
                  disabled: existingIdSet.has(record.id),
                }),
              }}
            />
          </div>
        </div>
      </Drawer>
    </>
  );
}
