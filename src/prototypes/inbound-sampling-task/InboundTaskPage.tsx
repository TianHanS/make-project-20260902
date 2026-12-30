import React, { useState } from 'react';
import { App, Badge, Button, DatePicker, Drawer, Form, Input, Select, Switch, Table, Tooltip } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/zh-cn';
import { CircleHelp, SlidersHorizontal } from 'lucide-react';
import { assignDevices, dispatchError, preDryChoice, queryDevices, seed, statuses, today, transports } from './data';
import type { Status, Task, Transport } from './data';
import './style.css';

dayjs.locale('zh-cn');

type Filters = {
  range: [Dayjs, Dayjs] | null;
  id: string;
  transport?: Transport;
  supplier: string;
  mine: string;
  device?: string;
  status?: Status;
};
type FormValues = { preDry: boolean; device?: string };

const initialFilters = (): Filters => ({ range: [dayjs(today), dayjs(today)], id: '', supplier: '', mine: '' });
const options = (values: readonly string[]) => values.map(value => ({ value, label: value }));
const statusTone: Record<Status, 'default' | 'processing' | 'warning' | 'success'> = {
  未制样: 'default', 已下发: 'processing', 制样中: 'warning', 已制样: 'success',
};
const yesNo = (value: boolean) => (value ? '是' : '否');
const includes = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase());

