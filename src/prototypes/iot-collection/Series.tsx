import React, { useState } from 'react';
import { Button, DatePicker, Empty, Input, Radio, Select, Table, Tabs } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { ChartNoAxesCombined, Search } from 'lucide-react';
import { Header, Icon, useIo, type Data, type Point } from './model';
import { IoTree } from './Points';
import { liveTime, liveValue, useLiveTick } from './live';
import { includes } from './forwardScope';
import './points.css';

const snapshot = dayjs('2026-12-25 11:30:00');
const stamp = 'YYYY-MM-DD HH:mm:ss';
type Period = [Dayjs, Dayjs];
const initial: Period = [snapshot.subtract(2, 'hour'), snapshot];

function category(p: Point) {
  if (p.type === '遥控') return '控制指令';
  if (/故障|报警|超时/.test(p.name)) return '故障报警';
  if (/在线|通信/.test(p.name)) return '通信状态';
  if (p.type === '遥测') return '工艺参数';
  return '运行状态';
}
function unit(p: Point) {
  if (p.type !== '遥测') return '';
  const units: Record<string, string> = { 温度: '℃', 电流: 'A', 计数: '次', 耗时: 'ms', 坐标: 'mm', 深度: 'mm', 实时重量: 't', 重量: 'kg' };
  return Object.entries(units).find(([k]) => p.name.includes(k))?.[1] || '';
}
function sources(d: Data, p: Point) {
  return d.apps.filter(a => d.sheets.some(s => s.id === a.sheet && s.rows.some(r => r.point === p.id)));
}
function reading(d: Data, p: Point, tick: number) {
  const apps = sources(d, p);
  const active = apps.filter(a => a.enabled && a.running);
  const valid = active.some(a => a.connected && a.mqtt);
  const error = p.value === '异常' || (active.length && !valid);
  const missing = !p.value || p.value === '—' || !active.length;
  const state = missing ? '无数据' : error ? '异常' : '正常';
  return {
    value: missing ? '—' : valid || p.value === '异常' ? liveValue(p, tick) : '—',
    time: state === '正常' ? dayjs(liveTime(tick)).format(stamp) : '—',
    state, color: missing ? '#8795ab' : error ? '#d7473f' : '#159563',
  };
}

