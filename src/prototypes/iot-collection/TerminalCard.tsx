import React, { useEffect, useState } from 'react';
import { Button, Popover, Tooltip } from 'antd';
import {
  Activity, ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronUp, CircleCheck, CirclePause, Info, Layers, Server, TriangleAlert, Unplug,
} from 'lucide-react';
import { pending, useIo, type AppRow, type Incident, type Terminal } from './model';

export type RegisteredTerminal = Terminal & { createdAt?: string };

// 新登记的终端没有注册或心跳记录，不能套用样例服务器的遥测值。
export const hosts: Record<string, { created: string; registered: string; online: string; heartbeat: string }> = {
  t1: { created: '2026-10-10 09:20:00', registered: '2026-10-10 09:31:05', online: '2026-12-18 08:00:00', heartbeat: '2026-12-25 11:29:55' },
  t2: { created: '2026-10-10 10:10:00', registered: '2026-10-10 10:14:25', online: '2026-12-16 14:20:00', heartbeat: '2026-12-25 11:04:23' },
  t3: { created: '2026-10-12 15:40:00', registered: '2026-10-12 15:52:15', online: '2026-12-25 04:11:16', heartbeat: '2026-12-25 11:29:58' },
};

export const reporting = (a: AppRow) => a.enabled && a.running && a.connected && a.mqtt;

type Metric = 'cpu' | 'mem' | 'disk';
export type Resource = { key: Metric; name: string; code: string; value: number; threshold: number; detail: string };

export function telemetry(row: Terminal) {
  const small = row.id === 't3';
  const resources: Resource[] = [
    { key: 'cpu', name: 'CPU', code: 'RES-001', value: small ? 18 : 32, threshold: row.cpu, detail: small ? '4 核' : '8 核' },
    { key: 'mem', name: '内存', code: 'RES-002', value: small ? 38 : 56, threshold: row.mem, detail: small ? '3 / 8 GB' : '9 / 16 GB' },
    { key: 'disk', name: '磁盘', code: 'RES-003', value: small ? 40 : 62, threshold: row.disk, detail: small ? '剩余 120 / 200 GB' : '剩余 190 / 500 GB' },
  ];
  return {
    resources,
    up: small ? 168 : 426,
    down: small ? 52 : 89,
    version: 'v2.4.1',
    uptime: small ? '7 小时 18 分' : '7 天 3 小时 30 分',
    restarts: small ? 1 : 0,
    restartAt: small ? '04:11:16' : '',
  };
}

export type HostState = 'online' | 'offline' | 'pending' | 'disabled';
const isOutage = (e: Incident) => e.code.startsWith('AG-') || e.code.startsWith('HOST-');

export function hostState(row: Terminal): HostState {
  if (!row.enabled) return 'disabled';
  if (row.online) return 'online';
  return hosts[row.id] ? 'offline' : 'pending';
}
export const hostStates: { key: HostState; label: string; tip: string; color: string }[] = [
  { key: 'pending', label: '待注册', tip: '新登记的终端，Agent 尚未注册。', color: '#3f83e8' },
  { key: 'online', label: '已连接', tip: 'Agent 心跳正常。', color: '#1fa971' },
  { key: 'offline', label: '失联', tip: 'Agent 已注册，但心跳超时。', color: '#e5832a' },
  { key: 'disabled', label: '已停用', tip: '终端已被人工停用。', color: '#9aa6b6' },
];
export const stateInfo = (state: HostState) => hostStates.find(s => s.key === state)!;

function Meter({ r, known }: { r: Resource; known: boolean }) {
  const over = known && r.value >= r.threshold;
  const brief = r.detail.replace(/ \/ \d+ GB$/, ' GB');
  const detail = known ? (r.key === 'disk' ? brief : r.detail) : '暂无读数';
  return <Tooltip title={`${known ? `${r.detail}，` : ''}${r.name}告警阈值 ${r.threshold}%`}>
    <div className="tc-meter" data-over={over} data-known={known}>
      <div className="tc-meter-top">
        <b>{r.name}</b>
        <span>{detail}</span>
      </div>
      <div className="tc-meter-read">
        <strong>{known ? <>{r.value}<small>%</small></> : '未知'}</strong>
        <span>{over ? '已超阈值' : '阈值'} <b>{r.threshold}%</b></span>
      </div>
      <div className="tc-bar" aria-hidden="true">
        {known && <i style={{ width: `${Math.min(r.value, 100)}%` }} />}
        <em style={{ left: `${r.threshold}%` }} title={`阈值 ${r.threshold}%`} />
      </div>
    </div>
  </Tooltip>;
}

function fault(a: AppRow) {
  return !a.running ? '异常停止' : !a.connected ? '设备通信异常' : '上报中断';
}

