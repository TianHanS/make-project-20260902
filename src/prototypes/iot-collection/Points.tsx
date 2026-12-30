import React, { useState } from 'react';
import { AutoComplete, Button, Dropdown, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Tooltip, message } from 'antd';
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, Folder, Monitor, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Header, Icon, Panel, paging, project, useIo, type Mapping, type Point, type Sheet, type SheetStatus } from './model';
import { download, downloadFormats, entryRow, orders, sourceFormats, targetFormats, types, type Entry } from './pointsShared';
import UploadPanel from './UploadPanel';
import './points.css';

const sheetStatusColor: Record<SheetStatus, string> = { 未下发: 'default', 待更新: 'warning', 已同步: 'success' };
const sheetStatusTip: Record<SheetStatus, string> = {
  未下发: '点表尚未下发到采集程序',
  待更新: '点表已修改，需重新下发到采集程序',
  已同步: '采集程序当前生效的点表与平台一致',
};

const unique = (values: string[]) => Array.from(new Set(values));
const options = (values: string[]) => unique(values).map(value => ({ value, label: value }));
const matches = (value: string, query: string) => value.toLowerCase().includes(query.trim().toLowerCase());
type Leaf = { id: string; module: string; name: string; device: string };

export function IoTree({ leaves, selected, select, menu, add, fold }: {
  leaves: Leaf[]; selected?: string; select: (id: string) => void;
  menu?: React.ReactNode; add?: (module?: string) => void; fold?: () => void;
}) {
  const { d } = useIo();
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<string[]>([]);
  const title = add ? '点表' : '设备';
  const modules = unique(d.points.map(p => p.module));
  function branch(name: string, level: number) {
    const folded = !query && closed.includes(name);
    return <div className="iop-node" style={{ paddingLeft: 4 + level * (fold ? 14 : 18) }}>
      <button aria-expanded={!folded} onClick={() => setClosed(folded ? closed.filter(x => x !== name) : [...closed, name])}>
        {folded ? <ChevronRight size={14}/> : <ChevronDown size={14}/>}
        <Folder size={16} color="#ed9b33" fill="#ffbc52"/><span>{name}</span>
      </button>
      {add && level === 1 && <Icon label="新增点表" onClick={() => add(name)}><Plus size={15}/></Icon>}
    </div>;
  }
  const shown = modules.filter(m => matches(`${project} ${m}`, query) ||
    leaves.some(x => x.module === m && matches(`${x.name} ${x.device}`, query)));
  return <aside className="iop-tree">
    <div className="iop-search">
      <Input allowClear prefix={<Search size={14} color="#92a0b3"/>} placeholder={`搜索${title}名称`} value={query} onChange={e => setQuery(e.target.value)}/>
      {add && <Icon label="新增点表" onClick={() => add()}><Plus size={18}/></Icon>}
      {fold && <Icon label="收起点表树" onClick={fold}><PanelLeftClose size={16}/></Icon>}
    </div>
    {branch(project, 0)}
    {(query || !closed.includes(project)) && shown.map(m => <React.Fragment key={m}>
      {branch(m, 1)}
      {(query || !closed.includes(m)) && leaves.filter(x => x.module === m && matches(`${project} ${m} ${x.name} ${x.device}`, query)).map(x =>
        <div key={x.id} className={`iop-node iop-leaf${selected === x.id ? ' is-active' : ''}`}>
          <button onClick={() => select(x.id)} title={x.name} aria-current={selected === x.id}>
            {add ? <FileSpreadsheet size={15}/> : <Monitor size={15}/>}<span>{x.name}</span>
          </button>
          {selected === x.id && menu}
        </div>)}
    </React.Fragment>)}
    {!shown.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`未找到${title}`}/>}
  </aside>;
}

function mapping(p: Point, index: number): Mapping {
  const analog = p.type === '遥测';
  return { point: p.id, address: String(40001 + index), source: analog ? 'FLOAT32' : 'INT16', target: analog ? 'FLOAT64' : 'BOOL', factor: 1, order: 'ABCD' };
}

