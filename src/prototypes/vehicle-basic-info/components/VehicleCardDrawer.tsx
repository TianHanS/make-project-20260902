/**
 * 车辆办卡抽屉：输入框内读卡；下方卡号解绑 / 绑卡（有卡可读卡并覆盖更新）
 */
import React, { useEffect, useState } from 'react';
import { Button, Drawer, Input, Popconfirm, Space, Tooltip, message } from 'antd';
import { CreditCardOutlined, DeleteOutlined, LinkOutlined } from '@ant-design/icons';
import { mockReadCard, mockSaveCard, type VehicleRecord } from '../data';

interface Props {
  open: boolean;
  vehicle: VehicleRecord | null;
  vehicles: VehicleRecord[];
  onClose: () => void;
  onVehiclesChange: (list: VehicleRecord[]) => void;
}

const VehicleCardDrawer: React.FC<Props> = ({
  open,
  vehicle,
  vehicles,
  onClose,
  onVehiclesChange,
}) => {
  /** 抽屉内编辑中的卡号（读卡后可能尚未绑卡） */
  const [draftCard, setDraftCard] = useState('');
  /** 打开时车辆已持久化的卡号 */
  const [boundCard, setBoundCard] = useState('');
  const [reading, setReading] = useState(false);
  const [binding, setBinding] = useState(false);
  const [unbinding, setUnbinding] = useState(false);

  useEffect(() => {
    if (!open || !vehicle) return;
    setBoundCard(vehicle.cardNo || '');
    setDraftCard(vehicle.cardNo || '');
    setReading(false);
    setBinding(false);
    setUnbinding(false);
  }, [open, vehicle]);

  if (!vehicle) return null;

  const hasBoundCard = !!boundCard.trim();
  const draft = draftCard.trim();
  const bound = boundCard.trim();
  /** 存在已维护卡号时可解绑 */
  const canUnbind = hasBoundCard;
  /** 读卡写入的新卡号与已绑卡号不同时可绑卡（含首次绑定与覆盖更新） */
  const canBind = !!draft && draft !== bound;

  const handleRead = async () => {
    setReading(true);
    const res = await mockReadCard();
    setReading(false);
    if (!res.ok) {
      message.error(res.reason);
      return;
    }
    setDraftCard(res.cardNo);
    message.success(`读卡成功：${res.cardNo}`);
  };

  const handleBind = async () => {
    const card = draftCard.trim();
    if (!card) return;
    const isOverwrite = !!boundCard.trim();
    setBinding(true);
    const res = await mockSaveCard(vehicle.id, card, vehicles);
    setBinding(false);
    if (!res.ok) {
      message.error(res.reason);
      return;
    }
    onVehiclesChange(res.list);
    message.success(isOverwrite ? '卡号已覆盖更新' : '绑卡成功');
    onClose();
  };

  const handleUnbind = async () => {
    setUnbinding(true);
    const res = await mockSaveCard(vehicle.id, '', vehicles);
    setUnbinding(false);
    if (!res.ok) {
      message.error(res.reason);
      return;
    }
    onVehiclesChange(res.list);
    setBoundCard('');
    setDraftCard('');
    message.success('已解绑卡号');
  };

  return (
    <Drawer
      title="车辆办卡"
      open={open}
      onClose={onClose}
      width={440}
      destroyOnClose
      maskClosable={false}
      footer={
        <div className="vbi-drawer-foot">
          <Button onClick={onClose}>关闭</Button>
        </div>
      }
    >
      <div className="vbi-card-form">
        <div className="vbi-field">
          <label>车牌号</label>
          <Input value={vehicle.plate} readOnly disabled />
        </div>

        <div className="vbi-field">
          <label>卡号</label>
          <Input
            className="vbi-drawer-card"
            value={draftCard}
            readOnly
            placeholder="请点击读卡获取卡号"
            suffix={
              <Tooltip title="请先将卡片放置在读卡器上，再点击读卡；已有卡号时读卡可覆盖后再绑卡">
                <Button
                  type="link"
                  size="small"
                  className="vbi-filter-read-btn"
                  icon={<CreditCardOutlined />}
                  loading={reading}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleRead();
                  }}
                >
                  读卡
                </Button>
              </Tooltip>
            }
          />
        </div>

        <div className="vbi-card-actions">
          <Space wrap>
            <Popconfirm
              title="确认解绑此卡？"
              description="解绑后将清除该车辆卡号信息，可再次读卡绑卡。"
              okText="确认解绑"
              cancelText="取消"
              okButtonProps={{ danger: true, loading: unbinding }}
              disabled={!canUnbind}
              onConfirm={handleUnbind}
            >
              <Button danger disabled={!canUnbind} loading={unbinding} icon={<DeleteOutlined />}>
                卡号解绑
              </Button>
            </Popconfirm>

            <Button
              type="primary"
              disabled={!canBind}
              loading={binding}
              icon={<LinkOutlined />}
              onClick={handleBind}
            >
              绑卡
            </Button>
          </Space>
        </div>
      </div>
    </Drawer>
  );
};

export default VehicleCardDrawer;
