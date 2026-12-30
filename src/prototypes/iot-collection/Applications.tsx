import React, { useRef, useState } from 'react';
import {
  Alert, App, Badge, Button, Descriptions, Checkbox, Dropdown, Form, Grid, Input, Modal, Radio, Select, Space, Table, Tabs, Tag, Tooltip,
} from 'antd';
import {
  Activity, ArrowDownToLine, ChartNoAxesCombined, Download, FileCog, FileText,
  Boxes, CircleCheck, CircleHelp, Ellipsis, Layers, Monitor as MonitorIcon, Pencil, Play, RefreshCw, Search, Server, Square, TerminalSquare, Trash2, Upload,
} from 'lucide-react';
import { Header, Icon, Panel, paging, pending, project, runtimeOf, useIo } from './model';
import type { AppRow, Data, Point, Runtime, Template } from './model';
import { snapshotTime } from './data';
import { liveTime, liveValue, useLiveTick } from './live';
import './appconfig.css';

type Files = Pick<Template, 'config' | 'docker'>;
const example: Files = {
  config: `[Device]
Ip = "{DeviceIP}"
Port = "{DevicePort}"
CycleGap = 300
Overtime = 2000
PointsFile = "point.xlsx"

[MqttCfg]
Type = "App"
ServerIP = "{ServerIP}"
ServerPort = "{ServerPort}"
UserName = "{UserName}"
Password = "{Password}"
ProjectId = "{ProjectId}"
EdgeId = "{EdgeId}"
AppId = "{AppId}"
InfoInterval = 5000

[Logger]
Level = "info"`,
  docker: `services:
  collector:
    image: \${APP_IMAGE}:\${APP_VERSION}
    container_name: \${APP_ID}
    restart: unless-stopped
    volumes:
      - ./config:/app/config:ro
      - ./logs:/app/logs
    environment:
      - TZ=Asia/Shanghai`,
};

const matches = (text: string, term: string) => text.toLowerCase().includes(term.trim().toLowerCase());
const options = (values: string[]) => [...new Set(values)].map(value => ({ value, label: value }));
const required = [{ required: true, whitespace: true, message: '此项不能为空' }];
const runtimes: Runtime[] = ['Linux', 'Windows'];
const templateLabel = (t: Template) => `${t.name}（${t.env}）`;
const versionPrefix: Record<Runtime, string> = { Linux: 'VL', Windows: 'VW' };
const versionNumber = (value = '') => value.trim().replace(/^V[LW]?/i, '');
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const managed = (d: Data, a: AppRow) => d.terminals.some(t => t.id === a.terminal && t.enabled && t.online);
const timeText = (timestamp: number) => new Date(timestamp).toLocaleString('sv-SE', { hour12: false });

const hasUndeployed = (a: AppRow) => !a.deployed || a.deployed.config !== a.config || a.deployed.docker !== a.docker;