function HistoryChart({ point, period }: { point: Point; period: Period }) {
  const { d } = useIo();
  const [hover, setHover] = useState<number>();
  const [from, to] = period.map(t => t.valueOf());
  const span = to - from;
  const apps = sources(d, point);
  const number = Number(point.value);
  const store = d.forwards.find(f => f.primary);
  if (!store) return <Empty description="尚未设置平台历史数据源，请在转发配置中设置"/>;
  if (apps.length && !includes(d, store, point.id)) return <Empty description="该测点不在平台历史数据源的转发范围内"/>;
  if (!apps.length || !point.value || !Number.isFinite(number) || from > snapshot.valueOf())
    return <Empty description={point.value === '异常' ? '采集异常，暂无有效历史值' : '所选时段暂无历史数据'}/>;

  const gaps = d.batches.filter(b => b.owner === store.id || apps.some(a => a.id === b.owner))
    .filter(b => b.lost || b.waiting || b.failed).map(b => {
      const start = b.lost ? `${b.end.slice(0, 5)}${b.lost.split(' 至 ')[0]}` : b.start;
      return { id: b.id, from: dayjs(start).valueOf(), to: dayjs(b.end || snapshot).valueOf(),
        reason: b.lost ? '缓存已满，无法补回' : b.failed ? '补传失败' : '待补传' };
    }).filter(g => g.to >= from && g.from <= to);
  const digital = point.type !== '遥测';
  const extent = Math.max(1, Math.abs(number) * 0.12);
  const min = digital ? 0 : number - extent, max = digital ? 1 : number + extent;
  const x = (time: number) => 70 + (time - from) * 780 / span;
  const y = (value: number) => 280 - (value - min) * 240 / (max - min);
  const samples = Array.from({ length: 241 }, (_, i) => {
    const time = from + span * i / 240;
    const t = (snapshot.valueOf() - time) / 60000;
    if (t < 0 || gaps.some(g => time >= g.from && time <= g.to)) return null;
    const value = digital ? (t % 47 > 41 ? 1 - number : number) :
      number + extent * (.48 * Math.sin(t / 8) + .22 * Math.sin(t / 2) + .13 * Math.sin(t * 3.2));
    return { time, value };
  });
  const trace = samples.map((s, i) => {
    if (!s) return '';
    const last = samples[i - 1];
    const split = !last || gaps.some(g => g.from > last.time && g.from < s.time);
    if (!split && digital) return `H${x(s.time)}V${y(s.value)}`;
    return `${split ? 'M' : 'L'}${x(s.time)} ${y(s.value)}`;
  }).join('');
  const focus = samples[hover ?? -1];
  const tick = span >= 86400000 ? 'MM-DD HH:mm' : span < 600000 ? 'HH:mm:ss' : 'HH:mm';
  const format = (n: number) => digital ? String(n) : n.toFixed(2);
  return <div className="iop-history">
    <div className="iop-sub"><strong>{point.name}{unit(point) && `（${unit(point)}）`}</strong>
      {focus && <span>{dayjs(focus.time).format(stamp)}　{format(focus.value)} {unit(point)}</span>}
      <span className="iop-end">{period[0].format(stamp)} 至 {period[1].format(stamp)}</span>
    </div>
    <svg viewBox="0 0 900 332" role="img" aria-label={`${point.name}历史曲线`}
      onMouseLeave={() => setHover(undefined)} onMouseMove={e => {
        const rect = e.currentTarget.getBoundingClientRect();
        setHover(Math.round(((e.clientX - rect.left) / rect.width * 900 - 70) * 240 / 780));
      }}>
      {Array.from({ length: digital ? 2 : 5 }, (_, i) => {
        const n = min + i * (max - min) / (digital ? 1 : 4);
        return <g key={i}><text x="57" y={y(n) + 4} textAnchor="end">{format(n)}</text>
          <line x1="70" y1={y(n)} x2="850" y2={y(n)} stroke="#dbe5f4" strokeDasharray="4 3"/></g>;
      })}
      {[0, 1, 2, 3, 4, 5, 6].map(i => <text key={i} x={70 + i * 130} y="306" textAnchor="middle">{dayjs(from + span * i / 6).format(tick)}</text>)}
      {gaps.map(g => <rect key={g.id} x={x(Math.max(g.from, from))} y="40" width={Math.max(1, x(Math.min(g.to, to)) - x(Math.max(g.from, from)))} height="240" fill="#fff0da"/>)}
      <path d={trace} stroke="#3886e9" strokeWidth="2" fill="none"/>
      {focus && <><line x1={x(focus.time)} x2={x(focus.time)} y1="40" y2="280" stroke="#8ea6c7" strokeDasharray="4 3"/>
        <circle cx={x(focus.time)} cy={y(focus.value)} r="4" fill="#3886e9" stroke="white"/></>}
    </svg>
    {!trace && <div>所选时段暂无有效样本</div>}
    {gaps.map(g => <div className="iop-gap" key={g.id}>历史缺口：{dayjs(g.from).format(stamp)} 至 {dayjs(g.to).format(stamp)}（{g.reason}）</div>)}
  </div>;
}

