import React, { useState } from 'react';
import {
  App, Badge, Button, Empty, Form, Input, InputNumber, Progress, Select, Space, Table, Tooltip,
} from 'antd';
import { Activity, CirclePause, CirclePlay, Database, FileClock, Pencil, Sheet, Trash2 } from 'lucide-react';
import { Header, Icon, Panel, paging, pending, project, useIo } from './model';
import type { AppRow, Terminal } from './model';
import { hosts, hostState, hostStates, reporting, stateInfo, telemetry, TerminalCard, type RegisteredTerminal } from './TerminalCard';
import './terminals.css';

const required = [{ required: true, whitespace: true, message: '请填写此项' }];
const options = (values: string[]) => Array.from(new Set(values)).map(value => ({ value, label: value }));
const trim = (text: string) => text.trim();
const ipPattern = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

function EditFooter({ close, submit }: { close: () => void; submit: () => void }) {
  return <Space><Button onClick={close}>取消</Button><Button type="primary" onClick={submit}>提交</Button></Space>;
}

function Toggle({ enabled, change }: { enabled: boolean; change: () => void }) {
  return <Icon label={enabled ? '停用' : '启用'} onClick={change}>
    {enabled ? <CirclePause size={16} /> : <CirclePlay size={16} />}
  </Icon>;
}

function Status({ value, normal, abnormal }: { value?: boolean; normal: string; abnormal: string }) {
  return <Badge status={value === undefined ? 'default' : value ? 'success' : 'error'}
    text={value === undefined ? '已停用' : value ? normal : abnormal} />;
}

function TerminalEditor({ row, close, done }: {
  row?: Terminal; close: () => void; done: () => void;
}) {
  const { d, set } = useIo();
  const [form] = Form.useForm<Terminal>();
  const users = options(d.terminals.map(t => t.user).concat('iot-demo'));
  const initial = row ?? {
    user: users[0].value, arch: 'X86', os: 'Linux', port: 'eth0', cpu: 80, mem: 80, disk: 80, note: '',
  };
  function save(values: Terminal) {
    const item: RegisteredTerminal = row ? { ...row, ...values } : {
      ...values, online: false, enabled: true, createdAt: new Date().toLocaleString('sv-SE'),
    };
    set(s => ({ ...s, terminals: row ? s.terminals.map(t => t.id === row.id ? item : t) : [item, ...s.terminals] }));
    done();
  }
  return <Panel title={row ? '编辑终端' : '新增终端'} close={close}
    footer={<EditFooter close={close} submit={form.submit} />}>
    <Form form={form} className="io-tm-form" initialValues={initial} onFinish={save}
      labelCol={{ flex: '110px' }} wrapperCol={{ flex: 'auto' }} autoComplete="off">
      <Form.Item label="项目名称" required><Select disabled value={project} options={options([project])} /></Form.Item>
      <Form.Item label="接入用户" name="user" rules={required}><Select options={users} /></Form.Item>
      <Form.Item label="终端标识" name="id" normalize={trim} rules={[...required,
        { pattern: /^[\w.-]+$/, message: '仅允许字母、数字、点、下划线和短横线' },
        { validator: (_, v) => !row && (v in hosts || [...d.terminals, ...d.apps, ...d.forwards].some(t => t.id === v))
          ? Promise.reject(new Error('该标识已使用')) : Promise.resolve() },
      ]}><Input disabled={!!row} maxLength={48} placeholder="请输入唯一标识" /></Form.Item>
      <Form.Item label="终端名称" name="name" normalize={trim} rules={required}><Input maxLength={50} placeholder="请输入终端名称" /></Form.Item>
      <Form.Item label="终端类型" name="arch" rules={required}>
        <Select options={options([...d.terminals.map(t => t.arch), 'X86', 'ARM'])} />
      </Form.Item>
      <Form.Item label="操作系统" name="os" rules={required}>
        <Select options={options([...d.terminals.map(t => t.os), 'Linux', 'Windows', '麒麟'])} />
      </Form.Item>
      <Form.Item label="终端IP" name="ip" normalize={trim} rules={[...required,
        { pattern: ipPattern, message: '请输入有效的 IPv4 地址' },
        { validator: (_, ip) => d.terminals.some(t => t.id !== row?.id && t.ip === ip)
          ? Promise.reject(new Error('该服务器已登记 Agent')) : Promise.resolve() },
      ]}><Input placeholder="例如 192.168.1.10" /></Form.Item>
      <Form.Item label="网口" name="port" normalize={trim} rules={required}><Input placeholder="例如 eth0" maxLength={32} /></Form.Item>
      {([['cpu', 'CPU'], ['mem', '内存'], ['disk', '磁盘']] as const).map(([key, name]) =>
        <Form.Item key={key} label={`${name}阈值`} name={key} rules={[{ required: true, type: 'integer', min: 1, max: 100, message: '请输入 1–100 的整数' }]}>
          <InputNumber min={1} max={100} precision={0} suffix="%" style={{ width: '100%' }} />
        </Form.Item>)}
      <Form.Item className="io-tm-wide" name="note" label="备注">
        <Input.TextArea maxLength={200} rows={3} placeholder="请输入备注" />
      </Form.Item>
    </Form>
  </Panel>;
}