function ConfigPanel({ title, source, close, save, dispatch = false, notice }: {
  title: string; source: Files; close: () => void;
  save: (files: Files, send: boolean) => void; dispatch?: boolean; notice?: string;
}) {
  const { message } = App.useApp();
  const [files, setFiles] = useState<Files>({ config: source.config, docker: source.docker });
  const [tab, setTab] = useState<keyof Files>('config');
  const gutter = useRef<HTMLDivElement>(null);
  const tabs = [{ key: 'config', label: '应用配置' }, { key: 'docker', label: 'docker文件配置' }] as const;
  function submit(send: boolean) {
    for (const { key, label } of tabs) {
      if (!files[key].trim()) {
        setTab(key);
        message.warning(`${label}不能为空`);
        return;
      }
    }
    save(files, send);
  }
  return <Panel title={title} width={1080} close={close} footer={<Space>
    <Button onClick={close}>取消</Button>
    <Button type={dispatch ? 'default' : 'primary'} onClick={() => submit(false)}>保存</Button>
    {dispatch && <Button type="primary" onClick={() => submit(true)}>保存并下发</Button>}
  </Space>}>
    <div className="ioa-config">
      {notice && <Alert type="warning" showIcon title={notice} />}
      <Tabs activeKey={tab} onChange={key => setTab(key as keyof Files)} items={[...tabs]} />
      <div key={tab} className="ioa-editor">
        <div className="ioa-lines" ref={gutter} aria-hidden>
          {files[tab].split('\n').map((_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <textarea aria-label={tab === 'config' ? '应用配置' : 'docker文件配置'} wrap="off"
          spellCheck={false} value={files[tab]} onChange={e => setFiles({ ...files, [tab]: e.target.value })}
          onScroll={e => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }} />
      </div>
    </div>
  </Panel>;
}

function EditPanel({ title, submit, close, children }: {
  title: string; submit: () => void; close: () => void; children: React.ReactNode;
}) {
  return <Panel title={title} width={560} close={close} footer={<Space>
    <Button onClick={close}>取消</Button><Button type="primary" onClick={submit}>提交</Button>
  </Space>}>{children}</Panel>;
}

function ProtocolForm({ row, close }: { row?: Template; close: () => void }) {
  const { d, set } = useIo();
  const { message } = App.useApp();
  const [form] = Form.useForm<Template>();
  const file = useRef<HTMLInputElement>(null);
  const used = row ? d.apps.filter(a => a.template === row.id).length : 0;
  const others = d.templates.filter(t => t.id !== row?.id);
  const [env, setEnv] = useState<Runtime>(row?.env ?? 'Linux');
  function submit(values: Template) {
    const name = values.name.trim(), protocol = values.protocol.trim();
    if (others.some(t => same(t.protocol, protocol) && t.env === values.env)) {
      form.setFields([{ name: 'protocol', errors: [`该协议编码在 ${values.env} 下已存在`] }]);
      return;
    }
    if (others.some(t => same(t.file, values.file))) {
      form.setFields([{ name: 'file', errors: ['该运行包名称已存在'] }]);
      return;
    }
    const item: Template = {
      ...(row ?? { ...example, id: `tpl-${Date.now()}`, enabled: true }),
      name, protocol, env: values.env, version: versionPrefix[values.env] + versionNumber(values.version), file: values.file,
    };
    set(prev => ({ ...prev, templates: row ? prev.templates.map(t => t.id === row.id ? item : t) : [item, ...prev.templates] }));
    message.success(row ? (used && row.file !== item.file ? '通信协议已更新，已部署 APP 的运行包保持不变' : '通信协议已更新') : '通信协议已新增');
    close();
  }
  return <EditPanel title={`${row ? '编辑' : '新增'}通信协议`} close={close} submit={form.submit}>
    <Form form={form} labelCol={{ flex: '106px' }} onFinish={submit} className="ioa-form"
      initialValues={row ? { ...row, version: versionNumber(row.version) } : { env: 'Linux', version: '1.0' }}>
      <Form.Item name="name" label="协议名称" rules={required}><Input maxLength={64} placeholder="如 西门子 S7" /></Form.Item>
      <Form.Item name="protocol" label="协议编码" extra="同一协议编码在同一运行环境下只能登记一条。"
        rules={[...required, { pattern: /^[\w.-]+$/, message: '仅允许字母、数字、点、下划线和短横线' }]}>
        <Input maxLength={64} placeholder="如 siemens-s7" />
      </Form.Item>
      <Form.Item name="env" label="运行环境" rules={required} extra={used ? '该协议已被 APP 引用，不能修改运行环境。' : '麒麟等国产系统使用 Linux。'}>
        <Radio.Group disabled={used > 0} options={options(runtimes)} onChange={e => setEnv(e.target.value)} />
      </Form.Item>
      <Form.Item name="version" label="版本号" extra="前缀随运行环境自动添加：Linux 为 VL，Windows 为 VW。"
        rules={[{ required: true, message: '此项不能为空' }, { validator: (_, v) => !v || /^\d+(\.\d+)*$/.test(versionNumber(v)) ? Promise.resolve() : Promise.reject(new Error('请输入数字版本号，如 1.0')) }]}>
        <VersionInput prefix={versionPrefix[env]} />
      </Form.Item>
      <Form.Item name="file" label="运行包名称" rules={required}
        extra={used ? '更换运行包不影响已部署的 APP。' : '以上传的文件名为准，名称不能重复；仅记录文件名，不上传或执行文件。'}>
        <PackageInput pick={() => file.current?.click()} />
      </Form.Item>
      <input ref={file} type="file" hidden style={{ display: 'none' }} onChange={e => {
        const selected = e.target.files?.[0];
        if (selected) {
          form.setFieldValue('file', selected.name);
          form.setFields([{ name: 'file', errors: others.some(t => same(t.file, selected.name)) ? ['该运行包名称已存在'] : [] }]);
        }
        e.target.value = '';
      }} />
    </Form>
  </EditPanel>;
}

function VersionInput({ value, onChange, prefix, id }: { value?: string; onChange?: (v: string) => void; prefix: string; id?: string }) {
  return <Space.Compact block>
    <span className="ioa-prefix" aria-label={`版本前缀 ${prefix}`}>{prefix}</span>
    <Input id={id} maxLength={30} value={value} placeholder="如 1.0" onChange={e => onChange?.(versionNumber(e.target.value))} />
  </Space.Compact>;
}

function PackageInput({ value, pick, id }: { value?: string; onChange?: (v: string) => void; pick: () => void; id?: string }) {
  return <Space.Compact block>
    <Input id={id} readOnly value={value} placeholder="请选择运行包" />
    <Button icon={<Upload size={14} />} onClick={pick}>选择文件</Button>
  </Space.Compact>;
}

type Metric = 'all' | 'on' | 'linux' | 'win' | 'dual' | 'apps' | 'stale';

export function Templates() {
  const { d, set } = useIo();
  const { message } = App.useApp();
  const [env, setEnv] = useState<Runtime>();
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [dialog, open] = useState<{ type: 'form' | 'config' | 'toggle' | 'delete'; id?: string }>();
  const close = () => open(undefined);
  const selected = d.templates.find(t => t.id === dialog?.id);
  const usage = (id: string) => d.apps.filter(a => a.template === id).length;
  const used = selected ? usage(selected.id) : 0;
  const [metric, setMetric] = useState<Metric>('all');
  const codeOf = (t: Template) => t.protocol.trim().toLowerCase();
  const codes = new Set(d.templates.map(codeOf));
  const dual = new Set([...codes].filter(c => runtimes.every(r => d.templates.some(t => codeOf(t) === c && t.env === r))));
  const byId = new Map(d.templates.map(t => [t.id, t]));
  const linked = d.apps.filter(a => byId.has(a.template));
  const stale = linked.filter(a => { const t = byId.get(a.template)!; return a.file !== t.file || a.version !== t.version; });
  const staleIds = new Set(stale.map(a => a.template));
  const metrics: { key: Metric; label: string; value: number; unit: string; tip: string; icon: typeof Layers; tone: string; match: (t: Template) => boolean }[] = [
    { key: 'all', label: '协议总数', value: codes.size, unit: '种', tip: '按协议编码去重统计', icon: Layers, tone: 'blue', match: () => true },
    { key: 'on', label: '已启用', value: d.templates.filter(t => t.enabled).length, unit: '条', tip: '已启用的协议记录数', icon: CircleCheck, tone: 'green', match: t => t.enabled },
    { key: 'linux', label: 'Linux 总数', value: d.templates.filter(t => t.env === 'Linux').length, unit: '条', tip: 'Linux 运行环境的协议记录数', icon: TerminalSquare, tone: 'blue', match: t => t.env === 'Linux' },
    { key: 'win', label: 'Windows 总数', value: d.templates.filter(t => t.env === 'Windows').length, unit: '条', tip: 'Windows 运行环境的协议记录数', icon: MonitorIcon, tone: 'cyan', match: t => t.env === 'Windows' },
    { key: 'dual', label: '双环境适配', value: dual.size, unit: '种', tip: '同时具备 Linux 和 Windows 记录的协议数', icon: Server, tone: 'blue', match: t => dual.has(codeOf(t)) },
    { key: 'apps', label: '接入 APP 数', value: linked.length, unit: '个', tip: '引用通信协议的 APP 总数，点击查看被引用的协议', icon: Boxes, tone: 'green', match: t => usage(t.id) > 0 },
    { key: 'stale', label: '待更新 APP', value: stale.length, unit: '个', tip: '版本号或运行包与协议当前内容不一致的 APP 数', icon: RefreshCw, tone: stale.length ? 'orange' : 'gray', match: t => staleIds.has(t.id) },
  ];
  const active = metrics.find(m => m.key === metric)!;
  const rows = d.templates.filter(t => active.match(t) && (!env || t.env === env) && matches(`${t.name} ${t.protocol}`, query));
  const patch = (id: string, values: Partial<Template>) =>
    set(prev => ({ ...prev, templates: prev.templates.map(t => t.id === id ? { ...t, ...values } : t) }));

  return <>
    <Header title="通信协议管理" addLabel="新增通信协议" add={() => open({ type: 'form' })}>
      <Select allowClear placeholder="运行环境" style={{ width: 120 }} value={env} options={options(runtimes)} onChange={setEnv} />
      <Input allowClear placeholder="协议名称 / 协议编码" prefix={<Search size={14} />} style={{ width: 220 }}
        value={term} onChange={e => { setTerm(e.target.value); if (!e.target.value) setQuery(''); }} onPressEnter={() => setQuery(term)} />
      <Button type="primary" onClick={() => setQuery(term)}>查询</Button>
    </Header>
    <div className="ioa-stats" role="group" aria-label="通信协议统计">
      {metrics.map(m => <Tooltip key={m.key} title={m.tip}>
        <button className={`ioa-stat is-${m.tone}`} aria-pressed={metric === m.key}
          onClick={() => setMetric(metric === m.key ? 'all' : m.key)}>
          <span className="ioa-stat-icon"><m.icon size={18} /></span>
          <span className="ioa-stat-text"><em>{m.label}</em><b>{m.value}<small>{m.unit}</small></b></span>
        </button>
      </Tooltip>)}
    </div>
    <Table<Template> rowKey="id" dataSource={rows} pagination={paging} tableLayout="fixed" columns={[
      { title: '序号', width: 60, align: 'center', render: (_, t) => rows.indexOf(t) + 1 },
      { title: '协议名称', dataIndex: 'name', ellipsis: true },
      { title: '协议编码', dataIndex: 'protocol', ellipsis: true },
      { title: '运行环境', dataIndex: 'env', width: 100, render: (v: Runtime) => <Tag color={v === 'Linux' ? 'blue' : 'cyan'}>{v}</Tag> },
      { title: '版本号', dataIndex: 'version', width: 90, ellipsis: true },
      { title: '运行包名称', dataIndex: 'file', ellipsis: true },
      { title: '引用 APP 数', width: 100, align: 'center', render: (_, t) => usage(t.id) },
      { title: '状态', width: 84, render: (_, t) => <Badge status={t.enabled ? 'success' : 'default'} text={t.enabled ? '启用' : '停用'} /> },
      { title: '操作', width: 136, align: 'center', render: (_, t) => <div className="ioa-actions">
        <Icon label="编辑" onClick={() => open({ type: 'form', id: t.id })}><Pencil size={15} /></Icon>
        <Icon label="默认配置" onClick={() => open({ type: 'config', id: t.id })}><FileCog size={16} /></Icon>
        <Icon label={t.enabled ? '停用' : '启用'} onClick={() => open({ type: 'toggle', id: t.id })}>
          {t.enabled ? <Square size={14} /> : <Play size={15} />}
        </Icon>
        <Icon label="删除" onClick={() => open({ type: 'delete', id: t.id })}><Trash2 size={15} /></Icon>
      </div> },
    ]} />
    {dialog?.type === 'form' && <ProtocolForm row={selected} close={close} />}
    {dialog?.type === 'config' && selected && <ConfigPanel title={`默认配置 - ${templateLabel(selected)}`}
      source={selected} close={close} save={files => {
        patch(selected.id, files);
        message.success('默认配置已保存，已部署 APP 的配置保持不变');
        close();
      }} />}
    {dialog?.type === 'toggle' && selected && <Modal open title={`${selected.enabled ? '停用' : '启用'}通信协议`} onCancel={close}
      okText="确定" cancelText="取消" onOk={() => {
        patch(selected.id, { enabled: !selected.enabled });
        message.success(selected.enabled ? '通信协议已停用' : '通信协议已启用');
        close();
      }}>
      {selected.enabled
        ? `确定停用「${templateLabel(selected)}」？停用后不能再被新 APP 选用${used ? `，已引用的 ${used} 个 APP 继续运行` : ''}。`
        : `确定启用「${templateLabel(selected)}」？`}
    </Modal>}
    {dialog?.type === 'delete' && selected && <Modal open title="删除通信协议" onCancel={close}
      okText="删除" cancelText="取消" okButtonProps={{ danger: true, disabled: used > 0 }} onOk={() => {
        set(prev => ({ ...prev, templates: prev.templates.filter(t => t.id !== selected.id) }));
        message.success('通信协议已删除');
        close();
      }}>{used ? `该通信协议已被 ${used} 个 APP 引用，请先解除关联。` : `确认删除通信协议「${templateLabel(selected)}」？`}</Modal>}
  </>;
}

function AppForm({ row, close }: { row?: AppRow; close: () => void }) {
  const { d, set } = useIo();
  const { message } = App.useApp();
  type Fields = Pick<AppRow, 'id' | 'name' | 'terminal' | 'template' | 'sheet'>;
  const [form] = Form.useForm<Fields>();
  const isTaken = (sheet: string) => d.apps.some(a => a.sheet === sheet && a.id !== row?.id);
  const [terminalId, setTerminalId] = useState(row?.terminal);
  const host = d.terminals.find(t => t.id === terminalId);
  const available = (terminal?: string) => {
    const target = d.terminals.find(t => t.id === terminal);
    if (!target) return [];
    return d.templates.filter(t => t.env === runtimeOf(target.os) && (t.enabled || t.id === row?.template));
  };
  function submit(values: Fields) {
    const id = values.id.trim();
    if (!row && [...d.apps, ...d.terminals, ...d.forwards].some(item => item.id === id)) {
      form.setFields([{ name: 'id', errors: ['此标识已被使用'] }]);
      return;
    }
    const t = available(values.terminal).find(t => t.id === values.template);
    if (!t || isTaken(values.sheet)) {
      message.warning('请重新选择可用的通信协议和点表');
      return;
    }
    const files = row?.template === t.id ? row : { ...t, config: t.config.replace(/\{AppId\}/g, () => id) };
    const app: AppRow = {
      enabled: false, running: false, connected: false, mqtt: false, edge: false,
      ...row, ...values, id, name: values.name.trim(), version: files.version, file: files.file, config: files.config, docker: files.docker,
    };
    set(prev => ({ ...prev, apps: row ? prev.apps.map(a => a.id === id ? app : a) : [app, ...prev.apps],
      sheets: row?.sheet === app.sheet ? prev.sheets : prev.sheets.map(s => s.id === app.sheet ? { ...s, status: '未下发' } : s) }));
    message.success(row ? '应用已更新' : '应用已新增，请核对配置并下发');
    close();
  }
  return <EditPanel title={`${row ? '编辑' : '新增'}应用`} close={close} submit={form.submit}>
    <Form form={form} labelCol={{ flex: '106px' }} initialValues={row} onFinish={submit} className="ioa-form">
      <Form.Item label="项目名称" required><Select value={project} options={options([project])} /></Form.Item>
      <Form.Item name="terminal" label="终端名称" rules={required}>
        <Select placeholder="请选择终端" showSearch={{ optionFilterProp: 'label' }}
          options={d.terminals.map(t => ({ label: `${t.name}（${t.os}）`, value: t.id }))}
          onChange={(next: string) => {
            setTerminalId(next);
            const chosen = d.templates.find(t => t.id === form.getFieldValue('template'));
            const list = available(next);
            if (chosen && !list.includes(chosen)) {
              form.setFieldValue('template', list.find(t => same(t.protocol, chosen.protocol))?.id);
            }
          }} />
      </Form.Item>
      <Form.Item name="id" label="应用标识" rules={required}>
        <Input disabled={!!row} maxLength={64} placeholder="请输入唯一应用标识" />
      </Form.Item>
      <Form.Item name="name" label="应用名称" rules={required}><Input maxLength={64} placeholder="请输入应用名称" /></Form.Item>
      <Form.Item name="template" label="通信协议" rules={required}
        extra={!host ? '请先选择终端。' : `仅显示适用于 ${runtimeOf(host.os)} 且已启用的通信协议。${row ? '更换协议会替换运行包、应用配置和 docker 文件。' : ''}`}>
        <Select disabled={!host} placeholder="请选择通信协议" showSearch={{ optionFilterProp: 'label' }}
          options={available(terminalId).map(t => ({ label: `${t.name}（${t.protocol}）${t.enabled ? '' : '（已停用）'}`, value: t.id }))} />
      </Form.Item>
      <Form.Item name="sheet" label="采集点表" rules={required} extra="一个应用对应一条采集通道和一张点表，已绑定的点表不可重复选择。">
        <Select placeholder="请选择采集点表" showSearch={{ optionFilterProp: 'label' }}
          options={d.sheets.map(s => ({ label: `${s.module} / ${s.name}${isTaken(s.id) ? '（已绑定）' : ''}`, value: s.id, disabled: isTaken(s.id) }))} />
      </Form.Item>
    </Form>
  </EditPanel>;
}

const tips = {
  device: '设备与采集 APP 之间的连接状态。已连接：设备与该 APP 通信正常。断开：设备与该 APP 通信中断，或该 APP 已停用。',
  app: '当前 APP 是否在运行。运行中：APP 正在运行。已停用：APP 未在运行，包括人工停用，或因故障、异常情况 APP 自动停用。',
  mqtt: '该 APP 自己的 MQTT 连接状态。已连接：该 APP 已连上 MQTT 消息服务。断开：该 APP 的 MQTT 连接中断，或该 APP 已停用。',
  reads: '最近一次采集中读取失败的点数 / 需要读取的总点数，遥控点不计入。APP 已停用、设备断开或没有可读取点位时显示—。',
  lastRead: '最近一次成功从设备读取数据的时间。停用或断开后保留最后一次的时间，从未采集到数据时显示—。',
  lastPub: '平台最近一次收到该 APP 上报数据的时间。停用或断开后保留最后一次的时间，从未收到数据时显示—。',
  backlog: '该 APP 已采集但尚未成功补传到平台的数据条数。',
};

function Hint({ title }: { title: string }) {
  return <Tooltip title={title}><span className="ioa-hint" aria-label={title}><CircleHelp size={13} /></span></Tooltip>;
}
function Head({ name, tip }: { name: string; tip: string }) {
  return <span className="ioa-head">{name}<Hint title={tip} /></span>;
}

function Dot({ ok, label, idle = false, text = false }: { ok: boolean; label: string; idle?: boolean; text?: boolean }) {
  return <Tooltip title={text ? undefined : label}><span aria-label={label} className="ioa-status">
    <i style={{ background: idle ? '#aab3c0' : ok ? '#18bf70' : '#f14848' }} />{text && label}
  </span></Tooltip>;
}

type StatusType = 'device' | 'app' | 'mqtt';
function Status({ app, type, text }: { app: AppRow; type: StatusType; text?: boolean }) {
  const live = app.enabled && app.running;
  if (type === 'app') {
    const label = live ? '运行中' : '已停用';
    return <Dot ok={live} idle={!live} label={label} text={text} />;
  }
  const ok = live && (type === 'device' ? app.connected : app.mqtt);
  const label = ok ? '已连接' : '断开';
  return <Dot ok={ok} idle={!live} label={label} text={text} />;
}

const parseTime = (value: string) => new Date(value.replace(' ', 'T')).getTime();
const readFailed = (p: Point) => !p.value || p.value === '异常' || p.value === '—';
const faultPrefix: Record<StatusType, string> = { app: 'APP-', device: 'DEV-', mqtt: 'MQ-' };
const openFault = (d: Data, a: AppRow, type: StatusType) =>
  d.incidents.find(i => i.owner === a.id && !i.end && i.code.startsWith(faultPrefix[type]));

function flowOf(d: Data, a: AppRow, now = liveTime()) {
  const live = a.enabled && a.running;
  const count = d.sheets.find(s => s.id === a.sheet)?.rows.length ?? 0;
  const collecting = live && a.connected && count > 0;
  const reporting = collecting && a.mqtt;
  const before = (type: StatusType) => {
    const fault = openFault(d, a, type);
    return fault ? parseTime(fault.start) - 1000 : undefined;
  };
  const stopped = live ? undefined : before('app');
  const readEnd = stopped ?? (live && !a.connected ? before('device') : undefined);
  const pubEnd = live && !a.mqtt ? before('mqtt') : undefined;
  const lastPubEnd = readEnd && pubEnd ? Math.min(readEnd, pubEnd) : readEnd ?? pubEnd;
  return {
    live, count, collecting, reporting,
    lastRead: collecting ? timeText(now - 1000) : a.lastRead ?? (readEnd ? timeText(readEnd) : undefined),
    lastPub: reporting ? timeText(now) : a.lastPub ?? (lastPubEnd ? timeText(lastPubEnd) : undefined),
  };
}

function FaultStatus({ app, type }: { app: AppRow; type: StatusType }) {
  const { d } = useIo();
  const live = app.enabled && app.running;
  const broken = type === 'app' ? !live : live && !(type === 'device' ? app.connected : app.mqtt);
  const fault = broken ? openFault(d, app, type) : undefined;
  const reason = fault ? fault.raw.replace(/。$/, '') || fault.name
    : broken && type !== 'app' ? (type === 'device' ? '设备通信中断' : 'MQTT 连接中断') : '';
  return <div className="ioa-fault">
    <Status app={app} type={type} text />
    {reason && <span className="ioa-fault-text">{reason}{fault && <small>（{fault.start} 起）</small>}</span>}
  </div>;
}

function Monitor({ app, close }: { app: AppRow; close: () => void }) {
  const { d, go, retry } = useIo();
  const [inspect, setInspect] = useState(false);
  const host = d.terminals.find(t => t.id === app.terminal);
  const sheet = d.sheets.find(s => s.id === app.sheet);
  const tick = useLiveTick(app.enabled && app.running);
  const { live, collecting, lastRead, lastPub } = flowOf(d, app, liveTime(tick));
  const reachable = managed(d, app);
  const blind = live && !reachable && !app.mqtt;
  const points = (sheet?.rows ?? []).map(row => d.points.find(p => p.id === row.point))
    .filter((p): p is Point => !!p && p.type !== '遥控');
  const failed = points.filter(readFailed).length;
  const backlog = pending(d, app.id);
  return <Panel title={`运行监测 - ${app.name}`} width={720} close={close}>
    {!reachable && <Alert className="ioa-alert" type="warning" showIcon
      title={host && !host.enabled ? `${host.name}已停用，部分状态可能无法确认。` : `${host?.name ?? '所属终端'}的管理连接中断，部分状态可能无法确认。`} />}
    <div className="ioa-toolbar ioa-meta">
      <span>应用标识：<b>{app.id}</b></span>
      <span>终端名称：<b>{host?.name ?? '—'}</b></span>
      <Button type="link" icon={<FileText size={14} />} onClick={() => go('incidents', { id: app.id })}>异常日志</Button>
    </div>
    <Descriptions bordered size="small" column={1} className="ioa-metrics">
      <Descriptions.Item label={<Head name="应用状态" tip={tips.app} />}><FaultStatus app={app} type="app" /></Descriptions.Item>
      <Descriptions.Item label={<Head name="设备连接" tip={tips.device} />}>{blind ? '未知' : <FaultStatus app={app} type="device" />}</Descriptions.Item>
      <Descriptions.Item label={<Head name="MQTT 连接" tip={tips.mqtt} />}><FaultStatus app={app} type="mqtt" /></Descriptions.Item>
      <Descriptions.Item label={<Head name="读取异常点位" tip={tips.reads} />}>
        {blind ? '未知' : !collecting || !points.length ? '—' : <>
          <span className={failed ? 'ioa-bad' : undefined}>异常 {failed}</span> / 共 {points.length}
          {failed > 0 && <Button type="link" onClick={() => setInspect(true)}>查看异常点位</Button>}
        </>}
      </Descriptions.Item>
      <Descriptions.Item label={<Head name="最近采集" tip={tips.lastRead} />}>{blind ? '未知' : lastRead ?? '—'}</Descriptions.Item>
      <Descriptions.Item label={<Head name="最近上报" tip={tips.lastPub} />}>{lastPub ?? '—'}</Descriptions.Item>
      <Descriptions.Item label={<Head name="补传积压" tip={tips.backlog} />}>
        {blind ? '未知' : <span className={backlog ? 'ioa-bad' : undefined}>{backlog} 条</span>}
        <Button type="link" onClick={() => retry(app.id)}>补传记录</Button>
      </Descriptions.Item>
    </Descriptions>
    {inspect && <Live app={app} onlyFailed close={() => setInspect(false)} />}
  </Panel>;
}

function Live({ app, close, onlyFailed = false }: { app: AppRow; close: () => void; onlyFailed?: boolean }) {
  const { d, go } = useIo();
  const [term, setTerm] = useState('');
  const [failedOnly, setFailedOnly] = useState(onlyFailed);
  const sheet = d.sheets.find(s => s.id === app.sheet);
  const valid = app.enabled && app.running && app.connected && app.mqtt;
  const tick = useLiveTick(valid);
  const rows = (sheet?.rows ?? []).map(m => ({ ...m, info: d.points.find(p => p.id === m.point) }))
    .filter(m => matches(`${m.point} ${m.info?.name ?? ''} ${m.address}`, term))
    .filter(m => !failedOnly || (!!m.info && m.info.type !== '遥控' && readFailed(m.info)));
  return <Panel title={`实时数据 - ${app.name}`} close={close} width={920}>
    <div className="ioa-toolbar">
      <Button type="link" onClick={() => go('points', { id: app.sheet })}>{sheet?.name ?? '采集点表'}</Button>
      {valid ? <>
        <span className="ioa-live"><i />实时刷新</span>
        <span className="ioa-live-time">更新时间：{timeText(liveTime(tick))}</span>
      </> : <span>{app.enabled ? '上报中断，暂无实时值' : '应用已停用'}</span>}
      {onlyFailed && <Checkbox checked={failedOnly} onChange={e => setFailedOnly(e.target.checked)}>仅看异常点位</Checkbox>}
      <Input allowClear placeholder="点位编码 / 名称 / 地址" style={{ width: 196, marginLeft: 'auto' }}
        value={term} onChange={e => setTerm(e.target.value)} />
    </div>
    <Table rowKey="point" dataSource={rows} pagination={paging} scroll={{ x: 718 }} columns={[
      { title: '序号', width: 60, align: 'center', render: (_, m) => rows.indexOf(m) + 1 },
      { title: '点位编码', dataIndex: 'point', ellipsis: true },
      { title: '点位名称', ellipsis: true, render: (_, m) => m.info?.name ?? '—' },
      { title: '类型', width: 74, render: (_, m) => m.info?.type ?? '—' },
      { title: '地址', dataIndex: 'address', ellipsis: true },
      { title: '实时值', render: (_, m) => !valid || !m.info?.value ? '—' : readFailed(m.info) && m.info.type !== '遥控' ? <span className="ioa-bad">{m.info.value}</span>
        : <span key={liveValue(m.info, tick)} className="ioa-live-value">{liveValue(m.info, tick)}</span> },
      { title: '操作', align: 'center', width: 80, render: (_, m) =>
        <Icon label="历史曲线" disabled={!m.info} onClick={() => go('series', { id: m.info?.device, point: m.point, action: 'detail' })}>
          <ChartNoAxesCombined size={16} />
        </Icon> },
    ]} />
  </Panel>;
}

function Logs({ app, close }: { app: AppRow; close: () => void }) {
  const [now] = useState(Date.now);
  const rows = Array.from({ length: 11 }, (_, i) => ({
    name: `InterDtxy.log${i ? `.${i}` : ''}`, size: i ? 1024 : 328, time: now - i * 3600000,
  }));
  function download(row: typeof rows[number]) {
    const record = `${timeText(row.time)} INFO [${app.id}] ${row.name} collector heartbeat\n`;
    const bytes = row.size * 1024;
    const blob = new Blob([record.repeat(Math.ceil(bytes / new Blob([record]).size))]).slice(0, bytes, 'text/plain');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = row.name;
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Panel title={`下载日志 - ${app.name}`} close={close} width={Math.max(660, Math.round(window.innerWidth / 2))}>
    <Table rowKey="name" pagination={false} dataSource={rows} scroll={{ x: 565 }} columns={[
      { title: '序号', align: 'center', width: 60, render: (_, __, i) => i + 1 },
      { title: '文件名称', dataIndex: 'name' },
      { title: '文件大小', width: 100, render: (_, r) => `${r.size} KB` },
      { title: '时间', width: 174, render: (_, r) => timeText(r.time) },
      { title: '操作', align: 'center', width: 72, render: (_, r) =>
        <Icon label={`下载 ${r.name}`} onClick={() => download(r)}><Download size={16} /></Icon> },
    ]} />
  </Panel>;
}

type Dialog = { type: 'form' | 'config' | 'monitor' | 'live' | 'logs' | 'toggle'; id?: string };

export function Apps() {
  const { d, set, target, go, remove, retry } = useIo();
  const { message } = App.useApp();
  const { md } = Grid.useBreakpoint();
  const [dialog, open] = useState<Dialog | undefined>(() => {
    const { action, id } = target;
    if (id && (action === 'monitor' || action === 'live' || action === 'logs')) return { type: action, id };
  });
  const [terminal, setTerminal] = useState<string | undefined>(target.terminal);
  const [site, setSite] = useState<string>();
  const [term, setTerm] = useState(target.id ?? '');
  const [query, setQuery] = useState(term);
  const close = () => open(undefined);
  const app = d.apps.find(a => a.id === dialog?.id);
  const rows = d.apps.filter(a => (!terminal || a.terminal === terminal) && (!site || site === project)
    && matches(`${a.id} ${a.name}`, query));
  function toggle(a: AppRow) {
    const enabled = !a.enabled;
    const active = d.incidents.filter(i => i.owner === a.id && !i.end);
    const connected = enabled && !active.some(i => i.code.startsWith('DEV-'));
    const mqtt = enabled && !active.some(i => i.code.startsWith('MQ-'));
    const { lastRead, lastPub } = flowOf(d, a);
    set(prev => ({ ...prev, apps: prev.apps.map(item => item.id === a.id
      ? { ...item, enabled, running: enabled, connected, mqtt, lastRead, lastPub } : item),
      incidents: enabled ? prev.incidents.map(i => i.owner === a.id && !i.end && i.code.startsWith('APP-') ? { ...i, end: snapshotTime } : i) : prev.incidents }));
    message.success(enabled ? '应用已启用' : '应用已停用');
    close();
  }
  return <>
    <Header title="APP应用管理" add={() => open({ type: 'form' })}>
      <Select allowClear placeholder="项目名称" style={{ width: 146 }} options={options([project])} value={site} onChange={setSite} />
      <Select allowClear placeholder="终端名称" style={{ width: 164 }} value={terminal} onChange={setTerminal}
        options={d.terminals.map(t => ({ label: t.name, value: t.id }))} showSearch={{ optionFilterProp: 'label' }} />
      <Input allowClear prefix={<Search size={14} />} placeholder="应用标识 / 应用名" style={{ width: 194 }}
        value={term} onChange={e => { setTerm(e.target.value); if (!e.target.value) setQuery(''); }} onPressEnter={() => setQuery(term)} />
      <Button type="primary" onClick={() => setQuery(term)}>查询</Button>
    </Header>
    <Table<AppRow> rowKey="id" dataSource={rows} pagination={paging} scroll={{ x: 1230 }} columns={[
      { title: '序号', width: 56, align: 'center', render: (_, a) => rows.indexOf(a) + 1 },
      { title: '应用名称', ellipsis: { showTitle: false }, render: (_, a) =>
        <Tooltip title={`${a.name} · ${a.id}`}><span>{a.name}</span></Tooltip> },
      { title: <Head name="设备连接" tip={tips.device} />, align: 'center', width: 108, render: (_, a) => <Status type="device" app={a} /> },
      { title: <Head name="应用状态" tip={tips.app} />, align: 'center', width: 108, render: (_, a) => <Status type="app" app={a} /> },
      { title: '终端名称', ellipsis: true, render: (_, a) => d.terminals.find(t => t.id === a.terminal)?.name ?? '—' },
      { title: '项目名称', width: 134, render: () => project },
      { title: '通信协议', ellipsis: true, render: (_, a) => d.templates.find(t => t.id === a.template)?.name ?? '—' },
      { title: '运行包名称', dataIndex: 'file', ellipsis: true },
      { title: '版本号', dataIndex: 'version', width: 80, ellipsis: true },
      { title: '采集点表', ellipsis: { showTitle: false }, render: (_, a) => {
        const sheet = d.sheets.find(s => s.id === a.sheet);
        const note = sheet?.status === '待更新' ? '点表已更新，尚未下发至 APP' : sheet?.status === '未下发' ? '点表尚未下发至 APP' : '';
        return <Tooltip title={note ? `${sheet!.name}：${note}` : sheet?.name}>
          <div className="ioa-sheet-cell">
            <Button className="ioa-sheet" type="link" onClick={() => go('points', { id: a.sheet })}>{sheet?.name ?? '—'}</Button>
            {note && <i className="ioa-sheet-dot" role="img" aria-label={note} />}
          </div>
        </Tooltip>;
      } },
      { title: '操作', width: 168, align: 'center', fixed: md ? 'end' : false, render: (_, a) => <div className="ioa-actions">
        <Icon label={a.enabled ? '停用' : '启用'} onClick={() => open({ type: 'toggle', id: a.id })}>
          {a.enabled ? <Square size={14} /> : <Play size={15} />}
        </Icon>
        <Icon label={!a.deployed ? '应用配置（尚未下发）' : hasUndeployed(a) ? '应用配置（有更新未下发）' : '应用配置'}
          onClick={() => open({ type: 'config', id: a.id })}><FileCog size={16} />{hasUndeployed(a) && <i className="ioa-more-dot" />}</Icon>
        <Icon label="运行监测" onClick={() => open({ type: 'monitor', id: a.id })}><Activity size={16} /></Icon>
        <Icon label="实时数据" onClick={() => open({ type: 'live', id: a.id })}><ChartNoAxesCombined size={16} /></Icon>
        <Dropdown trigger={['hover', 'click']} placement="bottomRight" rootClassName="ioa-more" menu={{ items: [
          { key: 'edit', icon: <Pencil size={15} />, label: '编辑', onClick: () => open({ type: 'form', id: a.id }) },
          { key: 'logs', icon: <FileText size={15} />, label: '下载日志', onClick: () => open({ type: 'logs', id: a.id }) },
          { key: 'retry', icon: <ArrowDownToLine size={15} />, label: <>补传记录<span className={pending(d, a.id) ? 'ioa-more-count has' : 'ioa-more-count'}>积压 {pending(d, a.id)} 条</span></>, onClick: () => retry(a.id) },
          { type: 'divider' },
          { key: 'remove', icon: <Trash2 size={15} />, label: '删除', danger: true, onClick: () => remove(a.id) },
        ] }}>
          <Button type="link" size="small" className="io-icon ioa-more-btn"
            aria-label={pending(d, a.id) ? `更多操作（存在 ${pending(d, a.id)} 条离线缓存数据待处理）` : '更多操作'}>
            <Ellipsis size={16} />{pending(d, a.id) > 0 && <i className="ioa-more-dot" />}
          </Button>
        </Dropdown>
      </div> },
    ]} />
    {dialog?.type === 'form' && <AppForm row={app} close={close} />}
    {app && dialog?.type === 'monitor' && <Monitor app={app} close={close} />}
    {app && dialog?.type === 'live' && <Live app={app} close={close} />}
    {app && dialog?.type === 'logs' && <Logs app={app} close={close} />}
    {app && dialog?.type === 'toggle' && <Modal open title={`${app.enabled ? '停用' : '启用'}应用`} onCancel={close}
      okText="确定" cancelText="取消" onOk={() => toggle(app)} okButtonProps={{ disabled: !app.enabled && !managed(d, app) }}>
      {app.enabled ? `确定停用「${app.name}」？停用后将停止采集和上报。`
        : managed(d, app) ? `确定启用「${app.name}」？` : '终端未启用或管理连接不可用，暂时无法启用应用。'}
    </Modal>}
    {app && dialog?.type === 'config' && <ConfigPanel dispatch source={app} close={close} title={`应用配置 - ${app.name}`}
      notice={!app.deployed ? '配置尚未下发，请点击“保存并下发”。' : hasUndeployed(app) ? '已保存的配置有更新尚未下发，点击“保存并下发”后生效。' : undefined}
      save={(files, send) => {
        if (send && !managed(d, app)) {
          message.warning('终端管理连接不可用，请先保存配置，恢复后再下发');
          return;
        }
        set(prev => ({ ...prev, apps: prev.apps.map(a => a.id === app.id ? { ...a, ...files, deployed: send ? files : a.deployed } : a),
          sheets: send ? prev.sheets.map(s => s.id === app.sheet ? { ...s, status: '已同步' } : s) : prev.sheets,
          audit: send ? [`已下发应用配置：${app.name}（${app.id}）`, ...prev.audit] : prev.audit }));
        message.success(send ? '配置已保存并下发' : hasUndeployed({ ...app, ...files }) ? '配置已保存，尚未下发' : '配置已保存');
        close();
      }} />}
  </>;
}
