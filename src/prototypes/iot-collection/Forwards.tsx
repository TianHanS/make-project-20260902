import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App, Badge, Button, Checkbox, Empty, Form, Input, InputNumber, Radio, Select, Space, Switch, Table, Tag, Tooltip } from 'antd';
import { Activity, ChevronDown, ChevronRight, CircleCheck, CirclePause, CirclePlay, CircleX, Pencil, PlugZap, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Header, Icon, Panel, paging, pending, project, useIo } from './model';
import type { Forward, ForwardScope, Owner, Point } from './model';
import { endpoint, scopePoints, scopeText, scopeTree, toScope, type ScopeModule } from './forwardScope';
import './terminals.css';
import './forwards.css';

const required = [{ required: true, whitespace: true, message: '请填写此项' }];
const trim = (text: string) => text.trim();
const reject = (text: string) => Promise.reject(new Error(text));
const hit = (text: string, term: string) => text.toLowerCase().includes(term.trim().toLowerCase());
const ipPattern = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const hostPattern = /^(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)*[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i;
const validHost = (v: string) => /^[\d.]+$/.test(v) ? ipPattern.test(v) : hostPattern.test(v);
const storagePattern = /^root(?:\.[^\s.'"`*()+\[\]{},;:]+)+$/;
const failure = '缓存补传（保障 24 小时）';
const overlaps = (a: string, b: string) => a === b || a.startsWith(b + '.') || b.startsWith(a + '.');
const types: Point['type'][] = ['遥信', '遥测', '遥控'];
// Simulated: this documentation address stands for an unreachable database.
const unreachable = (host: string) => host === '192.0.2.254';

type Values = Pick<Forward, 'name' | 'owner' | 'db' | 'host' | 'port' | 'user' | 'storage' | 'primary' | 'note'> & { password?: string };
const connection: (keyof Values)[] = ['db', 'host', 'port', 'user', 'password', 'storage'];

function Status({ row }: { row: Forward }) {
  return <Badge status={!row.enabled ? 'default' : row.failed ? 'error' : 'success'}
    text={!row.enabled ? '已停用' : row.failed ? '写入异常' : '转发正常'} />;
}

function Check({ list, chosen, toggle, label }: { list: Point[]; chosen: Set<string>; toggle: (l: Point[], on: boolean) => void; label: string }) {
  const n = list.filter(p => chosen.has(p.id)).length;
  return <Checkbox aria-label={`勾选${label}的全部测点`} checked={n > 0 && n === list.length}
    indeterminate={n > 0 && n < list.length} onChange={e => toggle(list, e.target.checked)} />;
}

function scopeStats(tree: ScopeModule[], chosen: Set<string>) {
  const list = scopePoints(tree, toScope(tree, chosen));
  return { points: list.length, modules: new Set(list.map(p => p.sheet.module)).size };
}

function ScopePicker({ tree, chosen, setChosen }: { tree: ScopeModule[]; chosen: Set<string>; setChosen: (s: Set<string>) => void }) {
  const [active, setActive] = useState<string>(tree[0] ? 'm:' + tree[0].name : '');
  const [open, setOpen] = useState<string[]>([]);
  const [term, setTerm] = useState('');
  const [type, setType] = useState<string>();
  const [onlyChosen, setOnly] = useState(false);
  const sheets = tree.flatMap(m => m.sheets);
  const current = active === '' ? sheets : sheets.filter(s => active === 'm:' + s.sheet.module || active === 's:' + s.sheet.id);
  const rows = current.flatMap(s => s.points.map(p => ({ ...p, table: s.sheet.name })));
  const visible = rows.filter(p => (!type || p.type === type) && (!onlyChosen || chosen.has(p.id)) && hit(`${p.id} ${p.name} ${p.device}`, term));
  function toggle(list: Point[], on: boolean) {
    const next = new Set(chosen);
    list.forEach(p => on ? next.add(p.id) : next.delete(p.id));
    setChosen(next);
  }
  const node = (key: string, name: string, list: Point[], module?: boolean) => {
    const n = list.filter(p => chosen.has(p.id)).length;
    const expanded = open.includes(name);
    return <div key={key} className={'fw-node' + (module || !key ? '' : ' fw-leaf') + (active === key ? ' on' : '')}>
      {module && <button type="button" className="fw-expand" aria-label={`${expanded ? '收起' : '展开'}${name}`}
        onClick={() => setOpen(expanded ? open.filter(x => x !== name) : [...open, name])}>
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>}
      <Check list={list} chosen={chosen} toggle={toggle} label={name} />
      <button type="button" className="fw-name" title={name} onClick={() => setActive(key)}><span>{name}</span><small>{n}/{list.length}</small></button>
    </div>;
  };
  return <div className="fw-picker">
    <div className="fw-tree">
      {node('', '全部模块', tree.flatMap(m => m.points))}
      {tree.map(m => <React.Fragment key={m.name}>
        {node('m:' + m.name, m.name, m.points, true)}
        {open.includes(m.name) && m.sheets.map(s => node('s:' + s.sheet.id, s.sheet.name, s.points))}
      </React.Fragment>)}
    </div>
    <div className="fw-points">
      <div className="fw-bar">
        <Input allowClear prefix={<Search size={14} />} placeholder="点位编码 / 名称 / 设备" style={{ width: 200 }} value={term} onChange={e => setTerm(e.target.value)} />
        <Select allowClear aria-label="点位类型" placeholder="点位类型" style={{ width: 104 }} value={type} onChange={setType} options={types.map(value => ({ value, label: value }))} />
        <Checkbox checked={onlyChosen} onChange={e => setOnly(e.target.checked)}>仅看已选</Checkbox>
        <span className="fw-end">
          <Button type="link" disabled={!visible.length} onClick={() => toggle(visible, true)}>全选当前</Button>
          <Button type="link" disabled={!visible.length} onClick={() => toggle(visible, false)}>取消当前</Button>
        </span>
      </div>
      <Table rowKey="id" dataSource={visible} scroll={{ y: 460 }} pagination={{ pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的测点" /> }}
        rowSelection={{ selectedRowKeys: [...chosen], preserveSelectedRowKeys: true, columnWidth: 40,
          onChange: keys => setChosen(new Set(keys as string[])), hideSelectAll: visible.length > 50 }}
        columns={[
          { title: '点位编码', dataIndex: 'id', width: 130, ellipsis: true },
          { title: '点位名称', dataIndex: 'name', ellipsis: true },
          { title: '类型', dataIndex: 'type', width: 60 },
          { title: '所属设备', dataIndex: 'device', ellipsis: true },
        ]} />
    </div>
  </div>;
}

function ScopeDrawer({ tree, chosen, close, apply }: { tree: ScopeModule[]; chosen: Set<string>; close: () => void; apply: (s: Set<string>) => void }) {
  const [draft, setDraft] = useState(() => new Set(chosen));
  const stats = scopeStats(tree, draft);
  return <Panel title="选择转发测点" close={close} width={960}
    footer={<Space><Button onClick={close}>取消</Button><Button type="primary" onClick={() => apply(draft)}>确定</Button></Space>}>
    <div className="fw-bar">
      <div className="fw-scope-sum">
        <span><small>已选测点</small><b>{stats.points}</b></span>
        <span><small>涉及模块</small><b>{stats.modules}</b></span>
      </div>
      <Button type="link" disabled={!stats.points} onClick={() => setDraft(new Set())}>清空</Button>
    </div>
    {tree.length ? <div className="fw-picker-drawer"><ScopePicker tree={tree} chosen={draft} setChosen={setDraft} /></div> : <Empty description="点表配置中暂无测点" />}
    <p className="fw-muted">测点来自点表配置。勾选整个模块后，该模块后续新增的测点自动纳入；只勾选部分测点时，范围保持不变。</p>
  </Panel>;
}

function Editor({ row, close }: { row?: Forward; close: () => void }) {
  const { d, set } = useIo();
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const tree = useMemo(() => scopeTree(d), [d.sheets, d.points]);
  const total = tree.reduce((n, m) => n + m.points.length, 0);
  const [owner, setOwner] = useState<Owner>(row?.owner ?? '自有平台');
  const [all, setAll] = useState(row?.scope.all ?? true);
  const [touched, touch] = useState(!!row);
  const [chosen, setChosen] = useState(() => new Set<string>(row && !row.scope.all ? scopePoints(tree, row.scope).map(p => p.id) : []));
  const [scopeError, setScopeError] = useState(false);
  const [picking, setPicking] = useState(false);
  type Test = 'idle' | 'busy' | 'ok' | 'fail' | 'stale';
  const [test, setTest] = useState<Test>(row?.tested ? 'ok' : 'idle');
  const [passed, setPassed] = useState(!!row?.tested);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  const others = d.forwards.filter(f => f.id !== row?.id);
  const taken = others.find(f => f.primary);
  const scope = toScope(tree, chosen);
  const count = scopePoints(tree, scope);
  const modules = new Set(count.map(p => p.sheet.module)).size;

  async function check() {
    let v: Values;
    try { v = await form.validateFields(connection); } catch { return; }
    const id = ++run.current;
    setTest('busy');
    window.setTimeout(() => {
      if (id !== run.current) return;
      const ok = !unreachable(v.host);
      setPassed(ok); setTest(ok ? 'ok' : 'fail');
    }, 700);
  }
  function changed(c: Partial<Values>) {
    if (connection.some(k => k in c)) { run.current++; setPassed(false); setTest(row || passed ? 'stale' : 'idle'); }
    if (c.owner) {
      setOwner(c.owner);
      if (c.owner === '第三方平台') form.setFieldValue('primary', false);
      if (!touched) setAll(c.owner === '自有平台');
    }
  }
  function save(v: Values) {
    const next: ForwardScope = all ? { all: true, modules: [], points: [] } : scope;
    if (!all && !count.length) { setScopeError(true); message.warning('请至少选择一个测点'); return; }
    if (row?.enabled && !passed) { message.warning('转发正在运行，连接信息修改后需先通过连接测试'); return; }
    const { password: _, ...rest } = v;
    const item: Forward = { id: 'f' + Date.now(), enabled: false, failed: false, ...row, ...rest, note: v.note ?? '',
      primary: v.owner === '自有平台' && !!v.primary && !taken, scope: next, tested: passed };
    set(s => ({ ...s, forwards: row ? s.forwards.map(f => f.id === row.id ? item : f) : [...s.forwards, item] }));
    message.success(row ? '转发配置已保存' : '转发配置已保存，当前为停用状态，确认后可启用');
    close();
  }

  return <>
  <Panel title={row ? `编辑转发配置 - ${row.name}` : '新增转发配置'} close={close} width={1000}
    footer={<Space><Button onClick={close}>取消</Button><Button type="primary" onClick={form.submit}>提交</Button></Space>}>
    <Form form={form} className="io-tm-form fw-form" labelCol={{ flex: '116px' }} wrapperCol={{ flex: 'auto' }} autoComplete="off"
      initialValues={row ?? { owner: '自有平台', db: 'IoTDB', port: 6667, primary: false, note: '' }}
      onValuesChange={changed} onFinish={save}>
      <h3 className="io-tm-section io-tm-wide">基本信息</h3>
      <Form.Item label="项目名称"><Input disabled aria-label="项目名称" value={project} /></Form.Item>
      <Form.Item label="转发名称" name="name" normalize={trim} rules={[...required,
        { validator: (_, v) => others.some(f => f.name.toLowerCase() === String(v).toLowerCase()) ? reject('该转发名称已存在') : Promise.resolve() }]}>
        <Input maxLength={48} placeholder="如 设备诊断平台" />
      </Form.Item>
      <Form.Item label="接收方归属" name="owner" rules={[{ required: true }]}>
        <Radio.Group options={['自有平台', '第三方平台']} />
      </Form.Item>
      <Form.Item label="平台历史数据源" name="primary" valuePropName="checked"
        tooltip="作为“时序数据查询”中历史曲线的数据来源。同一项目只能设置一个，且仅限自有平台。">
        <Switch aria-label="平台历史数据源" disabled={!!taken || owner !== '自有平台'} />
      </Form.Item>
      {(taken || owner !== '自有平台') && <div className="fw-note">
        {owner !== '自有平台' ? '第三方平台不能作为平台历史数据源' : `平台历史数据源已由「${taken!.name}」承担`}</div>}

      <h3 className="io-tm-section io-tm-wide">连接信息</h3>
      <Form.Item label="数据库类型" name="db" rules={[{ required: true }]}>
        <Select options={[{ value: 'IoTDB', label: 'IoTDB' }]} />
      </Form.Item>
      <Form.Item label="存储位置" name="storage" normalize={trim} dependencies={['host', 'port']}
        tooltip="IoTDB 的数据库（存储组）路径。同一连接地址下，不同转发任务的存储位置不能相同或相互包含。"
        rules={[...required, { pattern: storagePattern, message: '请输入 IoTDB 路径，如 root.tkt' },
          ({ getFieldValue }) => ({ validator: (_, v?: string) => {
            const clash = v && others.find(f => f.host.toLowerCase() === String(getFieldValue('host') ?? '').toLowerCase()
              && f.port === getFieldValue('port') && overlaps(f.storage, v));
            return clash ? reject(`与「${clash.name}」的存储位置 ${clash.storage} 冲突`) : Promise.resolve();
          } })]}>
        <Input maxLength={100} placeholder="如 root.tkt" />
      </Form.Item>
      <Form.Item label="主机地址" name="host" normalize={trim} rules={[...required,
        { validator: (_, v) => !v || validHost(v) ? Promise.resolve() : reject('请输入有效的 IP 地址或域名') }]}>
        <Input maxLength={128} placeholder="IP 地址或域名" />
      </Form.Item>
      <Form.Item label="端口" name="port" rules={[{ required: true, type: 'integer', min: 1, max: 65535, message: '请输入 1–65535 的整数' }]}>
        <InputNumber style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item label="用户名" name="user" normalize={trim} rules={required}><Input maxLength={48} placeholder="写入目标库的用户名" /></Form.Item>
      <Form.Item label="密码" name="password" rules={row ? [] : [{ required: true, message: '请填写此项' }]}>
        <Input.Password maxLength={64} autoComplete="new-password" placeholder={row ? '已保存，留空则不修改' : '请输入密码'} />
      </Form.Item>
      <div className="io-tm-wide fw-test">
        <Button icon={<PlugZap size={14} />} loading={test === 'busy'} onClick={check}>测试连接</Button>
        <span role="status" className={'fw-' + test}>
          {test === 'ok' && <><CircleCheck size={14} />连接测试通过</>}
          {test === 'fail' && <><CircleX size={14} />连接超时，请检查主机地址和端口</>}
          {test === 'busy' && '正在测试连接…'}
          {test === 'stale' && '连接信息已修改，请重新测试'}
          {test === 'idle' && '通过连接测试后才能启用转发'}
        </span>
      </div>
    <h3 className="io-tm-section io-tm-wide">转发范围</h3>
    <div className="io-tm-wide fw-scope-box">
    <div className={'fw-scope' + (!all && scopeError && !count.length ? ' is-error' : '')}>
      <Radio.Group value={all} onChange={e => { touch(true); setAll(e.target.value); setScopeError(false); }}>
        <Radio value>全部转发</Radio><Radio value={false}>指定测点</Radio>
      </Radio.Group>
      {all ? <span className="fw-muted">转发点表配置中的全部 {total} 个测点，之后新增的测点自动纳入。</span> : <>
        <div className="fw-scope-sum">
          <span><small>已选测点</small><b>{count.length}</b></span>
          <span><small>涉及模块</small><b>{modules}</b></span>
        </div>
        <Button onClick={() => setPicking(true)}>选择测点</Button>
      </>}
    </div>
    {!all && (tree.length ? <>
      {scopeError && !count.length && <div className="fw-fail">请至少选择一个测点</div>}
    </> : <Empty description="点表配置中暂无测点" />)}
    </div>
      <h3 className="io-tm-section io-tm-wide">其他</h3>
      <Form.Item className="io-tm-wide" label="失败处理"><span>{failure}</span></Form.Item>
      <Form.Item className="io-tm-wide" name="note" label="备注"><Input.TextArea rows={2} maxLength={200} placeholder="请输入备注" /></Form.Item>
    </Form>
  </Panel>
  {picking && <ScopeDrawer tree={tree} chosen={chosen} close={() => setPicking(false)}
    apply={s => { touch(true); setChosen(new Set(s)); setScopeError(false); setPicking(false); }} />}
  </>;
}

function ScopeView({ row, close }: { row: Forward; close: () => void }) {
  const { d, go } = useIo();
  const [term, setTerm] = useState('');
  const list = scopePoints(scopeTree(d), row.scope);
  const rows = list.filter(p => hit(`${p.id} ${p.name} ${p.sheet.name} ${p.sheet.module}`, term));
  return <Panel title={`转发范围 - ${row.name}`} close={close} width={860}>
    <div className="fw-bar">
      <b>{scopeText(d, row.scope)}</b>
      {!row.scope.all && row.scope.modules.length > 0 && <span className="fw-muted">整模块转发：{row.scope.modules.join('、')}</span>}
      <Input className="fw-end" style={{ width: 220 }} allowClear value={term} onChange={e => setTerm(e.target.value)} placeholder="点位编码 / 名称 / 点表 / 模块" />
    </div>
    <Table rowKey="id" dataSource={rows} pagination={paging} columns={[
      { title: '模块', render: (_, p) => p.sheet.module },
      { title: '点表', render: (_, p) => <Button type="link" className="io-tm-link" onClick={() => go('points', { id: p.sheet.id })}>{p.sheet.name}</Button> },
      { title: '点位编码', dataIndex: 'id' }, { title: '点位名称', dataIndex: 'name' }, { title: '类型', dataIndex: 'type', width: 70 },
    ]} />
  </Panel>;
}

function Details({ values }: { values: [string, React.ReactNode][] }) {
  return <dl className="io-tm-details">{values.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function Monitor({ row, close, inspect }: { row: Forward; close: () => void; inspect: () => void }) {
  const { d, go, retry } = useIo();
  const event = d.incidents.find(e => e.owner === row.id && !e.end);
  const batches = d.batches.filter(b => b.owner === row.id);
  return <Panel title={`转发运行监测 · ${row.name}`} close={close} width={800}>
    <div className="io-tm-line">
      <strong>{endpoint(row)}</strong><Status row={row} />
      <Button type="link" onClick={() => go('incidents', { id: row.id })}>异常日志</Button>
    </div>
    {row.enabled && event && <div className="io-tm-notice">{event.code}　{event.name} · {event.start}<br />
      {event.raw} 实时服务独立订阅，当前读数不受影响。</div>}
    <h3 className="io-tm-section">订阅与写入</h3>
    <Details values={[
      ['MQTT 订阅', row.enabled ? '已连接' : '已停用'], ['写入状态', !row.enabled ? '已停用' : row.failed ? '写入超时' : '正常'],
      ['最近接收时间', row.enabled ? '2026-12-25 11:29:59' : '—'],
      ['最近写入时间', !row.enabled ? '—' : row.failed ? '2026-12-25 11:11:58' : '2026-12-25 11:29:58'],
    ]} />
    <h3 className="io-tm-section">转发配置</h3>
    <Details values={[
      ['接收方归属', row.owner], ['数据库类型', row.db], ['存储位置', row.storage], ['用户名', row.user],
      ['平台历史数据源', row.primary ? '是' : '否'],
      ['转发范围', <Button type="link" className="io-tm-link" onClick={inspect}>{scopeText(d, row.scope)}</Button>],
      ['失败处理', failure], ['备注', row.note || '—'],
    ]} />
    <div className="io-tm-line">
      <h3 className="io-tm-section">补传记录</h3>
      <Button type="link" onClick={() => retry(row.id)}>积压 {pending(d, row.id)} 条 · 查看补传</Button>
    </div>
    <Table rowKey="id" pagination={false} scroll={{ x: 630 }} dataSource={batches} columns={[
      { title: '中断时段', width: 165, render: (_, b) => <>{b.start}<br />{b.end || '中断中'}</> },
      { title: '总量', render: (_, b) => b.success + b.waiting + b.failed },
      { title: '成功', dataIndex: 'success' }, { title: '待补', dataIndex: 'waiting' }, { title: '失败', dataIndex: 'failed' },
      { title: '中断原因', dataIndex: 'reason' },
      { title: '进度', render: (_, b) => `${Math.floor(100 * b.success / Math.max(1, b.success + b.waiting + b.failed))}%` },
    ]} />
  </Panel>;
}

export function Forwards() {
  const { d, set, target, retry, remove } = useIo();
  const { modal, message } = App.useApp();
  const [editor, edit] = useState<Forward | 'new'>();
  const [selected, monitor] = useState(target.action === 'monitor' ? target.id : undefined);
  const [viewing, view] = useState<string>();
  const current = d.forwards.find(f => f.id === selected);
  const scoped = d.forwards.find(f => f.id === viewing);
  function toggle(f: Forward) {
    if (!f.enabled && !f.tested) {
      modal.confirm({ title: '请先通过连接测试', content: `「${f.name}」的连接测试尚未通过，测试通过后才能启用。`,
        okText: '去测试', cancelText: '取消', onOk: () => edit(f) });
      return;
    }
    if (!f.enabled && !scopePoints(scopeTree(d), f.scope).length) { message.warning('转发范围内没有测点，请先选择测点'); return; }
    modal.confirm({
      title: `${f.enabled ? '停用' : '启用'}转发`, okText: '确定', cancelText: '取消',
      content: !f.enabled ? `确定启用「${f.name}」？启用后将按所选范围转发历史数据。`
        : `确定停用「${f.name}」？停用期间不再转发数据。${f.primary ? '该配置是平台历史数据源，时序数据查询将缺少停用期间的历史数据。' : ''}`,
      onOk: () => {
        set(s => ({ ...s, forwards: s.forwards.map(x => x.id === f.id ? { ...x, enabled: !f.enabled } : x) }));
        message.success(f.enabled ? '转发已停用' : '转发已启用');
      },
    });
  }
  return <>
    <Header title="转发配置" hint="用于配置北向历史数据转发，将所选测点的采集数据写入自有平台或第三方平台的时序数据库。" add={() => edit('new')} />
    <Table<Forward> rowKey="id" dataSource={d.forwards} pagination={paging} scroll={{ x: 1340 }} columns={[
      { title: '序号', width: 54, align: 'center', render: (_, f) => d.forwards.indexOf(f) + 1 },
      { title: '转发名称', width: 180, render: (_, f) => <span className="fw-title"><span title={f.name}>{f.name}</span>
        {f.primary && <Tooltip title="平台历史数据源，供时序数据查询使用"><Tag color="blue">历史数据源</Tag></Tooltip>}</span> },
      { title: '接收方归属', dataIndex: 'owner', width: 100 },
      { title: '数据库类型', dataIndex: 'db', width: 96 },
      { title: '连接地址', width: 140, render: (_, f) => endpoint(f) },
      { title: '存储位置', dataIndex: 'storage', ellipsis: true },
            { title: '用户名', dataIndex: 'user', width: 110, ellipsis: true },
      { title: '转发范围', width: 180, render: (_, f) => <Button type="link" className="fw-link" onClick={() => view(f.id)}>{scopeText(d, f.scope)}</Button> },
      { title: '转发状态', width: 104, render: (_, f) => <Status row={f} /> },
      { title: '备注', ellipsis: true, render: (_, f) => f.note || '—' },
      { title: '操作', width: 150, align: 'center', fixed: 'right', render: (_, f) => <Space size={1}>
        <Icon label="运行监测" onClick={() => monitor(f.id)}><Activity size={16} /></Icon>
        <Icon label={`补传记录（积压 ${pending(d, f.id)} 条）`} onClick={() => retry(f.id)}><RefreshCw size={16} /></Icon>
        <Icon label={f.enabled ? '停用' : '启用'} onClick={() => toggle(f)}>{f.enabled ? <CirclePause size={16} /> : <CirclePlay size={16} />}</Icon>
        <Icon label="编辑转发配置" onClick={() => edit(f)}><Pencil size={16} /></Icon>
        <Icon label="删除转发配置" onClick={() => remove(f.id)}><Trash2 size={16} /></Icon>
      </Space> },
    ]} />
    {editor && <Editor row={editor === 'new' ? undefined : editor} close={() => edit(undefined)} />}
    {current && <Monitor row={current} close={() => monitor(undefined)} inspect={() => view(current.id)} />}
    {scoped && <ScopeView row={scoped} close={() => view(undefined)} />}
  </>;
}