type Mode = 'new' | 'edit' | 'pick' | 'upload';
export default function Points() {
  const { d, set, target } = useIo();
  const [notice, toast] = message.useMessage();
  const [modal, dialog] = Modal.useModal();
  const [id, setId] = useState(target.id);
  const sheet = d.sheets.find(x => x.id === id) ?? d.sheets[0];
  const [tab, setTab] = useState<Point['type']>(() => d.points.find(p => p.id === target.point)?.type ||
    types.find(t => sheet?.rows.some(r => d.points.some(p => p.id === r.point && p.type === t))) || '遥信');
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Mapping>();
  const [mode, setMode] = useState<Mode>();
  const [folded, setFolded] = useState(false);
  const [module, setModule] = useState('');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [pickCode, setPickCode] = useState('');
  const [pickQuery, setPickQuery] = useState(['', '']);
  const [pickDevice, setPickDevice] = useState<string>();
  const byId = new Map(d.points.map(p => [p.id, p]));
  const entries = (sheet?.rows || []).flatMap(r => {
    const signal = byId.get(r.point);
    return signal ? [{ ...r, signal }] : [];
  });
  const filtered = entries.filter(r => r.signal.type === tab && matches(`${r.point} ${r.signal.name} ${r.address}`, query));
  const usedPoints = new Set(d.sheets.flatMap(s => s.rows.map(r => r.point)));
  const candidates = d.points.filter(p => p.module === sheet?.module && !usedPoints.has(p.id));
  function reset() {
    setKeyword(''); setQuery(''); setDraft(undefined);
  }
  function choose(key: string) {
    const rows = d.sheets.find(s => s.id === key)?.rows;
    setId(key); reset();
    setTab(types.find(t => rows?.some(r => byId.get(r.point)?.type === t)) || '遥信');
  }
  function open(action: Mode, group?: string) {
    const editing = action === 'edit';
    setModule(group || sheet?.module || d.points[0]?.module);
    setName(editing ? sheet.name : '');
    setSelected([]); setSearch(''); setPickCode(''); setPickQuery(['', '']);
    setPickDevice(undefined); setMode(action);
  }
  function updateRows(rows: Mapping[], added: Point[] = []) {
    set(prev => ({ ...prev, points: [...prev.points, ...added],
      sheets: prev.sheets.map(s => s.id === sheet.id ? { ...s, rows, status: s.status === '已同步' ? '待更新' : s.status } : s) }));
    setDraft(undefined);
  }
  async function submit() {
    if (mode === 'new' || mode === 'edit') {
      if (!module || !name.trim()) return notice.warning('请选择模块并填写点表名称');
      const key = mode === 'new' ? `sheet-${Date.now()}` : sheet.id;
      if (d.sheets.some(s => s.id !== key && s.name === name.trim())) return notice.warning('点表名称已存在，全平台不可重复');
      const nextStatus: SheetStatus = mode === 'new' ? '未下发' : sheet.status === '已同步' ? '待更新' : sheet.status;
      const item: Sheet = { id: key, name: name.trim(), module, device: mode === 'new' ? '' : sheet.device, status: nextStatus, rows: mode === 'new' ? [] : sheet.rows };
      set(prev => ({ ...prev, sheets: mode === 'new' ? [...prev.sheets, item] : prev.sheets.map(s => s.id === key ? item : s) }));
      choose(key);
    } else if (mode === 'pick') {
      if (!selected.length) return notice.warning('请先选择点位');
      const rows = selected.map((key, i) => mapping(byId.get(key)!, sheet.rows.length + i));
      updateRows([...sheet.rows, ...rows]);
      setTab(byId.get(rows[0].point)!.type); reset();
    }
    setMode(undefined); notice.success('保存成功');
  }
  function menuClick(key: string) {
    if (key === 'delete') {
      modal.confirm({ title: `删除点表“${sheet.name}”？`, content: '删除后本表点位映射将被清除，信号库和其他点表不受影响；删除后可重新建表。',
        okText: '删除', cancelText: '取消', okButtonProps: { danger: true }, onOk: () => {
          set(prev => ({ ...prev, sheets: prev.sheets.filter(x => x.id !== sheet.id) }));
          choose(d.sheets.find(x => x.id !== sheet.id)?.id || '');
        } });
    } else open(key as Mode);
  }
  function saveMapping() {
    if (!draft?.address.trim() || draft.factor == null || !Number.isFinite(draft.factor)) return notice.warning('地址和系数不能为空');
    updateRows(sheet.rows.map(r => r.point === draft.point ? { ...draft, address: draft.address.trim() } : r));
    notice.success('映射已保存');
  }
  const mapFields: [keyof Omit<Mapping, 'point'>, string, string][] = [
    ['address', '地址', '8%'], ['source', '原类型', '9.5%'], ['target', '目标类型', '9.5%'], ['factor', '系数', '6%'], ['order', '字节序', '8%'],
  ];
  function editor(field: keyof Omit<Mapping, 'point'>, title: string) {
    if (!draft) return null;
    if (field === 'address') return <Input aria-label={title} value={draft.address} onChange={e => setDraft({ ...draft, address: e.target.value })}/>;
    if (field === 'factor') return <InputNumber aria-label={title} controls={false} style={{ width: '100%' }} value={draft.factor}
      onChange={n => setDraft({ ...draft, factor: n ?? NaN })}/>;
    return <Select aria-label={title} style={{ width: '100%' }} popupMatchSelectWidth={false} value={draft[field]} options={options([draft[field], ...(field === 'order' ? orders : field === 'source' ? sourceFormats : targetFormats)])}
      onChange={v => setDraft({ ...draft, [field]: v })}/>;
  }
  const close = () => setMode(undefined);
  return <div className={'iop-layout iop-points' + (folded ? ' is-folded' : '')}>
    {toast}{dialog}
    {folded
      ? <aside className="iop-tree iop-rail"><Icon label="展开点表树" onClick={() => setFolded(false)}><PanelLeftOpen size={16}/></Icon></aside>
      : <IoTree leaves={d.sheets} selected={sheet?.id} select={choose} add={group => open('new', group)} fold={() => setFolded(true)}/>}
    <section className="iop-body">
      <Header title="点表配置">
        <Input allowClear style={{ width: 236 }} placeholder="点位编码 / 名称 / 地址" value={keyword}
          onChange={e => { setKeyword(e.target.value); if (!e.target.value) setQuery(''); }} onPressEnter={() => setQuery(keyword)}/>
        <Button type="primary" icon={<Search size={14}/>} onClick={() => setQuery(keyword)}>查询</Button>
      </Header>
      {!sheet ? <Empty description="暂无点表"><Button type="primary" onClick={() => open('new')}>新增点表</Button></Empty> : <>
        <div className="iop-sub"><strong>{sheet.name}</strong>
          <Tooltip title={sheetStatusTip[sheet.status]}><Tag color={sheetStatusColor[sheet.status]} style={{ marginInlineEnd: 0 }}>{sheet.status}</Tag></Tooltip>
          <span>所属模块：{sheet.module}</span>
          <Space className="iop-end" wrap>
            <Tooltip title="从所属模块的信号点中，选择需采集的点位"><Button type="primary" icon={<Plus size={14}/>} onClick={() => open('pick')}>点位选择</Button></Tooltip>
            <Dropdown trigger={['click']} menu={{ items: downloadFormats.map(f => ({ key: f.value, label: f.label, onClick: () => download(sheet.name, entries.map(entryRow), f.value) })) }}>
              <Tooltip title="导出当前点表下的所有点位"><Button icon={<Download size={14}/>}>导出点表<ChevronDown size={13}/></Button></Tooltip>
            </Dropdown>
            <Tooltip title="下载当前点表已选测点，编辑地址、数据类型等映射字段后重新上传（禁止自行添加测点）"><Button icon={<Upload size={14}/>} onClick={() => open('upload')}>上传建点</Button></Tooltip>
            <Tooltip title="编辑点表名称等基本信息"><Button icon={<Pencil size={14}/>} onClick={() => menuClick('edit')}>编辑点表</Button></Tooltip>
            <Tooltip title="删除后可重新建表"><Button danger icon={<Trash2 size={14}/>} onClick={() => menuClick('delete')}>删除点表</Button></Tooltip>
          </Space>
        </div>
        <Tabs activeKey={tab} onChange={key => { setTab(key as Point['type']); setDraft(undefined); }}
          items={types.map(t => ({ key: t, label: `${t}（${entries.filter(r => r.signal.type === t).length}）` }))}/>
        <Table<Entry> className="iop-table" bordered size="small" rowKey="point" dataSource={filtered} tableLayout="fixed" pagination={paging}
          locale={{ emptyText: query ? '没有符合查询条件的点位' : '暂无该类型点位，请选择点位或上传建点' }}
          rowClassName={r => draft?.point === r.point ? 'iop-focus' : ''}
          expandable={{
            showExpandColumn: false,
            expandedRowKeys: draft ? [draft.point] : [],
            expandedRowRender: r => <div className="iop-editor">
              <div className="iop-editor-title">编辑映射 · {r.signal.name}</div>
              <div className="iop-editor-fields">
                {mapFields.map(([field, title]) => <label key={field}><span>{title}</span>{editor(field, title)}</label>)}
                <Space size={6}>
                  <Button onClick={() => setDraft(undefined)}>取消</Button>
                  <Button type="primary" onClick={saveMapping}>保存</Button>
                </Space>
              </div>
            </div>,
          }}
          columns={[
            { title: '序号', width: 46, align: 'center', className: 'iop-no', render: (_, r) => filtered.indexOf(r) + 1 },
            { title: '点位编码', dataIndex: 'point', width: '12.5%' },
            { title: '点位名称', dataIndex: ['signal', 'name'] },
            { title: '所属设备', dataIndex: ['signal', 'device'], width: '14.5%' },
            ...mapFields.map(([field, title, width]) => ({ title, width, dataIndex: field, className: 'iop-map' })),
            { title: '操作', align: 'center', width: 62, className: 'iop-ops', render: (_, r) => <>
              <Icon label="编辑映射" onClick={() => setDraft(sheet.rows.find(m => m.point === r.point))}><Pencil size={15}/></Icon>
              <Popconfirm title="从本表移除该点位？" okText="移除" cancelText="取消" onConfirm={() => updateRows(sheet.rows.filter(m => m.point !== r.point))}>
                <Button type="link" className="io-icon" title="移除" aria-label="移除" icon={<Trash2 size={15}/>}/>
              </Popconfirm>
            </> },
          ]}/>
      </>}
    </section>
    {mode && mode !== 'upload' && <Panel title={{ new: '新增点表', edit: '编辑点表', pick: '点位选择' }[mode]} close={close}
      width={mode === 'pick' ? 1100 : 520} footer={<Space><Button onClick={close}>取消</Button><Button type="primary" onClick={submit}>保存</Button></Space>}>
      {mode === 'pick' ? <div className="iop-pick">
        <aside>
          <div className="iop-node"><span><Folder size={16} color="#ed9b33" fill="#ffbc52"/>{project}</span></div>
          <div className={`iop-node${pickDevice ? '' : ' is-active'}`} style={{ paddingLeft: 18 }}>
            <button onClick={() => setPickDevice(undefined)}><Folder size={16} color="#ed9b33" fill="#ffbc52"/><span>{sheet.module}</span></button>
          </div>
          {unique(d.points.filter(p => p.module === sheet.module).map(p => p.device)).map(dev =>
            <div key={dev} className={`iop-node${pickDevice === dev ? ' is-active' : ''}`} style={{ paddingLeft: 40 }}>
              <button title={dev} onClick={() => setPickDevice(dev)}><FileSpreadsheet size={15}/><span>{dev}</span></button>
            </div>)}
        </aside>
        <section>
          <div className="iop-sub"><strong>点位列表</strong><span>已选 {selected.length} 项</span>
            <Space className="iop-end">
              <Input style={{ width: 150 }} allowClear placeholder="请输入点位编码" value={pickCode} onChange={e => setPickCode(e.target.value)}/>
              <Input style={{ width: 150 }} allowClear placeholder="请输入点名称" value={search} onChange={e => setSearch(e.target.value)}/>
              <Button onClick={() => setPickQuery([pickCode, search])}>查询</Button>
            </Space>
          </div>
          <Table<Point> rowKey="id" bordered pagination={paging} scroll={{ x: 720 }}
            dataSource={candidates.filter(p => (!pickDevice || p.device === pickDevice) && matches(p.id, pickQuery[0]) && matches(p.name, pickQuery[1]))}
            rowSelection={{ preserveSelectedRowKeys: true, selectedRowKeys: selected, onChange: keys => setSelected(keys.map(String)) }}
            locale={{ emptyText: '暂无可选点位' }}
            columns={[{ title: '序号', width: 56, align: 'center', render: (_, __, i) => i + 1 },
              { title: '点位编码', dataIndex: 'id', width: 190 }, { title: '类型', dataIndex: 'type', width: 72 },
              { title: '点位名称', dataIndex: 'name' }, { title: '所属设备', dataIndex: 'device', width: 140, ellipsis: true },
              { title: '点描述', render: (_, p) => `${p.device}${p.name}` }]}/>
        </section>
      </div> : <Form layout="vertical">
        <Form.Item label="项目"><Input disabled value={project}/></Form.Item>
        <Form.Item label="模块" required><Select value={module} disabled={mode === 'edit'} placeholder="请选择模块" options={options(d.points.map(p => p.module))}
          onChange={m => setModule(m)}/></Form.Item>
        <Form.Item label="点表名称" required extra="支持模糊匹配或手动录入，全平台唯一不可重复">
          <AutoComplete value={name} onChange={v => setName(v)} placeholder="请输入点表名称" maxLength={60}
            options={unique(d.points.filter(p => p.module === module).map(p => `${p.device}点表`)).filter(s => matches(s, name)).map(value => ({ value }))}/>
        </Form.Item>
      </Form>}
    </Panel>}
    {mode === 'upload' && sheet && <UploadPanel sheet={sheet} entries={entries} library={d.points} close={close}
      pick={() => open('pick')}
      save={rows => { updateRows(rows); reset(); setMode(undefined); notice.success('点表映射已更新'); }}/>}
  </div>;
}