function Maintain({ task, close, save, dispatch }: {
  task: Task;
  close: () => void;
  save: (values: FormValues) => void;
  dispatch: (values: FormValues) => void;
}) {
  const { modal, message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const fallback = assignDevices.length === 1 ? assignDevices[0].name : undefined;
  const initial: FormValues = {
    preDry: task.preDry,
    device: assignDevices.some(d => d.name === task.device) ? task.device : fallback,
  };

  async function values() {
    try {
      const result = await form.validateFields();
      return { preDry: preDryChoice ? result.preDry : task.preDry, device: result.device };
    } catch {
      return undefined;
    }
  }

  async function onSave() {
    const result = await values();
    if (!result) return;
    modal.confirm({
      title: '你确定要保存数据吗？',
      content: '保存后暂存本次维护内容，制样状态保持“未制样”。',
      okText: '确定', cancelText: '取消',
      onOk: () => save(result),
    });
  }

  async function onDispatch() {
    const result = await values();
    if (!result) return;
    const error = dispatchError(task);
    if (error) {
      message.error(error);
      return;
    }
    modal.confirm({
      title: '制样任务下发后不能再更改，是否确认下发任务？',
      width: 460,
      content: <div className="ist-confirm">
        <p>入厂批次：{task.id}</p>
        <p>制样设备：{result.device}</p>
        {task.transport === '火车' && <p>已翻车数 {task.dumped ?? 0}，未翻车数 {task.undumped ?? 0}，{task.undumped ? '未全部翻车' : '已完成翻车'}。</p>}
        {!task.finished && <p className="ist-warn">该来煤批次尚未完结，下发后将同步完结该批次。</p>}
      </div>,
      okText: '确定', cancelText: '取消',
      onOk: () => dispatch(result),
    });
  }

  const info: [string, React.ReactNode][] = [
    ['入厂批次号', task.id], ['计划时间', task.planTime],
    ['来煤方式', task.transport], ['是否完结', yesNo(task.finished)],
    ['供应商名称', task.supplier], ['矿点名称', task.mine],
  ];

  return <Drawer open rootClassName="ist-panel" title="制样任务维护" onClose={close} size={640}
    footer={<>
      <Button onClick={close}>取消</Button>
      <Button onClick={onSave}>保存</Button>
      <Button type="primary" onClick={onDispatch}>下发制样任务</Button>
    </>}>
    <h3 className="ist-section">入厂批次信息</h3>
    <dl className="ist-details">{info.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    <h3 className="ist-section">制样任务</h3>
    <Form form={form} initialValues={initial} labelCol={{ flex: '110px' }} wrapperCol={{ flex: 'auto' }} autoComplete="off">
      {preDryChoice && <Form.Item label="是否前级干燥" name="preDry" valuePropName="checked" required>
        <Switch checkedChildren="是" unCheckedChildren="否" />
      </Form.Item>}
      <Form.Item label="制样设备" name="device" rules={[{ required: true, message: '请选择制样设备' }]}>
        <Select placeholder="请选择制样设备" options={options(assignDevices.map(d => d.name))} />
      </Form.Item>
    </Form>
  </Drawer>;
}

export default function InboundTaskPage({ hidden }: { hidden?: boolean }) {
  const { message } = App.useApp();
  const [tasks, setTasks] = useState(seed);
  const [draft, setDraft] = useState(initialFilters);
  const [query, setQuery] = useState(initialFilters);
  const [editing, setEditing] = useState<string>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const update = (patch: Partial<Filters>) => setDraft(prev => ({ ...prev, ...patch }));
  const search = () => { setQuery(draft); setPage(1); };
  const reset = () => { const next = initialFilters(); setDraft(next); setQuery(next); setPage(1); };

  const rows = tasks.filter(t => {
    const time = dayjs(t.planTime);
    if (query.range && (time.isBefore(query.range[0], 'day') || time.isAfter(query.range[1], 'day'))) return false;
    return includes(t.id, query.id) && includes(t.supplier, query.supplier) && includes(t.mine, query.mine)
      && (!query.transport || t.transport === query.transport)
      && (!query.device || t.device === query.device)
      && (!query.status || t.status === query.status);
  }).sort((a, b) => b.planTime.localeCompare(a.planTime));

  const current = tasks.find(t => t.id === editing);

  function open(task: Task) {
    if (task.manualUnload) {
      message.warning('已进行人工卸样，无法下发制样任务');
      return;
    }
    setEditing(task.id);
  }

  function patch(id: string, values: Partial<Task>) {
    setTasks(list => list.map(t => (t.id === id ? { ...t, ...values } : t)));
    setEditing(undefined);
  }

  return <main className="ist-shell ist-main" hidden={hidden}>
      <div className="ist-header">
        <h2>入厂采制对接制样任务</h2>
        <div className="ist-filters">
          <DatePicker.RangePicker value={draft.range} placeholder={['计划时间起', '计划时间止']} style={{ width: 230 }}
            onChange={range => update({ range: range && range[0] && range[1] ? [range[0], range[1]] : null })} />
          <Input allowClear aria-label="入厂批次号" placeholder="入厂批次号" value={draft.id} style={{ width: 140 }}
            onChange={e => update({ id: e.target.value })} onPressEnter={search} />
          <Select allowClear aria-label="来煤方式" placeholder="来煤方式" value={draft.transport} style={{ width: 100 }}
            options={options(transports)} onChange={transport => update({ transport })} />
          <Input allowClear aria-label="供应商名称" placeholder="供应商名称" value={draft.supplier} style={{ width: 140 }}
            onChange={e => update({ supplier: e.target.value })} onPressEnter={search} />
          <Input allowClear aria-label="矿点名称" placeholder="矿点名称" value={draft.mine} style={{ width: 120 }}
            onChange={e => update({ mine: e.target.value })} onPressEnter={search} />
          <Select allowClear aria-label="制样设备" placeholder="制样设备" value={draft.device} style={{ width: 140 }}
            options={options(queryDevices.map(d => d.name))} onChange={device => update({ device })} />
          <Select allowClear aria-label="制样状态" placeholder="制样状态" value={draft.status} style={{ width: 100 }}
            options={options(statuses)} onChange={status => update({ status })} />
          <Button type="primary" onClick={search}>查询</Button>
          <Button onClick={reset}>重置</Button>
        </div>
      </div>
      <Table<Task> rowKey="id" dataSource={rows} scroll={{ x: 1034 }}
        pagination={{
          current: page, pageSize, showSizeChanger: true, showTotal: n => `共 ${n} 条`,
          onChange: (next, size) => { setPage(size === pageSize ? next : 1); setPageSize(size); },
        }}
        columns={[
          { title: '序号', width: 54, align: 'center', render: (_, row) => rows.indexOf(row) + 1 },
          { title: '计划时间', dataIndex: 'planTime', width: 104 },
          { title: '入厂批次号', dataIndex: 'id', width: 128 },
          { title: '来煤方式', dataIndex: 'transport', width: 74 },
          { title: '供应商名称', dataIndex: 'supplier', ellipsis: true },
          { title: '矿点名称', dataIndex: 'mine', width: 96, ellipsis: true },
          {
            title: <span className="ist-th">是否完结
              <Tooltip title="表示该入厂批次是否已完成所有来煤的采样">
                <CircleHelp size={14} tabIndex={0} aria-label="是否完结说明" />
              </Tooltip>
            </span>,
            dataIndex: 'finished', width: 90, render: (v: boolean) => <span className={v ? '' : 'ist-pending'}>{yesNo(v)}</span>,
          },
          { title: '制样设备', dataIndex: 'device', width: 126, render: (v?: string) => v || '—' },
          { title: '是否前级干燥', dataIndex: 'preDry', width: 98, render: yesNo },
          { title: '制样状态', dataIndex: 'status', width: 86, render: (v: Status) => <Badge status={statusTone[v]} text={v} /> },
          {
            title: '操作', width: 56, fixed: 'right', align: 'center',
            render: (_, row) => row.status === '未制样'
              ? <Tooltip title="制样任务维护">
                <Button type="link" size="small" aria-label="制样任务维护" className="ist-icon" onClick={() => open(row)}>
                  <SlidersHorizontal size={15} />
                </Button>
              </Tooltip>
              : <span className="ist-muted">—</span>,
          },
        ]} />
    {current && !hidden && <Maintain key={current.id} task={current} close={() => setEditing(undefined)}
      save={values => { patch(current.id, values); message.success('保存成功'); }}
      dispatch={values => { patch(current.id, { ...values, status: '已下发', finished: true }); message.success('制样任务已下发'); }} />}
  </main>;
}
