import React, { useState } from 'react';
import { Badge, Button, DatePicker, Descriptions, Form, Input, Select, Space, Table, Tabs, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { BookOpen, FileSearch, Pencil, RotateCcw } from 'lucide-react';
import { Header, Icon, Panel, paging, project, useIo, type Incident, type Solution } from './model';
import './incidents.css';

const now = '2026-12-25 11:30:00';
const normalize = (s: string) => s.trim().toUpperCase();
const options = (values: string[]) => Array.from(new Set(values), value => ({ label: value, value }));
const fields = [
  ['symptom', '故障现象'], ['reason', '可能原因'], ['method', '解决方法'], ['note', '注意事项'],
] as const;

function duration(log: Incident) {
  const seconds = Math.max(0, dayjs(log.end || now).diff(dayjs(log.start), 'second'));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}小时` : ''}${minutes ? `${minutes}分` : ''}${seconds % 60}秒`;
}

function status(log: Incident) {
  return log.end ? <Badge status="success" text="已恢复" /> : <Badge status="error" text="未恢复" />;
}

function solutionStatus(solution: Solution) {
  return solution.updated ? <Badge status="success" text="已维护" /> : <Badge status="warning" text="待补充" />;
}

function SolutionInfo({ solution, edit }: { solution: Solution; edit: () => void }) {
  return <>
    <div className="iot-inc-section">
      <strong>最新故障解决方案</strong>
      {solutionStatus(solution)}
      <Button type="link" icon={<Pencil size={14} />} onClick={edit}>
        {solution.updated ? '编辑方案' : '补充方案'}
      </Button>
    </div>
    <Descriptions bordered size="small" column={2} className="iot-inc-info">
      <Descriptions.Item label="故障码">{solution.code}</Descriptions.Item>
      <Descriptions.Item label="故障名称">{solution.name || '—'}</Descriptions.Item>
      {fields.map(([key, label]) => <Descriptions.Item key={key} label={label} span={2}>
        {solution[key] || '—'}
      </Descriptions.Item>)}
      <Descriptions.Item label="更新人">{solution.author || '—'}</Descriptions.Item>
      <Descriptions.Item label="更新时间">{solution.updated || '—'}</Descriptions.Item>
    </Descriptions>
  </>;
}

function SolutionEditor({ solution, close, saved }: {
  solution?: Solution; close: () => void; saved: () => void;
}) {
  const { d, set } = useIo();
  const [form] = Form.useForm<Solution>();
  const required = [{ required: true, whitespace: true, message: '请填写此项' }];
  const save = (values: Solution) => {
    const code = solution?.code ?? normalize(values.code);
    if (!solution && d.solutions.some(s => normalize(s.code) === code)) {
      form.setFields([{ name: 'code', errors: ['该故障码已有方案，请直接编辑原有方案'] }]);
      return;
    }
    const next: Solution = { ...values, code, note: values.note || '', updated: now };
    set(prev => ({
      ...prev,
      solutions: solution
        ? prev.solutions.map(s => s.code === code ? next : s)
        : [next, ...prev.solutions],
    }));
    saved();
  };
  return <Panel title={!solution ? '新增故障解决方案' : solution.updated ? '编辑故障解决方案' : '补充故障解决方案'}
    width={800} close={close} footer={<Space>
      <Button onClick={close}>取消</Button>
      <Button type="primary" onClick={form.submit}>保存</Button>
    </Space>}>
    <Form form={form} layout="vertical" className="iot-inc-form" onFinish={save}
      initialValues={{ ...solution, author: solution?.author || '运维人员' }}>
      <div className="iot-inc-pair">
        <Form.Item name="code" label="故障码" rules={required}>
          <Input disabled={!!solution} placeholder="唯一故障码，保存后不可更改" />
        </Form.Item>
        <Form.Item name="name" label="故障名称" rules={required}><Input /></Form.Item>
      </div>
      {fields.map(([key, label]) => key === 'method'
        ? <Form.Item key={key} label={label} name={key} rules={required} className="iot-inc-method">
          <Input.TextArea rows={10} placeholder="请填写排查步骤和解决方案" />
        </Form.Item>
        : <Form.Item key={key} label={label} name={key} rules={key === 'note' ? [] : required}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} />
        </Form.Item>)}
      <div className="iot-inc-pair">
        <Form.Item label="更新人" name="author" rules={required}><Input /></Form.Item>
        <Form.Item label="更新时间"><Input disabled value={now} /></Form.Item>
      </div>
    </Form>
  </Panel>;
}

type Filters = {
  project?: string; terminal?: string; owner?: string; level?: string; state?: string;
  range?: [Dayjs | null, Dayjs | null] | null; keyword?: string;
};