function ManagedApps({ row }: { row: Terminal }) {
  const { d, go, retry } = useIo();
  const apps = d.apps.filter(a => a.terminal === row.id);
  const ok = apps.filter(reporting).length;
  const bad = apps.filter(a => a.enabled && !reporting(a));
  const off = apps.filter(a => !a.enabled).length;
  const stuck = apps.filter(a => pending(d, a.id) > 0);
  const backlog = stuck.reduce((n, a) => n + pending(d, a.id), 0);
  const parts = [
    { key: 'ok', label: '正常上报', n: ok },
    { key: 'bad', label: '上报异常', n: bad.length },
    { key: 'off', label: '已停用', n: off },
  ];
  return <section className="tc-zone tc-apps">
    <header>
      <h4>所管应用</h4>
      <button type="button" className="tc-total" aria-label={`查看${row.name}的 ${apps.length} 个应用`}
        onClick={() => go('apps', { terminal: row.id })}>
        <b>{apps.length}</b>个<ChevronRight size={14} />
      </button>
    </header>
    {apps.length ? <>
      <div className="tc-dist" role="img" aria-label={parts.map(p => `${p.label} ${p.n}`).join('，')}>
        {parts.filter(p => p.n).map(p => <i key={p.key} data-k={p.key} style={{ flexGrow: p.n }} />)}
      </div>
      <ul className="tc-counts">
        {parts.map(p => <li key={p.key} data-k={p.key}><span>{p.label}</span><b>{p.n}</b></li>)}
      </ul>
      <div className="tc-faults">
        {bad.length ? bad.slice(0, 3).map(a => <button key={a.id} type="button" onClick={() => go('apps', { id: a.id, action: 'monitor' })}>
          <span title={a.name}>{a.name}</span><em>{fault(a)}</em><ChevronRight size={13} />
        </button>) : <div className="tc-clear"><CircleCheck size={15} />{ok ? '启用中的应用均正常上报' : '暂无启用的应用'}</div>}
        {bad.length > 3 && <button type="button" className="tc-more" onClick={() => go('apps', { terminal: row.id })}>另有 {bad.length - 3} 个异常应用</button>}
      </div>
      {backlog > 0 && <button type="button" className="tc-backlog" title={`查看${stuck[0].name}的补传记录`} onClick={() => retry(stuck[0].id)}>
        <Layers size={14} />补传积压<b>{backlog.toLocaleString('en-US')}</b>条<ChevronRight size={13} />
      </button>}
    </> : <div className="tc-none">暂未关联采集应用</div>}
  </section>;
}

function AlertLine({ log, terminal }: { log: Incident; terminal: string }) {
  const outage = log.owner === terminal && isOutage(log);
  const Glyph = outage ? Unplug : log.code.startsWith('RES-') ? Activity : TriangleAlert;
  const detail = outage ? '管理连接中断，主机资源暂不可知；应用状态以 MQTT 上报为准。' : log.raw;
  return <div className="tc-alert-line" title={`${log.object} ${log.code} ${log.name}：${detail}`}>
    <Glyph size={15} />
    <b>{log.name}</b>
    {log.owner !== terminal && <em>{log.object}</em>}
    <span>{log.start.slice(11)} 起</span>
    <span className="tc-alert-raw">{detail}</span>
  </div>;
}

function AlertTicker({ logs, terminal }: { logs: Incident[]; terminal: string }) {
  const { go } = useIo();
  const [view, setView] = useState<{ at: number; from?: number; dir: 1 | -1; tick: number }>({ at: 0, dir: 1, tick: 0 });
  const [paused, pause] = useState(false);
  const total = logs.length;
  const at = view.at % total;
  const step = (dir: 1 | -1) => setView(v => {
    const from = v.at % total;
    return { at: (from + dir + total) % total, from, dir, tick: v.tick + 1 };
  });
  useEffect(() => {
    if (total < 2 || paused) return;
    const timer = window.setTimeout(() => step(1), 2000);
    return () => window.clearTimeout(timer);
  }, [total, paused, view.tick]);
  const current = logs[at];
  const leaving = view.from !== undefined && view.from < total && view.from !== at ? logs[view.from] : undefined;
  return <div className="tc-alert" data-level={isOutage(current) ? 'off' : 'bad'} role="region" aria-label="正在发生的异常"
    onMouseEnter={() => pause(true)} onMouseLeave={() => pause(false)}>
    <div className="tc-alert-view" data-dir={view.dir}>
      {leaving && <div key={`out${view.tick}`} className="tc-alert-out" aria-hidden="true"><AlertLine log={leaving} terminal={terminal} /></div>}
      <div key={`in${view.tick}`} className={leaving ? 'tc-alert-in' : undefined}><AlertLine log={current} terminal={terminal} /></div>
    </div>
    {total > 1 && <div className="tc-alert-pager">
      <button type="button" aria-label="上一条异常" onClick={() => step(-1)}><ChevronUp size={14} /></button>
      <span>{at + 1}/{total}</span>
      <button type="button" aria-label="下一条异常" onClick={() => step(1)}><ChevronDown size={14} /></button>
    </div>}
    <button type="button" className="tc-alert-go" onClick={() => go('incidents', { id: terminal, action: 'active' })}>异常日志查询</button>
  </div>;
}