export default function Series() {
  const { d, target } = useIo();
  const devices = Array.from(new Map(d.points.map(p => [p.device, { id: p.device, module: p.module, name: p.device, device: p.device }])).values());
  const requested = d.points.find(p => p.id === target.point);
  const owner = d.sheets.find(s => s.id === target.id);
  const [device, setDevice] = useState(requested?.device || owner?.device || devices.find(x => x.id === target.id)?.id || devices[0]?.id);
  const [tab, setTab] = useState(requested && target.action === 'detail' ? 'chart' : 'live');
  const [grouping, setGrouping] = useState('category');
  const [pointId, setPointId] = useState(requested?.id);
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Period>(initial);
  const [period, setPeriod] = useState<Period>(initial);
  const points = d.points.filter(p => p.device === device && `${p.id} ${p.name}`.toLowerCase().includes(query.toLowerCase().trim()));
  const active = points.find(p => p.id === pointId) || points.find(p => p.type === '遥测') || points[0];
  const tick = useLiveTick(tab === 'live');
  const group = (p: Point) => grouping === 'category' ? category(p) : p.type;
  const rows = Array.from(new Set(points.map(group))).flatMap(key => {
    const items = points.filter(p => group(p) === key);
    return items.map((p, i) => ({ ...p, ...reading(d, p, tick), group: key, span: i ? 0 : items.length }));
  });
  const invalid = !draft[0].isBefore(draft[1]);
  return <div className="iop-layout">
    <IoTree leaves={devices} selected={device} select={key => {
      setDevice(key); setPointId(undefined); setKeyword(''); setQuery('');
    }}/>
    <section className="iop-body">
      <Header title="设备监测">
        <Input style={{ width: 212 }} placeholder="指标名称 / 点位编码" allowClear value={keyword}
          onChange={e => { setKeyword(e.target.value); if (!e.target.value) setQuery(''); }} onPressEnter={() => setQuery(keyword)}/>
        <Button type="primary" icon={<Search size={14}/>} onClick={() => setQuery(keyword)}>查询</Button>
      </Header>
      <div className="iop-sub"><strong>{device}</strong></div>
      <Tabs activeKey={tab} onChange={setTab} items={[{ key: 'live', label: '实时数据' }, { key: 'chart', label: '参数曲线' }]}
        tabBarExtraContent={tab === 'live' && <Radio.Group value={grouping} onChange={e => setGrouping(e.target.value)}>
          <Radio value="category">按参数分类</Radio><Radio value="type">按点位类型</Radio>
        </Radio.Group>}/>
      {tab === 'live' ? <Table bordered rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 800 }}
        rowClassName={p => pointId === p.id ? 'iop-focus' : ''}
        columns={[
          { title: grouping === 'category' ? '参数分类' : '点位类型', dataIndex: 'group', width: 104, align: 'center', onCell: p => ({ rowSpan: p.span }) },
          { title: '点位编码', dataIndex: 'id', ellipsis: true },
          { title: '指标名称', dataIndex: 'name', ellipsis: true },
          { title: '实时值', width: 95, render: (_, p) => <span style={{ color: p.state === '正常' ? undefined : p.color }}>{p.value}</span> },
          { title: '单位', width: 64, render: (_, p) => unit(p) || '—' },
          { title: '采集状态', width: 90, render: (_, p) => <span style={{ color: p.color }}>{p.state}</span> },
          { title: '采集时间', dataIndex: 'time', width: 175 },
          { title: '操作', width: 68, align: 'center', fixed: 'right', render: (_, p) =>
            <Icon label="查看参数曲线" onClick={() => { setPointId(p.id); setTab('chart'); }}><ChartNoAxesCombined size={16}/></Icon> },
        ]}/> : !active ? <Empty description="没有符合查询条件的指标"/> : <>
        <div className="iop-sub">
          <Select aria-label="选择指标" style={{ width: 192 }} value={active.id} onChange={setPointId}
            options={points.map(p => ({ label: p.name, value: p.id }))}/>
          <DatePicker.RangePicker showTime format={stamp} allowClear={false} value={draft} status={invalid ? 'error' : undefined}
            onChange={v => { if (v?.[0] && v[1]) setDraft([v[0], v[1]]); }}/>
          <Button type="primary" disabled={invalid} onClick={() => setPeriod(draft)}>查询曲线</Button>
          <Button onClick={() => { setDraft(initial); setPeriod(initial); }}>重置</Button>
          {invalid && <span className="iop-gap">结束时间必须晚于开始时间</span>}
        </div>
        <HistoryChart key={active.id} point={active} period={period}/>
      </>}
    </section>
  </div>;
}