function IncidentPage({ id, active }: { id?: string; active?: boolean }) {
  const { d } = useIo();
  const [toast, context] = message.useMessage();
  const [tab, setTab] = useState('logs');
  const [filters, setFilters] = useState<Filters>(() => ({
    ...(d.terminals.some(t => t.id === id) ? { terminal: id } : { owner: id }),
    state: active ? '未恢复' : undefined,
  }));
  const [query, setQuery] = useState('');
  const [solutionState, setSolutionState] = useState<string>();
  const [logId, setLogId] = useState<string>();
  const log = d.incidents.find(r => r.id === logId);
  const [viewCode, setViewCode] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const [page, setPage] = useState(1);
  const [solutionPage, setSolutionPage] = useState(1);
  const update = (change: Filters) => {
    setFilters(prev => ({ ...prev, ...change }));
    setPage(1);
  };
  const names = new Map([...d.terminals, ...d.apps, ...d.forwards].map(x => [x.id, x.name]));
  const owners = new Set(d.incidents.map(r => r.owner));
  if (filters.owner) owners.add(filters.owner);
  const terminalOwners = new Set([filters.terminal, ...d.apps.filter(a => a.terminal === filters.terminal).map(a => a.id)]);
  const inTerminal = (owner: string) => !filters.terminal || terminalOwners.has(owner);
  const objects = [...owners].filter(inTerminal).map(value => ({ value, label: names.has(value) ? `${names.get(value)} (${value})` : value }));
  const byCode = new Map(d.solutions.map(s => [s.code, s]));
  const selected = byCode.get(log?.code ?? viewCode ?? '');
  const [from, to] = filters.range ?? [];
  const logs = d.incidents.filter(r =>
    (!filters.project || filters.project === project) &&
    inTerminal(r.owner) && (!filters.owner || filters.owner === r.owner) &&
    (!filters.level || filters.level === r.level) &&
    (!filters.state || filters.state === (r.end ? '已恢复' : '未恢复')) &&
    (!from || !dayjs(r.end || now).isBefore(from, 'second')) &&
    (!to || !dayjs(r.start).isAfter(to, 'second')) &&
    normalize(`${r.code} ${r.name} ${r.object} ${r.owner} ${names.get(r.owner) ?? ''}`).includes(normalize(filters.keyword || ''))
  ).sort((a, b) => b.start.localeCompare(a.start));
  const solutions = d.solutions.filter(s =>
    (!solutionState || solutionState === (s.updated ? '已维护' : '待补充')) &&
    normalize(`${s.code} ${s.name} ${s.symptom}`).includes(normalize(query))
  );
  const clearSolutions = () => { setQuery(''); setSolutionState(undefined); setSolutionPage(1); };
  const closeView = () => { setLogId(undefined); setViewCode(undefined); };
  const closeEditor = () => setEditing(undefined);

  return <div className="iot-inc">
    {context}
    <Tabs activeKey={tab} onChange={setTab} tabBarExtraContent={tab === 'logs' &&
      <Select aria-label="项目" value={filters.project} allowClear placeholder="全部项目" options={options([project])}
        onChange={project => update({ project })} style={{ width: 146 }} />
    } items={[
      { key: 'logs', label: '异常日志' }, { key: 'solutions', label: '故障解决方案' },
    ]} />
    {tab === 'logs' ? <>
      <Header title="异常记录">
        <Select aria-label="终端" allowClear placeholder="终端（含 APP）" value={filters.terminal}
          style={{ width: 168 }} options={d.terminals.map(t => ({ label: t.name, value: t.id }))}
          onChange={terminal => update({ terminal, owner: undefined })} />
        <Select aria-label="异常对象" allowClear placeholder="全部对象" showSearch={{ optionFilterProp: 'label' }}
          value={filters.owner} options={objects} style={{ width: 164 }} popupMatchSelectWidth={290}
          onChange={owner => update({ owner })} />
        <DatePicker.RangePicker showTime value={filters.range} allowEmpty={[true, true]}
          defaultPickerValue={[dayjs(now), dayjs(now).add(1, 'month')]} placeholder={['异常时段起', '异常时段止']}
          style={{ width: 334 }} onChange={range => update({ range })} />
        <Select aria-label="恢复状态" placeholder="全部状态" allowClear value={filters.state}
          style={{ width: 104 }} options={options(['未恢复', '已恢复'])} onChange={state => update({ state })} />
        <Select aria-label="异常级别" placeholder="全部级别" allowClear value={filters.level}
          style={{ width: 104 }} options={options(d.incidents.map(r => r.level))} onChange={level => update({ level })} />
        <Input allowClear placeholder="故障码 / 名称 / 对象" value={filters.keyword ?? ''} style={{ width: 182 }}
          onChange={e => update({ keyword: e.target.value })} />
        <Icon label="重置筛选" onClick={() => { setFilters({}); setPage(1); }}><RotateCcw size={15} /></Icon>
      </Header>
      <Table<Incident> bordered rowKey="id" dataSource={logs} scroll={{ x: 1490 }}
        pagination={{ ...paging, current: page, onChange: setPage }} columns={[
          { title: '异常对象', dataIndex: 'object', width: 158, ellipsis: true },
          { title: '故障码', dataIndex: 'code', width: 126, ellipsis: true },
          { title: '故障名称', dataIndex: 'name', width: 152, ellipsis: true },
          { title: '级别', dataIndex: 'level', width: 72 },
          { title: '状态', width: 96, render: (_, r) => status(r) },
          { title: '开始时间', dataIndex: 'start', width: 164 },
          { title: '恢复时间', width: 164, render: (_, r) => r.end || '—' },
          { title: '持续时间', width: 116, render: (_, r) => duration(r) },
          { title: '阈值', width: 82, render: (_, r) => r.threshold || '—' },
          { title: '峰值', width: 82, render: (_, r) => r.peak || '—' },
          { title: '原始现场', dataIndex: 'raw', ellipsis: true },
          { title: '操作', fixed: 'right', align: 'center', width: 90, render: (_, r) => <>
            <Icon label="异常详情" onClick={() => setLogId(r.id)}><FileSearch size={16} /></Icon>
            <Icon label="查看故障解决方案" onClick={() => setViewCode(r.code)}><BookOpen size={16} /></Icon>
          </> },
        ]} />
    </> : <>
      <Header title="故障解决方案" add={() => setEditing('')}>
        <Select aria-label="维护状态" placeholder="全部状态" allowClear value={solutionState}
          style={{ width: 110 }} options={options(['待补充', '已维护'])}
          onChange={state => { setSolutionState(state); setSolutionPage(1); }} />
        <Input allowClear placeholder="故障码 / 名称 / 现象" style={{ width: 220 }} value={query}
          onChange={e => { setQuery(e.target.value); setSolutionPage(1); }} />
        <Icon label="重置筛选" onClick={clearSolutions}><RotateCcw size={15} /></Icon>
      </Header>
      <Table<Solution> bordered rowKey="code" dataSource={solutions} scroll={{ x: 1080 }}
        pagination={{ ...paging, current: solutionPage, onChange: setSolutionPage }} columns={[
          { title: '故障码', dataIndex: 'code', width: 140, ellipsis: true },
          { title: '故障名称', dataIndex: 'name', width: 158, ellipsis: true },
          { title: '维护状态', width: 100, render: (_, s) => solutionStatus(s) },
          { title: '故障现象', ellipsis: true, render: (_, s) => s.symptom || '—' },
          { title: '解决方法', ellipsis: true, render: (_, s) => s.method || '—' },
          { title: '更新人', width: 98, render: (_, s) => s.author || '—' },
          { title: '更新时间', width: 168, render: (_, s) => s.updated || '—' },
          { title: '操作', fixed: 'right', align: 'center', width: 90, render: (_, s) => <>
            <Icon label="查看方案" onClick={() => setViewCode(s.code)}><BookOpen size={16} /></Icon>
            <Icon label={s.updated ? '编辑方案' : '补充方案'} onClick={() => setEditing(s.code)}><Pencil size={15} /></Icon>
          </> },
        ]} />
    </>}
    {editing !== undefined ? <SolutionEditor solution={byCode.get(editing)} close={closeEditor} saved={() => {
      if (!editing) clearSolutions();
      closeEditor();
      toast.success('故障解决方案已保存');
    }} /> : (log || viewCode) && <Panel title={log ? '异常详情' : '故障解决方案'} close={closeView}>
      {log && <>
        <div className="iot-inc-section"><strong>原始异常现场</strong>{status(log)}</div>
        <Descriptions bordered size="small" column={2} className="iot-inc-info">
          <Descriptions.Item label="项目">{project}</Descriptions.Item>
          <Descriptions.Item label="对象标识">{log.owner}</Descriptions.Item>
          <Descriptions.Item label="异常对象">{log.object}</Descriptions.Item>
          <Descriptions.Item label="级别">{log.level}</Descriptions.Item>
          <Descriptions.Item label="故障码">{log.code}</Descriptions.Item>
          <Descriptions.Item label="故障名称">{log.name}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{log.start}</Descriptions.Item>
          <Descriptions.Item label="恢复时间">{log.end || '未恢复'}</Descriptions.Item>
          <Descriptions.Item label="阈值">{log.threshold || '—'}</Descriptions.Item>
          <Descriptions.Item label="峰值">{log.peak || '—'}</Descriptions.Item>
          <Descriptions.Item label="持续时间" span={2}>{duration(log)}{!log.end && `（截至 ${now}）`}</Descriptions.Item>
          <Descriptions.Item label="原始现场" span={2}>{log.raw}</Descriptions.Item>
        </Descriptions>
      </>}
      {selected && <SolutionInfo solution={selected} edit={() => setEditing(selected.code)} />}
    </Panel>}
  </div>;
}

export default function Incidents() {
  const { target } = useIo();
  return <IncidentPage key={`${target.id ?? ''}:${target.action ?? ''}`} id={target.id} active={target.action === 'active'} />;
}