export function TerminalCard({ row, index, monitor, actions }: {
  row: RegisteredTerminal; index: number; monitor: () => void; actions: React.ReactNode;
}) {
  const { d } = useIo();
  const host = hosts[row.id];
  const state = hostState(row);
  const live = state === 'online';
  const compact = state === 'disabled' || state === 'pending';
  const t = telemetry(row);
  const owners = new Set([row.id, ...d.apps.filter(a => a.terminal === row.id).map(a => a.id)]);
  const ongoing = d.incidents.filter(e => !e.end && owners.has(e.owner)).sort((a, b) => b.start.localeCompare(a.start));
  const remote = (value: React.ReactNode) => live ? value : state === 'offline' ? '未知' : '—';
  const uptime = t.uptime.replace(/ 天 /, '天').replace(/ 小时 ?/, '小时').replace(/ 分/, '分');
  const archive = <dl className="tc-archive">
    <dt>创建时间</dt><dd>{row.createdAt ?? host?.created ?? '—'}</dd>
    <dt>注册时间</dt><dd>{host?.registered ?? '—'}</dd>
    <dt>最后上线时间</dt><dd>{host?.online ?? '—'}</dd>
    {row.note && <><dt>备注</dt><dd>{row.note}</dd></>}
  </dl>;
  const facts: [string, React.ReactNode][] = [
    ['接入用户', row.user],
    ['Agent 版本', remote(t.version)],
    ['运行时长', remote(uptime)],
    ['异常重启', remote(t.restarts ? <Tooltip title={`最近一次 ${t.restartAt}`}><span className="tc-warn">{t.restarts} 次</span></Tooltip> : '0 次')],
  ];
  return <article className="tc-card" data-state={state} style={{ '--i': index } as React.CSSProperties} aria-label={row.name}>
    <div className="tc-head">
      <span className="tc-icon"><Server size={18} strokeWidth={1.8} /></span>
      <div className="tc-id">
        <h3 title={row.name}>{row.name}</h3>
        <code>{row.id}</code>
      </div>
      <span className="tc-state"><i />{stateInfo(state).label}</span>
      <span className="tc-beat">最近心跳<b>{host ? host.heartbeat.slice(5) : '—'}</b></span>
      <div className="tc-tags">
        <span className="tc-mono">{row.ip}</span><span>{row.port}</span><span>{row.os} / {row.arch}</span>
      </div>
      <Popover content={archive} title="登记信息" trigger={['hover', 'click']}>
        <button type="button" className="tc-info" aria-label={`${row.name}登记信息`}><Info size={15} /></button>
      </Popover>
      <div className="tc-actions">
        <Button icon={<Activity size={14} />} onClick={monitor}>运行监测</Button>
        {actions}
      </div>
    </div>
    {ongoing.length > 0 && <AlertTicker logs={ongoing} terminal={row.id} />}
    <dl className="tc-meta">
      {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
    <div className="tc-body" data-compact={compact}>
      {compact
        ? <section className="tc-zone tc-idle">
          {state === 'disabled' ? <CirclePause size={22} strokeWidth={1.5} /> : <Server size={22} strokeWidth={1.5} />}
          <div>
            <b>{state === 'disabled' ? '已主动停用，暂停管理监测' : '等待 Agent 注册'}</b>
            <span>{state === 'disabled' ? '重新启用后恢复资源与连接监测。' : '终端完成注册并上报心跳后，将显示资源负载。'}</span>
          </div>
        </section>
        : <section className="tc-zone tc-res">
          <header>
            <h4>服务器资源</h4>
            <span>当前用量与告警阈值</span>
          </header>
          <div className="tc-meters">{t.resources.map(r => <Meter key={r.key} r={r} known={live} />)}</div>
          <div className="tc-net">
            <span>网络</span>
            <span><ArrowUp size={13} />上行 <b>{remote(`${t.up} KB/s`)}</b></span>
            <span><ArrowDown size={13} />下行 <b>{remote(`${t.down} KB/s`)}</b></span>
          </div>
        </section>}
      <ManagedApps row={row} />
    </div>
  </article>;
}
