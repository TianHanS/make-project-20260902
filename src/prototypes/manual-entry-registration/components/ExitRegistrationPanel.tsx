/**
 * 人工出厂登记：表单 + 已出厂列表 + 道闸反馈 + 磅单预览
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_EXIT_CARDS,
  DEMO_RECOGNIZED_PLATES,
  INITIAL_EXIT_RECORDS,
  PENDING_EXITS,
  lookupPendingExitByCard,
  lookupPendingExitByPlate,
  nextExitSerial,
  type ExitRecord,
  type FieldConfig,
  type FieldKey,
  type OperationKey,
  type PendingExitVehicle,
  type SiteConfig,
  isCardNoReadEditable,
  isFieldEditable,
  isFieldVisible,
  isOperationEnabled,
} from '../data';
import { ClearOutlined } from './icons';
import {
  Button,
  Space,
  Spin,
  Table,
  formatDateTime,
  message,
  parseTime,
  type ColumnsType,
} from './ui';
import FormFieldRow from './FormFieldRow';
import PlateInput from './PlateInput';
import VehicleCardField from './VehicleCardField';
import WeighbillPreview, { type WeighbillData } from './WeighbillPreview';

interface ExitFormValues {
  plate?: string;
  vehicleCard?: string;
  supplier?: string;
  mine?: string;
  coalType?: string;
  productName?: string;
  transporter?: string;
  net?: number | null;
  gross?: number | null;
  tare?: number | null;
}

const emptyExitForm = (): ExitFormValues => ({
  plate: undefined,
  vehicleCard: undefined,
  supplier: undefined,
  mine: undefined,
  coalType: undefined,
  productName: undefined,
  transporter: undefined,
  net: null,
  gross: null,
  tare: null,
});

let recognizeCursor = 0;

interface Props {
  site: SiteConfig;
  fieldCfg: Partial<Record<FieldKey, FieldConfig>>;
  opCfg: Partial<Record<OperationKey, boolean>>;
}

const ExitRegistrationPanel: React.FC<Props> = ({ site, fieldCfg, opCfg }) => {
  const [values, setValues] = useState<ExitFormValues>(emptyExitForm);
  const [records, setRecords] = useState<ExitRecord[]>(INITIAL_EXIT_RECORDS);
  const [submitting, setSubmitting] = useState(false);
  const [gateHint, setGateHint] = useState<string | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [billData, setBillData] = useState<WeighbillData | null>(null);
  const listBodyRef = useRef<HTMLDivElement>(null);
  const [tableY, setTableY] = useState(180);
  const plateEmptyRef = useRef(true);

  plateEmptyRef.current = !values.plate?.trim();

  const patch = (next: Partial<ExitFormValues>) => setValues((prev) => ({ ...prev, ...next }));

  const showField = (key: FieldKey) => isFieldVisible(key, fieldCfg);
  const editField = (key: FieldKey) => isFieldEditable(key, fieldCfg);
  const showOp = (key: OperationKey) => isOperationEnabled(key, opCfg);
  const cardNoReadEditable = isCardNoReadEditable(fieldCfg.FIELD_cardNo);

  useEffect(() => {
    setValues(emptyExitForm());
    setGateHint(null);
  }, [site.id]);

  const applyPending = (hit: PendingExitVehicle) => {
    setValues({
      plate: hit.plate,
      vehicleCard: hit.vehicleCard,
      supplier: hit.supplier,
      mine: hit.mine,
      coalType: hit.coalType,
      productName: hit.productName,
      transporter: hit.transporter,
      net: hit.net,
      gross: hit.gross,
      tare: hit.tare,
    });
  };

  const fillFromPending = (hit: PendingExitVehicle | null, plateOrCard: string) => {
    if (!hit) {
      if (/^[\u4e00-\u9fa5A-Z0-9]+$/i.test(plateOrCard) && plateOrCard.length >= 7) {
        patch({ plate: plateOrCard });
        message.warning('未查到该车辆待出厂信息');
      } else {
        patch({ vehicleCard: plateOrCard });
        message.warning('未查到该卡号关联车辆信息');
      }
      return;
    }
    applyPending(hit);
    message.success(`已加载 ${hit.plate} 待出厂计量信息`);
  };

  const fillFromPlate = (plate: string) => {
    fillFromPending(lookupPendingExitByPlate(plate, site.id), plate);
  };

  const fillFromCard = (cardNo: string) => {
    const key = cardNo.trim();
    if (!key) {
      message.warning('请刷卡');
      return;
    }
    fillFromPending(lookupPendingExitByCard(key, site.id), key);
  };

  /** 车牌识别：仅输入框为空时自动填充 */
  useEffect(() => {
    const pushRecognize = () => {
      if (!plateEmptyRef.current) return;
      if (!showField('FIELD_vehicleNo')) return;
      if (cardNoReadEditable) return;
      const plate = DEMO_RECOGNIZED_PLATES[recognizeCursor % DEMO_RECOGNIZED_PLATES.length];
      recognizeCursor += 1;
      if (!plateEmptyRef.current) return;
      fillFromPending(lookupPendingExitByPlate(plate, site.id), plate);
    };
    const first = window.setTimeout(pushRecognize, 4500);
    const timer = window.setInterval(pushRecognize, 12000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site.id, cardNoReadEditable]);

  const validateExit = (): boolean => {
    if (!values.plate?.trim()) {
      message.error('请填写车牌号码');
      return false;
    }
    if (
      values.net == null ||
      values.gross == null ||
      values.tare == null ||
      Number.isNaN(Number(values.net)) ||
      Number.isNaN(Number(values.gross)) ||
      Number.isNaN(Number(values.tare))
    ) {
      message.error('车辆尚未过轻，无法出厂登记');
      return false;
    }
    if (!values.supplier || !values.mine || !values.coalType) {
      message.error('待出厂信息不完整，请重新刷卡或选择车牌');
      return false;
    }
    return true;
  };

  const flashGate = () => {
    if (!site.hasBarrier) return;
    setGateHint('道闸已抬杆放行');
    message.success('道闸已抬杆放行');
    window.setTimeout(() => setGateHint(null), 3200);
  };

  const buildRecord = (): ExitRecord => {
    const now = formatDateTime();
    return {
      id: `X${Date.now()}`,
      serialNo: nextExitSerial(records),
      plate: values.plate!.trim(),
      supplier: values.supplier || '—',
      mine: values.mine || '—',
      coalType: values.coalType || '—',
      net: Number(values.net),
      gross: Number(values.gross),
      tare: Number(values.tare),
      exitAt: now,
      siteId: site.id,
      vehicleCard: values.vehicleCard,
      productName: values.productName,
      transporter: values.transporter,
    };
  };

  const doExit = async (print: boolean) => {
    if (!validateExit()) return;
    setSubmitting(true);
    await new Promise((r) => window.setTimeout(r, 900));
    const fail = Math.random() < 0.08;
    setSubmitting(false);
    if (fail) {
      message.error('出厂登记失败：计量服务暂时不可用，请重试');
      return;
    }
    const row = buildRecord();
    setRecords((list) => [row, ...list]);
    setValues(emptyExitForm());
    message.success('出厂登记成功');
    flashGate();
    if (print) {
      setBillData(row);
      setBillOpen(true);
    }
  };

  const filtered = useMemo(
    () =>
      records
        .filter((r) => r.siteId === site.id)
        .sort((a, b) => parseTime(b.exitAt) - parseTime(a.exitAt)),
    [records, site.id],
  );

  useLayoutEffect(() => {
    const el = listBodyRef.current;
    if (!el) return;
    const sync = () => {
      const head = el.querySelector('.mer-table-thead') as HTMLElement | null;
      const headH = head?.offsetHeight ?? 39;
      setTableY(Math.max(120, el.clientHeight - headH - 2));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [filtered.length, site.id]);

  const weightText = (n?: number | null) =>
    n === undefined || n === null || Number.isNaN(Number(n)) ? undefined : Number(n).toFixed(2);

  const plateSearch = (query: string) => {
    const key = query.trim().replace(/\s/g, '').toUpperCase();
    if (key.length < 3) return [];
    const hits = new Set<string>();
    for (const p of PENDING_EXITS) {
      if (p.plate.replace(/\s/g, '').toUpperCase().includes(key)) hits.add(p.plate);
    }
    for (const r of filtered) {
      if (r.plate.replace(/\s/g, '').toUpperCase().includes(key)) hits.add(r.plate);
    }
    return Array.from(hits);
  };

  const columns: ColumnsType<ExitRecord> = [
    { title: '序号', width: 56, render: (_, __, i) => i + 1 },
    { title: '流水号', dataIndex: 'serialNo', width: 150 },
    { title: '车牌号', dataIndex: 'plate', width: 100 },
    { title: '供应商', dataIndex: 'supplier', width: 140, ellipsis: true },
    { title: '矿点', dataIndex: 'mine', width: 100 },
    { title: '煤种', dataIndex: 'coalType', width: 80 },
    {
      title: '净重(t)',
      dataIndex: 'net',
      width: 90,
      render: (v: number) => v.toFixed(2),
    },
    {
      title: '毛重(t)',
      dataIndex: 'gross',
      width: 90,
      render: (v: number) => v.toFixed(2),
    },
    {
      title: '皮重(t)',
      dataIndex: 'tare',
      width: 90,
      render: (v: number) => v.toFixed(2),
    },
    { title: '出厂时间', dataIndex: 'exitAt', width: 160 },
    {
      title: '操作',
      width: 100,
      fixed: 'right',
      render: (_, row) => (
        <Button
          type="link"
          size="small"
          onClick={() => {
            setBillData(row);
            setBillOpen(true);
          }}
        >
          磅单打印
        </Button>
      ),
    },
  ];

  return (
    <>
      {gateHint ? (
        <div className="mer-gate-banner" role="status">
          <span className="mer-gate-banner-dot" />
          {gateHint}
        </div>
      ) : null}

      <section className="mer-card mer-form-card">
        <div className="mer-card-hd">
          <div className="mer-card-title">
            <span className="mer-section-index" aria-hidden>
              1
            </span>
            <h2>出厂登记</h2>
          </div>
        </div>

        <div className="mer-card-bd">
          {(showField('FIELD_vehicleNo') || showField('FIELD_cardNo')) && (
            <div className="mer-form-identity-row">
              {showField('FIELD_vehicleNo') && (
                <PlateInput
                  value={values.plate}
                  showClear={editField('FIELD_vehicleNo')}
                  searchFn={plateSearch}
                  onChange={(plate) => patch({ plate })}
                  onSelect={fillFromPlate}
                  onClear={() => patch({ plate: undefined })}
                />
              )}
              {showField('FIELD_cardNo') &&
                (cardNoReadEditable ? (
                  <VehicleCardField
                    value={values.vehicleCard}
                    autofocusKey={`exit:${site.id}`}
                    demoCards={DEMO_EXIT_CARDS}
                    onChange={(vehicleCard) => patch({ vehicleCard })}
                    onConfirm={fillFromCard}
                    onClear={() => patch({ vehicleCard: undefined, plate: undefined })}
                  />
                ) : (
                  <FormFieldRow
                    label="车辆卡号"
                    value={values.vehicleCard}
                    emptyText="请刷卡"
                  />
                ))}
            </div>
          )}

          <div className="mer-form-grid mer-form-grid--exit">
            <div className="mer-form-panel">
              <p className="mer-col-title">来煤信息</p>
              <FormFieldRow label="供应商" value={values.supplier} />
              <FormFieldRow label="矿点" value={values.mine} />
              <FormFieldRow label="煤种" value={values.coalType} />
              <FormFieldRow label="品名" value={values.productName} />
              <FormFieldRow label="运输单位" value={values.transporter} />
            </div>
            <div className="mer-form-panel">
              <p className="mer-col-title">在厂计量数据</p>
              <FormFieldRow label="净重 t" value={weightText(values.net)} required />
              <FormFieldRow label="毛重 t" value={weightText(values.gross)} />
              <FormFieldRow label="皮重 t" value={weightText(values.tare)} />
            </div>
          </div>
        </div>

        <div className="mer-footer-actions">
          <Space wrap>
            {showOp('OPERATION_exitComfire') && (
              <Button type="primary" loading={submitting} onClick={() => doExit(false)}>
                确认登记
              </Button>
            )}
            {showOp('OPERATION_exitAndPrint') && (
              <Button loading={submitting} onClick={() => doExit(true)}>
                登记并打印磅单
              </Button>
            )}
            <Button icon={<ClearOutlined />} onClick={() => setValues(emptyExitForm())}>
              清除重置
            </Button>
          </Space>
        </div>
      </section>

      <section className="mer-card mer-list-card">
        <div className="mer-card-hd">
          <div className="mer-card-title">
            <span className="mer-section-index" aria-hidden>
              2
            </span>
            <h2>已出厂车辆列表</h2>
          </div>
          <span className="mer-list-count">共 {filtered.length} 条</span>
        </div>
        <div className="mer-list-body" ref={listBodyRef}>
          <Table
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={filtered}
            pagination={false}
            scroll={{ x: 1100, y: tableY }}
          />
        </div>
      </section>

      <WeighbillPreview open={billOpen} data={billData} onClose={() => setBillOpen(false)} />

      {submitting && (
        <div className="mer-global-spin">
          <Spin tip="正在出厂登记…" />
        </div>
      )}
    </>
  );
};

export default ExitRegistrationPanel;
