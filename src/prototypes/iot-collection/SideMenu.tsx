import React, { useEffect, useState } from 'react';
import { Popover } from 'antd';
import {
  Boxes, ChevronDown, ChevronLeft, ClipboardList, Database, FileWarning, FlaskConical, LayoutDashboard,
  LayoutGrid, ListTree, Network, RadioTower, Send, Server, TestTubes, type LucideIcon,
} from 'lucide-react';
import type { Page } from './model';
import './side-menu.css';

export const inboundPage = 'inbound-sampling-task';
export type MenuPage = Page | typeof inboundPage;

type Leaf = { id: MenuPage; title: string; icon: LucideIcon };
type Group = { key: string; title: string; icon: LucideIcon; children: (Leaf | Group)[] };

export const iotPages: (Leaf & { id: Page })[] = [
  { id: 'topology', title: '通信拓扑监测', icon: Network },
  { id: 'points', title: '点表配置', icon: ListTree },
  { id: 'templates', title: '通信协议管理', icon: LayoutGrid },
  { id: 'terminals', title: '终端管理', icon: Server },
  { id: 'apps', title: 'APP应用管理', icon: Boxes },
  { id: 'forward', title: '转发配置', icon: Send },
  { id: 'series', title: '时序数据查询', icon: Database },
  { id: 'incidents', title: '异常日志查询', icon: FileWarning },
];

const menu: Group[] = [
  { key: 'iot', title: '物联采集', icon: RadioTower, children: iotPages },
  {
    key: 'lab', title: '标准化数字实验室', icon: FlaskConical,
    children: [{
      key: 'preparation', title: '制样管理', icon: TestTubes,
      children: [{ id: inboundPage, title: '入厂采制对接制样任务', icon: ClipboardList }],
    }],
  },
];

const isGroup = (node: Leaf | Group): node is Group => 'children' in node;
const contains = (group: Group, id: MenuPage): boolean =>
  group.children.some(child => (isGroup(child) ? contains(child, id) : child.id === id));
const pathOf = (id: MenuPage, groups: Group[] = menu): string[] =>
  groups.filter(g => contains(g, id)).flatMap(g => [g.key, ...pathOf(id, g.children.filter(isGroup))]);

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width:1050px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width:1050px)');
    const sync = () => setNarrow(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return narrow;
}

export default function SideMenu({ current, select }: { current: MenuPage; select: (id: MenuPage) => void }) {
  const [mini, setMini] = useState(false);
  const [open, setOpen] = useState<string[]>(() => pathOf(current));
  const [flyout, setFlyout] = useState<string>();
  const narrow = useNarrow();
  const collapsed = mini || narrow;

  useEffect(() => {
    setOpen(prev => Array.from(new Set([...prev, ...pathOf(current)])));
  }, [current]);

  const toggle = (key: string) => setOpen(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));
  const choose = (id: MenuPage) => { setFlyout(undefined); select(id); };

  function renderNode(node: Leaf | Group, level: number, inFlyout = false): React.ReactNode {
    const Icon = node.icon;
    if (!isGroup(node)) {
      return <button key={node.id} className={`sm-item sm-l${level}`} aria-current={node.id === current ? 'page' : undefined}
        onClick={() => choose(node.id)}>
        <Icon size={15} /><span>{node.title}</span>
      </button>;
    }
    const expanded = inFlyout || open.includes(node.key);
    const active = contains(node, current);
    return <div key={node.key} className={`sm-group sm-g${level}`}>
      <button className={`sm-item sm-l${level}${active ? ' sm-active' : ''}`} aria-expanded={expanded}
        onClick={() => toggle(node.key)}>
        <Icon size={level === 1 ? 17 : 15} /><span>{node.title}</span>
        {!inFlyout && <ChevronDown className="sm-arrow" size={14} />}
      </button>
      {expanded && <div className="sm-children">{node.children.map(child => renderNode(child, level + 1, inFlyout))}</div>}
    </div>;
  }

  return <nav className={'sm-nav' + (collapsed ? ' sm-mini' : '')} aria-label="功能菜单">
    <button className="sm-brand" aria-label={collapsed ? '展开菜单' : '收起菜单'} disabled={narrow}
      onClick={() => setMini(v => !v)}>
      <LayoutDashboard size={19} />
      {!collapsed && <><b>燃料集控平台</b><ChevronLeft size={15} /></>}
    </button>
    <div className="sm-list">
      {menu.map(group => {
        if (!collapsed) return renderNode(group, 1);
        const Icon = group.icon;
        return <Popover key={group.key} placement="rightTop" arrow={false} trigger={['hover', 'click']}
          rootClassName="sm-flyout" open={flyout === group.key}
          onOpenChange={next => setFlyout(prev => (next ? group.key : prev === group.key ? undefined : prev))}
          content={<div className="sm-pop">
            <div className="sm-pop-title">{group.title}</div>
            {group.children.map(child => renderNode(child, 2, true))}
          </div>}>
          <button className={'sm-item sm-l1' + (contains(group, current) ? ' sm-active' : '')} aria-label={group.title}>
            <Icon size={17} />
          </button>
        </Popover>;
      })}
    </div>
  </nav>;
}
