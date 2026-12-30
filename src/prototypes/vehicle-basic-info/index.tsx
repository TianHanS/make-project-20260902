/**
 * @name 车辆基本信息管理
 *
 * 车辆台账列表 + 办卡侧边抽屉（绑卡 / 解绑）
 */
import React, { useMemo, useState } from 'react';
import {
  Button,
  ConfigProvider,
  DatePicker,
  Input,
  Pagination,
  Select,
  Space,
  Switch,
  Table,
  Tooltip,
  message,
} from 'antd';
import {
  CarOutlined,
  CopyOutlined,
  CreditCardOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileSearchOutlined,
  PlusOutlined,
  StopOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import dayjs, { type Dayjs } from 'dayjs';
import type { ColumnsType } from 'antd/es/table';
import './style.css';
import VehicleCardDrawer from './components/VehicleCardDrawer';
import {
  CONFIRM_OPTIONS,
  ENABLE_OPTIONS,
  VEHICLE_TYPE_OPTIONS,
  loadVehicles,
  mockReadCard,
  readCardOpEnabled,
  writeCardOpEnabled,
  type VehicleRecord,
  type VehicleType,
} from './data';

const { RangePicker } = DatePicker;

interface Filters {
  createdRange: [Dayjs | null, Dayjs | null] | null;
  plate: string;
  cardNo: string;
  vehicleType?: VehicleType;
  confirmStatus: string;
  enableStatus: string;
}

const emptyFilters = (): Filters => ({
  createdRange: null,
  plate: '',
  cardNo: '',
  vehicleType: undefined,
  confirmStatus: '',
  enableStatus: '',
});

const Component: React.FC = () => {
  const [vehicles, setVehicles] = useState<VehicleRecord[]>(() => loadVehicles());
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [cardOpEnabled, setCardOpEnabled] = useState(() => readCardOpEnabled());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [active, setActive] = useState<VehicleRecord | null>(null);
  const [filterReading, setFilterReading] = useState(false);

  const filtered = useMemo(() => {
    return vehicles.filter((v) => {
      const plateKey = applied.plate.trim().toUpperCase();
      if (plateKey && !v.plate.toUpperCase().includes(plateKey)) return false;
      const cardKey = applied.cardNo.trim().toUpperCase();
      if (cardKey && !v.cardNo.toUpperCase().includes(cardKey)) return false;
      if (applied.vehicleType && v.vehicleType !== applied.vehicleType) return false;
      if (applied.confirmStatus && v.confirmStatus !== applied.confirmStatus) return false;
      if (applied.enableStatus && v.enableStatus !== applied.enableStatus) return false;
      if (applied.createdRange?.[0] && applied.createdRange?.[1]) {
        const t = dayjs(v.createdAt);
        if (t.isBefore(applied.createdRange[0], 'day') || t.isAfter(applied.createdRange[1], 'day')) {
          return false;
        }
      }
      return true;
    });
  }, [vehicles, applied]);

  const readFilterCard = async () => {
    setFilterReading(true);
    const res = await mockReadCard();
    setFilterReading(false);
    if (!res.ok) {
      message.error(res.reason);
      return;
    }
    setDraft((prev) => ({ ...prev, cardNo: res.cardNo }));
    message.success(`已读卡：${res.cardNo}`);
  };

  const pageData = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const openCardDrawer = (row: VehicleRecord) => {
    setActive(row);
    setDrawerOpen(true);
  };

  const columns: ColumnsType<VehicleRecord> = [
    {
      title: '序号',
      width: 64,
      render: (_, __, i) => (page - 1) * pageSize + i + 1,
    },
    {
      title: '车牌号码',
      dataIndex: 'plate',
      width: 130,
      render: (plate: string, row) => (
        <span className="vbi-plate-cell">
          {plate}
          {row.isNew ? <span className="vbi-new-tag">新</span> : null}
        </span>
      ),
    },
    { title: '车辆类型', dataIndex: 'vehicleType', width: 90 },
    { title: '额定载重', dataIndex: 'ratedLoad', width: 90 },
    { title: '厢长', dataIndex: 'boxLength', width: 72 },
    { title: '厢宽', dataIndex: 'boxWidth', width: 72 },
    { title: '车厢壁厚', dataIndex: 'wallThickness', width: 90 },
    { title: '尾部档板长度', dataIndex: 'tailgateLength', width: 110 },
    { title: '底板高', dataIndex: 'floorHeight', width: 80 },
    { title: '拉筋', dataIndex: 'tensionRod', width: 64 },
    { title: '创建时间', dataIndex: 'createdAt', width: 160 },
    {
      title: '操作',
      key: 'ops',
      width: cardOpEnabled ? 168 : 140,
      fixed: 'right',
      render: (_, row) => (
        <div className="vbi-ops">
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => message.info('编辑为占位，本轮聚焦办卡')}
            />
          </Tooltip>
          <Tooltip title={row.enableStatus === 'enabled' ? '禁用' : '启用'}>
            <Button
              type="text"
              size="small"
              icon={<StopOutlined />}
              onClick={() => message.info('启停为占位，办卡不区分启停状态')}
            />
          </Tooltip>
          <Tooltip title="详情">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => message.info('详情为占位')}
            />
          </Tooltip>
          <Tooltip title="日志">
            <Button
              type="text"
              size="small"
              icon={<FileSearchOutlined />}
              onClick={() => message.info('日志为占位')}
            />
          </Tooltip>
          <Tooltip title="复制">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => message.info('复制为占位')}
            />
          </Tooltip>
          {cardOpEnabled ? (
            <Tooltip title="车辆办卡">
              <Button
                type="text"
                size="small"
                className="is-card-op"
                icon={<CreditCardOutlined />}
                onClick={() => openCardDrawer(row)}
              />
            </Tooltip>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: { colorPrimary: '#1677ff', borderRadius: 6 },
      }}
    >
      <div className="vbi-root">
        <div className="vbi-page-title">
          <div className="vbi-page-title-left">
            <span className="vbi-title-icon" aria-hidden>
              <CarOutlined />
            </span>
            <h1>车辆基本信息</h1>
          </div>
          <label className="vbi-perm-switch">
            <span>办卡权限</span>
            <Switch
              checked={cardOpEnabled}
              checkedChildren="开"
              unCheckedChildren="关"
              onChange={(on) => {
                setCardOpEnabled(on);
                writeCardOpEnabled(on);
                if (!on) {
                  setDrawerOpen(false);
                  setActive(null);
                }
                message.success(on ? '已开启办卡按钮权限' : '已关闭办卡按钮权限');
              }}
            />
          </label>
        </div>

        <div className="vbi-filter-bar">
          <div className="vbi-filter-row">
            <span className="vbi-filter-label">车辆创建时间</span>
            <RangePicker
              value={draft.createdRange}
              onChange={(v) =>
                setDraft((prev) => ({
                  ...prev,
                  createdRange: v as Filters['createdRange'],
                }))
              }
            />
            <span className="vbi-filter-label">车牌号码</span>
            <Input
              style={{ width: 140 }}
              allowClear
              placeholder="请输入"
              value={draft.plate}
              onChange={(e) => setDraft((prev) => ({ ...prev, plate: e.target.value }))}
            />
            <span className="vbi-filter-label">卡号</span>
            <Input
              className="vbi-filter-card"
              style={{ width: 200 }}
              allowClear
              placeholder="请输入或读卡"
              value={draft.cardNo}
              onChange={(e) => setDraft((prev) => ({ ...prev, cardNo: e.target.value }))}
              suffix={
                <Tooltip title="请先将卡片放置在读卡器上，再点击读卡">
                  <Button
                    type="link"
                    size="small"
                    className="vbi-filter-read-btn"
                    icon={<CreditCardOutlined />}
                    loading={filterReading}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void readFilterCard();
                    }}
                  >
                    读卡
                  </Button>
                </Tooltip>
              }
            />
            <span className="vbi-filter-label">车辆类型</span>
            <Select
              allowClear
              placeholder="请选择"
              style={{ width: 120 }}
              value={draft.vehicleType}
              options={VEHICLE_TYPE_OPTIONS.map((t) => ({ value: t, label: t }))}
              onChange={(vehicleType) => setDraft((prev) => ({ ...prev, vehicleType }))}
            />
            <span className="vbi-filter-label">确认状态</span>
            <Select
              style={{ width: 120 }}
              value={draft.confirmStatus}
              options={CONFIRM_OPTIONS}
              onChange={(confirmStatus) => setDraft((prev) => ({ ...prev, confirmStatus }))}
            />
            <span className="vbi-filter-label">启用状态</span>
            <Select
              style={{ width: 120 }}
              value={draft.enableStatus}
              options={ENABLE_OPTIONS}
              onChange={(enableStatus) => setDraft((prev) => ({ ...prev, enableStatus }))}
            />
            <Button
              type="primary"
              onClick={() => {
                setApplied({ ...draft });
                setPage(1);
              }}
            >
              查询
            </Button>
          </div>
        </div>

        <div className="vbi-toolbar">
          <Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => message.info('新增为占位')}>
              新增
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => message.info('导入为占位')}>
              导入
            </Button>
            <Button icon={<DownloadOutlined />} onClick={() => message.info('导出为占位')}>
              导出
            </Button>
          </Space>
        </div>

        <div className="vbi-table-wrap">
          <Table
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={pageData}
            pagination={false}
            scroll={{ x: 1280 }}
          />
        </div>

        <div className="vbi-pagination">
          <Pagination
            current={page}
            pageSize={pageSize}
            total={filtered.length}
            showSizeChanger
            showQuickJumper
            showTotal={(t) => `共 ${t} 条`}
            pageSizeOptions={['10', '20', '50']}
            onChange={(p, ps) => {
              setPage(p);
              setPageSize(ps);
            }}
          />
        </div>

        <VehicleCardDrawer
          open={drawerOpen}
          vehicle={active ? vehicles.find((v) => v.id === active.id) ?? active : null}
          vehicles={vehicles}
          onClose={() => {
            setDrawerOpen(false);
            setActive(null);
          }}
          onVehiclesChange={(list) => {
            setVehicles(list);
            setActive((prev) => (prev ? list.find((v) => v.id === prev.id) ?? prev : null));
          }}
        />
      </div>
    </ConfigProvider>
  );
};

export default Component;