function Measurements({ values }: { values: [string, React.ReactNode][] }) {
  return <dl className="io-tm-details">{values.map(([key, value]) =>
    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
}

function TerminalMonitor({ row, close }: { row: RegisteredTerminal; close: () => void }) {
  const { d, go } = useIo();
  const apps = d.apps.filter(a => a.terminal === row.id);
  const host = hosts[row.id];
  const active = row.enabled && row.online;
  const t = telemetry(row);
  const remote = (value: string) => active ? value : row.enabled ? '未知' : '—';
  const event = d.incidents.find(e => e.owner === row.id && !e.end);
  const resources = t.resources;
  return <Panel title={`终端运行监测 · ${row.name}`} width={900} close={close}>
    <div className="io-tm-line">
      <strong>{row.id}　{row.ip}</strong>
      <Badge color={stateInfo(hostState(row)).color} text={stateInfo(hostState(row)).label} />
      <Button type="link" onClick={() => go('incidents', { id: row.id })}>异常日志</Button>
    </div>
    {!active && <div className="io-tm-notice">{!row.enabled ? '已主动停用，暂停管理监测。' : host
      ? `${event ? event.name + '。' : ''}管理连接中断，无法确认主机运行状态。应用上报状态以 MQTT 接收记录为准。`
      : '等待 Agent 注册，暂无资源和心跳数据。'}</div>}
    <h3 className="io-tm-section">服务器资源</h3>
    <div className="io-tm-resources">{resources.map(r =>
      <div key={r.name}>
        <div><span>{r.name}</span><strong>{remote(`${r.value}%`)}</strong></div>
        {active && <Progress percent={r.value} showInfo={false} size="small"
          strokeColor={r.value >= r.threshold ? '#d4380d' : '#387fe7'} />}
        <div><span>{remote(r.detail)}</span><span>阈值 {r.threshold}%</span></div>
      </div>)}</div>
    <Measurements values={[
      ['系统 / 类型', `${row.os} / ${row.arch}`], ['网口', row.port],
      ['网络上行', remote(`${t.up} KB/s`)], ['网络下行', remote(`${t.down} KB/s`)],
      ['Agent 版本', remote(t.version)], ['启动时间', remote(host?.online ?? '未知')],
      ['运行时长', remote(t.uptime)], ['最近心跳', host?.heartbeat ?? '—'],
      ['异常重启（24h）', remote(t.restarts ? `${t.restarts} 次 · ${t.restartAt}` : '0 次')], ['接入用户', row.user],
      ['创建时间', row.createdAt ?? host?.created ?? '—'], ['注册时间', host?.registered ?? '—'],
      ['最后上线时间', host?.online ?? '—'], ['备注', row.note || '—'],
    ]} />
    <h3 className="io-tm-section">所管应用</h3>
    <div className="io-tm-summary">共 {apps.length} 个　正常上报 {apps.filter(reporting).length}　
      上报异常 {apps.filter(a => a.enabled && !reporting(a)).length}　已停用 {apps.filter(a => !a.enabled).length}</div>
    <Table<AppRow> rowKey="id" pagination={false} dataSource={apps} scroll={{ x: 730 }} columns={[
      { title: 'APP名称', dataIndex: 'name', render: (name, a) =>
        <Button type="link" className="io-tm-link" onClick={() => go('apps', { id: a.id, action: 'monitor' })}>
          {name}{a.edge && '（边缘）'}
        </Button> },
      { title: '管理状态', width: 95, render: (_, a) => !a.enabled || !a.running ? '已停用' : !active ? '管理未知' : '运行中' },
      { title: '数据上报', width: 116, render: (_, a) =>
        <Status value={a.enabled ? reporting(a) : undefined} normal="正常上报" abnormal="上报异常" /> },
      { title: 'CPU', width: 74, render: (_, a, i) => a.enabled ? remote(a.running ? `${6 + i % 4}%` : '0%') : '—' },
      { title: '内存', width: 86, render: (_, a, i) => a.enabled ? remote(a.running ? `${256 + i % 4 * 64} MB` : '0 MB') : '—' },
      { title: '操作', width: 120, fixed: 'right', render: (_, a) => {
        const sheet = d.sheets.find(s => s.id === a.sheet);
        const point = d.points.find(p => p.id === sheet?.rows[0]?.point);
        return <Space size={2}>
          <Icon label="查看点表" disabled={!sheet} onClick={() => go('points', { id: a.sheet })}><Sheet size={16} /></Icon>
          <Icon label="实时读数" disabled={!point} onClick={() => go('series', { id: point?.device, point: point?.id })}><Database size={16} /></Icon>
          <Icon label="异常日志" onClick={() => go('incidents', { id: a.id })}><FileClock size={16} /></Icon>
        </Space>;
      } },
    ]} />
  </Panel>;
}

export function Terminals() {
  const { d, set, target } = useIo();
  const { modal, message: msg } = App.useApp();
  const [editor, edit] = useState<Terminal | 'new'>();
  const [selected, monitor] = useState(target.action === 'monitor' ? target.id : undefined);
  const current = d.terminals.find(t => t.id === selected);
  const rows = d.terminals;
  const count = (state: ReturnType<typeof hostState>) => rows.filter(t => hostState(t) === state).length;
  const managed = d.apps.filter(a => rows.some(t => t.id === a.terminal)).length;
  function remove(row: Terminal) {
    const associated = d.apps.filter(a => a.terminal === row.id);
    if (associated.length) {
      msg.warning(`终端已关联 ${associated.length} 个应用，请先解除关联`);
      return;
    }
    if (row.enabled) { msg.warning('请先停用终端'); return; }
    modal.confirm({
      title: `确认删除终端“${row.name}”？`, content: '删除后无法恢复。', okText: '删除', cancelText: '取消',
      onOk: () => {
        set(s => ({ ...s, terminals: s.terminals.filter(t => t.id !== row.id) }));
        msg.success('终端已删除');
      },
    });
  }
  return <>
    <Header title="终端管理" add={() => edit('new')} addLabel="新增终端">
      <ul className="tc-summary" aria-label="场站终端汇总">
        <li>终端总数<b>{rows.length}</b></li>
        {hostStates.map(s => <Tooltip key={s.key} title={s.tip} placement="bottom" trigger={['hover', 'focus']}>
          <li data-k={s.key} data-zero={count(s.key) === 0} tabIndex={0}>{s.label}<b>{count(s.key)}</b></li>
        </Tooltip>)}
        <li>所管应用<b>{managed}</b></li>
      </ul>
    </Header>
    <div className="tc-list">
      {rows.map((t, i) => <TerminalCard key={t.id} row={t} index={i} monitor={() => monitor(t.id)} actions={<>
        <Toggle enabled={t.enabled} change={() => set(s => ({ ...s, terminals: s.terminals.map(item =>
          item.id === t.id ? { ...item, enabled: !item.enabled } : item) }))} />
        <Icon label="编辑终端" onClick={() => edit(t)}><Pencil size={16} /></Icon>
        <Icon label="删除终端" onClick={() => remove(t)}><Trash2 size={16} /></Icon>
      </>} />)}
      {!rows.length && <Empty description="暂无采集终端"><Button type="primary" onClick={() => edit('new')}>新增终端</Button></Empty>}
    </div>
    {editor && <TerminalEditor row={editor === 'new' ? undefined : editor} close={() => edit(undefined)} done={() => {
      edit(undefined); msg.success('终端已保存');
    }} />}
    {current && <TerminalMonitor row={current} close={() => monitor(undefined)} />}
  </>;
}
