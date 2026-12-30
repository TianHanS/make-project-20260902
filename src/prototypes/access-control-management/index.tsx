/**
 * @name 门禁管理（门禁模块重构）
 *
 * 侧边菜单切换：门禁地址管理（含远程控制配置与关联摄像头）、门禁卡信息管理、门禁卡使用信息查询。
 */
import React, { useMemo, useState } from 'react';
import {
  App,
  Button,
  ConfigProvider,
  DatePicker,
  Input,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import zhCN from 'antd/locale/zh_CN';
import type { Dayjs } from 'dayjs';
import {
  CreditCard,
  DoorOpen,
  FileSearch,
  Monitor,
  Pencil,
  PlayCircle,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Video,
  Wrench,
} from 'lucide-react';
import AccessMonitorView from './components/AccessMonitorView';
import AccessPlaybackModal from './components/AccessPlaybackModal';
import AddressFormDrawer, { type AddressFormPayload } from './components/AddressFormDrawer';
import BindCameraModal from './components/BindCameraModal';
import CardFormDrawer from './components/CardFormDrawer';
import ControlPermissionDrawer, {
  type ControlPermissionPayload,
} from './components/ControlPermissionDrawer';
import OpsManagementView from './components/OpsManagementView';
import {
  CURRENT_USER,
  INITIAL_ADDRESSES,
  INITIAL_CARDS,
  INITIAL_USAGE_LOGS,
  formatNow,
  type AccessAddress,
  type AccessCard,
  type AccessUsageLog,
  type BoundCameraItem,
  type DoorState,
} from './data';
import './style.css';

const { RangePicker } = DatePicker;

type MenuKey = 'address' | 'card' | 'usage' | 'monitor' | 'ops';

function AccessControlApp() {
  const { message } = App.useApp();
  const [menu, setMenu] = useState<MenuKey>('address');

  /* ---------------- 门禁地址管理 ---------------- */
  const [addresses, setAddresses] = useState<AccessAddress[]>(INITIAL_ADDRESSES);
  const [addrCodeQ, setAddrCodeQ] = useState('');
  const [addrLocQ, setAddrLocQ] = useState('');
  const [appliedAddrCode, setAppliedAddrCode] = useState('');
  const [appliedAddrLoc, setAppliedAddrLoc] = useState('');
  const [addrDrawerOpen, setAddrDrawerOpen] = useState(false);
  const [editingAddr, setEditingAddr] = useState<AccessAddress | null>(null);
  const [bindAddrId, setBindAddrId] = useState<string | null>(null);
  const [permAddrId, setPermAddrId] = useState<string | null>(null);

  const filteredAddresses = useMemo(() => {
    const cq = appliedAddrCode.trim().toLowerCase();
    const lq = appliedAddrLoc.trim().toLowerCase();
    return addresses
      .filter((a) => {
        if (cq && !a.code.toLowerCase().includes(cq)) return false;
        if (lq && !a.location.toLowerCase().includes(lq)) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [addresses, appliedAddrCode, appliedAddrLoc]);

  const bindTarget = useMemo(
    () => addresses.find((a) => a.id === bindAddrId) ?? null,
    [addresses, bindAddrId],
  );

  const permTarget = useMemo(
    () => addresses.find((a) => a.id === permAddrId) ?? null,
    [addresses, permAddrId],
  );

  const handleSaveAddress = (payload: AddressFormPayload) => {
    const now = formatNow();
    if (editingAddr) {
      setAddresses((prev) =>
        prev.map((a) =>
          a.id === editingAddr.id
            ? {
                ...a,
                ...payload,
                updatedBy: CURRENT_USER,
                updatedAt: now,
              }
            : a,
        ),
      );
      message.success('门禁地址已更新');
    } else {
      const next: AccessAddress = {
        id: `addr-${Date.now()}`,
        ...payload,
        remoteControl: false,
        controlCommands: [],
        enabled: true,
        online: true,
        doorState: 'closed',
        createdBy: CURRENT_USER,
        createdAt: now,
        updatedBy: CURRENT_USER,
        updatedAt: now,
        boundCameras: [],
      };
      setAddresses((prev) => [next, ...prev]);
      message.success('门禁地址已新增');
    }
    setAddrDrawerOpen(false);
    setEditingAddr(null);
  };

  const handleToggleAddrEnabled = (id: string, enabled: boolean) => {
    const now = formatNow();
    setAddresses((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, enabled, updatedBy: CURRENT_USER, updatedAt: now } : a,
      ),
    );
    message.success(enabled ? '已启用该门禁地址' : '已禁用该门禁地址');
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    message.success('门禁地址已删除');
  };

  const handleUpdateBoundCameras = (addressId: string, nextCameras: BoundCameraItem[]) => {
    setAddresses((prev) =>
      prev.map((a) => (a.id === addressId ? { ...a, boundCameras: nextCameras } : a)),
    );
  };

  const handleSaveControlPermission = (
    addressId: string,
    payload: ControlPermissionPayload,
  ) => {
    const now = formatNow();
    setAddresses((prev) =>
      prev.map((a) =>
        a.id === addressId
          ? {
              ...a,
              ...payload,
              updatedBy: CURRENT_USER,
              updatedAt: now,
            }
          : a,
      ),
    );
    message.success('控制权限已保存');
    setPermAddrId(null);
  };

  const handleUpdateDoorState = (addressId: string, nextState: DoorState) => {
    setAddresses((prev) =>
      prev.map((a) => (a.id === addressId ? { ...a, doorState: nextState } : a)),
    );
  };

  const addressColumns: ColumnsType<AccessAddress> = [
    {
      title: '序号',
      width: 68,
      align: 'center',
      render: (_v, _r, idx) => idx + 1,
    },
    {
      title: '门禁位置编号',
      dataIndex: 'code',
      sorter: (a, b) => a.code.localeCompare(b.code),
    },
    {
      title: '门禁位置',
      dataIndex: 'location',
      sorter: (a, b) => a.location.localeCompare(b.location, 'zh-CN'),
    },
    {
      title: '创建人',
      dataIndex: 'createdBy',
      width: 110,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 175,
      defaultSortOrder: 'descend',
      sorter: (a, b) => a.createdAt.localeCompare(b.createdAt),
    },
    {
      title: '修改人',
      dataIndex: 'updatedBy',
      width: 110,
    },
    {
      title: '修改时间',
      dataIndex: 'updatedAt',
      width: 175,
      sorter: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      width: 96,
      align: 'center',
      render: (enabled: boolean, rec) => (
        <Switch
          checked={enabled}
          checkedChildren="启用"
          unCheckedChildren="禁用"
          onChange={(v) => handleToggleAddrEnabled(rec.id, v)}
        />
      ),
    },
    {
      title: '操作',
      width: 160,
      align: 'center',
      render: (_v, rec) => (
        <span className="acm-actions">
          <Tooltip title="编辑">
            <button
              type="button"
              className="acm-icon-btn"
              aria-label="编辑门禁地址"
              onClick={() => {
                setEditingAddr(rec);
                setAddrDrawerOpen(true);
              }}
            >
              <Pencil size={15} />
            </button>
          </Tooltip>
          <Tooltip title="控制权限">
            <button
              type="button"
              className="acm-icon-btn"
              aria-label="控制权限"
              onClick={() => setPermAddrId(rec.id)}
            >
              <SlidersHorizontal size={15} />
            </button>
          </Tooltip>
          <Tooltip title={`关联摄像头（已关联 ${rec.boundCameras.length}）`}>
            <button
              type="button"
              className="acm-icon-btn"
              aria-label="关联摄像头"
              onClick={() => setBindAddrId(rec.id)}
            >
              <Video size={15} />
            </button>
          </Tooltip>
          <Popconfirm
            title={`确认删除门禁「${rec.location}」？`}
            okText="删除"
            cancelText="取消"
            onConfirm={() => handleDeleteAddress(rec.id)}
          >
            <Tooltip title="删除">
              <button type="button" className="acm-icon-btn is-danger" aria-label="删除门禁地址">
                <Trash2 size={15} />
              </button>
            </Tooltip>
          </Popconfirm>
        </span>
      ),
    },
  ];

  /* ---------------- 门禁卡信息管理 ---------------- */
  const [cards, setCards] = useState<AccessCard[]>(INITIAL_CARDS);
  const [cardNoQ, setCardNoQ] = useState('');
  const [holderQ, setHolderQ] = useState('');
  const [appliedCardNo, setAppliedCardNo] = useState('');
  const [appliedHolder, setAppliedHolder] = useState('');
  const [cardDrawerOpen, setCardDrawerOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<AccessCard | null>(null);

  const filteredCards = useMemo(() => {
    const nq = appliedCardNo.trim().toLowerCase();
    const hq = appliedHolder.trim().toLowerCase();
    return cards.filter((c) => {
      if (nq && !c.cardNo.toLowerCase().includes(nq)) return false;
      if (hq && !c.holderName.toLowerCase().includes(hq)) return false;
      return true;
    });
  }, [cards, appliedCardNo, appliedHolder]);

  const handleSaveCard = (payload: { cardNo: string; holderName: string }) => {
    const now = formatNow();
    if (editingCard) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === editingCard.id
            ? { ...c, ...payload, updatedBy: CURRENT_USER, updatedAt: now }
            : c,
        ),
      );
      message.success('门禁卡信息已更新');
    } else {
      const next: AccessCard = {
        id: `card-${Date.now()}`,
        ...payload,
        createdBy: CURRENT_USER,
        createdAt: now,
        updatedBy: CURRENT_USER,
        updatedAt: now,
      };
      setCards((prev) => [next, ...prev]);
      message.success('门禁卡信息已新增');
    }
    setCardDrawerOpen(false);
    setEditingCard(null);
  };

  const handleDeleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    message.success('门禁卡已删除');
  };

  const cardColumns: ColumnsType<AccessCard> = [
    {
      title: '序号',
      width: 68,
      align: 'center',
      render: (_v, _r, idx) => idx + 1,
    },
    {
      title: '卡编号',
      dataIndex: 'cardNo',
    },
    {
      title: '人员名字',
      dataIndex: 'holderName',
    },
    {
      title: '创建人',
      dataIndex: 'createdBy',
      width: 110,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 175,
    },
    {
      title: '修改人',
      dataIndex: 'updatedBy',
      width: 110,
    },
    {
      title: '修改时间',
      dataIndex: 'updatedAt',
      width: 175,
    },
    {
      title: '操作',
      width: 100,
      align: 'center',
      render: (_v, rec) => (
        <span className="acm-actions">
          <Tooltip title="编辑">
            <button
              type="button"
              className="acm-icon-btn"
              aria-label="编辑门禁卡"
              onClick={() => {
                setEditingCard(rec);
                setCardDrawerOpen(true);
              }}
            >
              <Pencil size={15} />
            </button>
          </Tooltip>
          <Popconfirm
            title={`确认删除门禁卡「${rec.cardNo}」？`}
            okText="删除"
            cancelText="取消"
            onConfirm={() => handleDeleteCard(rec.id)}
          >
            <Tooltip title="删除">
              <button type="button" className="acm-icon-btn is-danger" aria-label="删除门禁卡">
                <Trash2 size={15} />
              </button>
            </Tooltip>
          </Popconfirm>
        </span>
      ),
    },
  ];

  /* ---------------- 门禁卡使用信息查询 ---------------- */
  const [usageLogs, setUsageLogs] = useState<AccessUsageLog[]>(INITIAL_USAGE_LOGS);
  const [usageHolderQ, setUsageHolderQ] = useState('');
  const [usageLocQ, setUsageLocQ] = useState<string | undefined>(undefined);
  const [usageRange, setUsageRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [playbackLogId, setPlaybackLogId] = useState<string | null>(null);
  const [appliedUsage, setAppliedUsage] = useState<{
    holder: string;
    location?: string;
    start?: string;
    end?: string;
  }>({ holder: '' });

  const locationFilterOptions = useMemo(() => {
    const names = Array.from(new Set(addresses.map((a) => a.location)));
    return [
      ...names.map((loc) => ({ value: loc, label: loc })),
      { value: '未识别', label: '未识别' },
    ];
  }, [addresses]);

  const filteredUsageLogs = useMemo(() => {
    const hq = appliedUsage.holder.trim().toLowerCase();
    return usageLogs.filter((log) => {
      if (hq && !log.holderName.toLowerCase().includes(hq)) return false;
      if (appliedUsage.location && log.location !== appliedUsage.location) return false;
      if (appliedUsage.start && log.operatedAt < appliedUsage.start) return false;
      if (appliedUsage.end && log.operatedAt > appliedUsage.end) return false;
      return true;
    });
  }, [usageLogs, appliedUsage]);

  const usageColumns: ColumnsType<AccessUsageLog> = [
    {
      title: '序号',
      width: 68,
      align: 'center',
      render: (_v, _r, idx) => idx + 1,
    },
    {
      title: '门禁位置',
      dataIndex: 'location',
      render: (loc: string) =>
        loc === '未识别' ? <Tag color="warning">未识别</Tag> : loc,
    },
    {
      title: '门禁位置编号',
      dataIndex: 'addressCode',
      width: 150,
    },
    {
      title: '刷卡编号',
      dataIndex: 'cardNo',
      width: 145,
    },
    {
      title: '人员名字',
      dataIndex: 'holderName',
      width: 110,
      render: (name: string) =>
        name === '未识别' ? <Tag color="warning">未识别</Tag> : name,
    },
    {
      title: '描述（操作结果）',
      dataIndex: 'description',
    },
    {
      title: '操作时间',
      dataIndex: 'operatedAt',
      width: 175,
    },
    {
      title: '操作',
      width: 80,
      align: 'center',
      render: (_v, rec) => {
        const addr = rec.addressId ? addresses.find((a) => a.id === rec.addressId) : undefined;
        const canPlay = !!addr && addr.boundCameras.length > 0;
        return (
          <Tooltip title={canPlay ? '视频回放（操作时间前后 30 秒）' : '门禁点未关联相关监控设备'}>
            <span className="acm-icon-btn-wrap">
              <button
                type="button"
                className="acm-icon-btn"
                aria-label="视频回放"
                disabled={!canPlay}
                onClick={() => setPlaybackLogId(rec.id)}
              >
                <PlayCircle size={15} />
              </button>
            </span>
          </Tooltip>
        );
      },
    },
  ];

  const playbackLog = usageLogs.find((l) => l.id === playbackLogId) ?? null;
  const playbackAddr = playbackLog?.addressId
    ? addresses.find((a) => a.id === playbackLog.addressId) ?? null
    : null;

  return (
    <div className="acm-layout">
      <aside className="acm-sider">
        <div className="acm-brand">
          <span className="acm-brand-icon">
            <ShieldCheck size={18} />
          </span>
          <div>
            <div className="acm-brand-title">门禁管理</div>
            <div className="acm-brand-sub">燃料集控平台</div>
          </div>
        </div>

        <nav className="acm-menu" aria-label="门禁管理菜单">
          <button
            type="button"
            className={`acm-menu-item${menu === 'address' ? ' is-active' : ''}`}
            onClick={() => setMenu('address')}
          >
            <DoorOpen size={16} />
            <span>门禁地址管理</span>
          </button>
          <button
            type="button"
            className={`acm-menu-item${menu === 'card' ? ' is-active' : ''}`}
            onClick={() => setMenu('card')}
          >
            <CreditCard size={16} />
            <span>门禁卡信息管理</span>
          </button>
          <button
            type="button"
            className={`acm-menu-item${menu === 'usage' ? ' is-active' : ''}`}
            onClick={() => setMenu('usage')}
          >
            <FileSearch size={16} />
            <span>门禁卡使用信息查询</span>
          </button>
          <button
            type="button"
            className={`acm-menu-item${menu === 'monitor' ? ' is-active' : ''}`}
            onClick={() => setMenu('monitor')}
          >
            <Monitor size={16} />
            <span>门禁监控</span>
          </button>
          <button
            type="button"
            className={`acm-menu-item${menu === 'ops' ? ' is-active' : ''}`}
            onClick={() => setMenu('ops')}
          >
            <Wrench size={16} />
            <span>运维管理</span>
          </button>
        </nav>
      </aside>

      <main className={`acm-main${menu === 'monitor' ? ' is-dark' : ''}`}>
        {menu === 'address' ? (
          <div className="acm-card">
            <div className="acm-header">
              <h1 className="acm-page-title">门禁地址管理</h1>
              <div className="acm-filters">
                <Input
                  allowClear
                  placeholder="门禁位置编号"
                  value={addrCodeQ}
                  onChange={(e) => setAddrCodeQ(e.target.value)}
                  onPressEnter={() => {
                    setAppliedAddrCode(addrCodeQ);
                    setAppliedAddrLoc(addrLocQ);
                  }}
                  style={{ width: 170 }}
                />
                <Input
                  allowClear
                  placeholder="门禁位置"
                  value={addrLocQ}
                  onChange={(e) => setAddrLocQ(e.target.value)}
                  onPressEnter={() => {
                    setAppliedAddrCode(addrCodeQ);
                    setAppliedAddrLoc(addrLocQ);
                  }}
                  style={{ width: 170 }}
                />
                <Button
                  onClick={() => {
                    setAppliedAddrCode(addrCodeQ);
                    setAppliedAddrLoc(addrLocQ);
                  }}
                >
                  查询
                </Button>
              </div>
            </div>

            <div className="acm-toolbar">
              <Button
                type="primary"
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditingAddr(null);
                  setAddrDrawerOpen(true);
                }}
              >
                新增
              </Button>
              <span className="acm-toolbar-tip">
                默认按创建时间逆序；表头支持按编号、位置、修改时间、创建时间全量排序
              </span>
            </div>

            <Table<AccessAddress>
              rowKey="id"
              size="middle"
              columns={addressColumns}
              dataSource={filteredAddresses}
              pagination={{
                defaultPageSize: 20,
                showSizeChanger: true,
                showTotal: (total, range) =>
                  `共 ${total} 条记录 第 ${Math.ceil(range[0] / 20)} / ${Math.max(1, Math.ceil(total / 20))} 页`,
              }}
            />
          </div>
        ) : null}

        {menu === 'card' ? (
          <div className="acm-card">
            <div className="acm-header">
              <h1 className="acm-page-title">门禁卡信息管理</h1>
              <div className="acm-filters">
                <Input
                  allowClear
                  placeholder="门禁卡编号"
                  value={cardNoQ}
                  onChange={(e) => setCardNoQ(e.target.value)}
                  onPressEnter={() => {
                    setAppliedCardNo(cardNoQ);
                    setAppliedHolder(holderQ);
                  }}
                  style={{ width: 170 }}
                />
                <Input
                  allowClear
                  placeholder="人员名字"
                  value={holderQ}
                  onChange={(e) => setHolderQ(e.target.value)}
                  onPressEnter={() => {
                    setAppliedCardNo(cardNoQ);
                    setAppliedHolder(holderQ);
                  }}
                  style={{ width: 170 }}
                />
                <Button
                  onClick={() => {
                    setAppliedCardNo(cardNoQ);
                    setAppliedHolder(holderQ);
                  }}
                >
                  查询
                </Button>
              </div>
            </div>

            <div className="acm-toolbar">
              <Button
                type="primary"
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditingCard(null);
                  setCardDrawerOpen(true);
                }}
              >
                新增
              </Button>
            </div>

            <Table<AccessCard>
              rowKey="id"
              size="middle"
              columns={cardColumns}
              dataSource={filteredCards}
              pagination={{
                defaultPageSize: 20,
                showSizeChanger: true,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
            />
          </div>
        ) : null}

        {menu === 'usage' ? (
          <div className="acm-card">
            <div className="acm-header">
              <h1 className="acm-page-title">门禁卡使用信息查询</h1>
              <div className="acm-filters">
                <Input
                  allowClear
                  placeholder="人员名称"
                  value={usageHolderQ}
                  onChange={(e) => setUsageHolderQ(e.target.value)}
                  style={{ width: 150 }}
                />
                <Select
                  allowClear
                  placeholder="选择门禁位置"
                  value={usageLocQ}
                  options={locationFilterOptions}
                  onChange={(v) => setUsageLocQ(v)}
                  style={{ width: 170 }}
                />
                <RangePicker
                  showTime
                  value={usageRange}
                  onChange={(vals) => setUsageRange(vals)}
                  placeholder={['开始操作时间', '结束操作时间']}
                />
                <Button
                  type="primary"
                  onClick={() =>
                    setAppliedUsage({
                      holder: usageHolderQ,
                      location: usageLocQ,
                      start: usageRange?.[0]?.format('YYYY-MM-DD HH:mm:ss'),
                      end: usageRange?.[1]?.format('YYYY-MM-DD HH:mm:ss'),
                    })
                  }
                >
                  查询
                </Button>
              </div>
            </div>

            <Table<AccessUsageLog>
              rowKey="id"
              size="middle"
              columns={usageColumns}
              dataSource={filteredUsageLogs}
              pagination={{
                defaultPageSize: 20,
                showSizeChanger: true,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
            />
          </div>
        ) : null}

        {menu === 'monitor' ? (
          <AccessMonitorView
            addresses={addresses}
            onUpdateDoorState={handleUpdateDoorState}
            onAppendUsageLog={(log) => setUsageLogs((prev) => [log, ...prev])}
          />
        ) : null}

        {menu === 'ops' ? <OpsManagementView /> : null}
      </main>

      <AddressFormDrawer
        open={addrDrawerOpen}
        editing={editingAddr}
        existingCodes={addresses.map((a) => a.code)}
        onClose={() => {
          setAddrDrawerOpen(false);
          setEditingAddr(null);
        }}
        onSave={handleSaveAddress}
      />

      <AccessPlaybackModal
        log={playbackLog}
        address={playbackAddr}
        onClose={() => setPlaybackLogId(null)}
      />

      <BindCameraModal
        open={!!bindTarget}
        address={bindTarget}
        onClose={() => setBindAddrId(null)}
        onUpdateCameras={handleUpdateBoundCameras}
      />

      <ControlPermissionDrawer
        open={!!permTarget}
        address={permTarget}
        onClose={() => setPermAddrId(null)}
        onSave={handleSaveControlPermission}
      />

      <CardFormDrawer
        open={cardDrawerOpen}
        editing={editingCard}
        existingCardNos={cards.map((c) => c.cardNo)}
        onClose={() => {
          setCardDrawerOpen(false);
          setEditingCard(null);
        }}
        onSave={handleSaveCard}
      />
    </div>
  );
}

export default function Component() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#1677ff' } }}>
      <App>
        <AccessControlApp />
      </App>
    </ConfigProvider>
  );
}
