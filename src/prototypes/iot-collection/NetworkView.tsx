import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Button, Empty, Input, Pagination, Segmented, Switch, Tooltip} from 'antd';
import {Boxes, ChevronDown, ChevronRight, Factory, Folder, HardDrive, Maximize, Minimize, Minus, PanelLeft, Plus, Scan, Search, Server} from 'lucide-react';
import {pending, project, useIo} from './model';
import {channels,deviceNames,groupBy,matches,type Channel,type Scope} from './links';
import {NetworkGraph,downstreamOf,graphWidth,type Detail} from './NetworkGraph';
import './network.css';

type Selector={scope:Scope;pick:(s:Scope)=>void;only:boolean};
function ResourceTree({rows,scope,pick,only}:{rows:Channel[]}&Selector){
 const [domain,setDomain]=useState('业务模块');
 const [search,query]=useState('');
 const [open,setOpen]=useState<string[]>([]);
 const byHost=domain==='采集终端';
 const groups=groupBy(rows,c=>byHost?c.host.id:c.module);
 const contains=(text:string)=>text.toLowerCase().includes(search.trim().toLowerCase());
 const same=(node:Scope)=>JSON.stringify(node)===JSON.stringify(scope);
 return <aside className="net-tree">
  <Segmented block value={domain} onChange={v=>{setDomain(String(v));query('')}} options={['业务模块','采集终端']}/>
  <Input prefix={<Search size={14}/>} placeholder={byHost?'搜索终端或 APP':'搜索模块或设备'} allowClear value={search} onChange={e=>query(e.target.value)}/>
  <div className="net-list">
   <button className="net-root" aria-current={scope.kind==='project'} onClick={()=>pick({kind:'project'})}><Factory size={15}/>{project}</button>
   {groups.map(({id,items})=>{
    const label=byHost?items[0].host.name:id;
    const key=domain+id;
    const groupScope:Scope={kind:byHost?'host':'module',value:id};
    const leaves=byHost?items.map(c=>({id:c.app.id,label:c.app.name,rows:[c]})):
     deviceNames(items).map(n=>({id:n,label:n,rows:items.filter(c=>c.devices.includes(n))}));
    const hit=contains(label)||contains(id);
    const visible=leaves.filter(l=>hit||contains(l.label)||contains(l.id));
    if(!visible.length)return null;
    const expanded=!!search||open.includes(key);
    const alert=items.some(c=>c.fault||c.backlog||byHost&&c.attention);
    return <div key={key}>
     <div className="net-parent" data-active={same(groupScope)}>
      <button aria-label={(expanded?'收起':'展开')+label} aria-expanded={expanded} onClick={()=>setOpen(expanded?open.filter(k=>k!==key):[...open,key])}>
       {expanded?<ChevronDown size={13}/>:<ChevronRight size={13}/>}
      </button>
      <button onClick={()=>{pick(groupScope);if(!open.includes(key))setOpen([...open,key])}} title={label}>
       {byHost?<Server size={14}/>:<Folder size={14} fill="#ffce72" color="#e8a236"/>}
       <span>{label}</span>{alert&&<i className="net-alert"/>}<small>{leaves.length}</small>
      </button>
     </div>
     {expanded&&visible.map(leaf=>{
      const s:Scope=byHost?{kind:'app',value:leaf.id}:{kind:'device',value:leaf.id,module:id};
      return <button key={leaf.id} className="net-leaf" title={leaf.label} aria-current={same(s)} onClick={()=>pick(s)}>
       {byHost?<Boxes size={14}/>:<HardDrive size={14}/>}<span>{leaf.label}</span>
       {leaf.rows.some(c=>c.fault||c.backlog)&&<i className="net-alert"/>}
      </button>
     })}
    </div>
   })}
   <div className="net-tree-empty">{only?'暂无匹配的采集异常':'未找到匹配的资源'}</div>
  </div>
 </aside>;
}

// Keep normal projects on a single canvas. Never split a module/terminal
// pair across aggregate pages, even if it accounts for hundreds of APPs.
function partition(rows:Channel[],overview:boolean){
 const pages:Channel[][]=[];
 if(!overview){
  for(let i=0;i<rows.length;i+=5)pages.push(rows.slice(i,i+5));
 }else{
  let current:Channel[]=[];
  const groups=groupBy(rows,c=>JSON.stringify([c.host.id,c.module]));
  for(const {items} of groups){
   const next=current.concat(items);
   if(new Set(next.map(x=>x.module)).size>6||new Set(next.map(x=>x.host.id)).size>4){
    pages.push(current);current=[];
   }
   current.push(...items);
  }
  if(current.length)pages.push(current);
 }
 return pages.length?pages:[[]];
}

export default function NetworkView({inspect}:{inspect:(n:Detail)=>void}){
 const {d}=useIo();
 const all=useMemo(()=>channels(d),[d]);
 const [scope,setScope]=useState<Scope>({kind:'project'});
 const [only,filter]=useState(false);
 const [page,paginate]=useState(1);
 const [full,maximize]=useState(false);
 const [tree,toggle]=useState(()=>window.innerWidth>1150);
 const [zoom,scale]=useState(1);
 const [viewport,measure]=useState({width:980,height:500});
 const board=useRef<HTMLDivElement>(null);
 const drag=useRef<{x:number;y:number}>();
 const overview=scope.kind==='project';
 const relevant=only?all.filter(c=>c.attention):all;
 const rows=relevant.filter(c=>matches(c,scope)).sort((a,b)=>Number(b.fault)-Number(a.fault)||b.backlog-a.backlog);
 const pages=partition(rows,overview);
 const visiblePage=Math.min(page,pages.length);
 const visible=pages[visiblePage-1];
 const groups=groupBy(visible,c=>c.host.id);
 const downstream=downstreamOf(d,visible,overview,only,scope);
 const empty=!visible.length&&(!overview||!only||!downstream.length);
 const contentHeight=overview?Math.max(groupBy(visible,c=>c.module).length*76,groups.length*133):visible.length*72+groups.length*48;
 const height=Math.max(350,contentHeight+16,(downstream.length+1)*175);
 const fit=Math.min(1.23,Math.max(.73,Math.min(viewport.width/graphWidth,viewport.height/height)));
 const ratio=fit*zoom;
 const label=scope.kind==='app'?all.find(c=>c.app.id===scope.value)?.app.name:
  scope.kind==='host'?d.terminals.find(t=>t.id===scope.value)?.name:scope.kind==='project'?'项目总览':scope.value;

 useLayoutEffect(()=>{
  const element=board.current!;
  const observer=new ResizeObserver(()=>{
   if(element.clientWidth)measure({width:element.clientWidth,height:element.clientHeight});
  });
  observer.observe(element);return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!full)return;
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('.io-panel'))maximize(false)};
  window.addEventListener('keydown',escape);return ()=>window.removeEventListener('keydown',escape);
 },[full]);
 function resetView(){
  scale(1);
  board.current?.scrollTo(0,0);
 }
 function pick(next:Scope){
  setScope(next);paginate(1);resetView();
  if(window.innerWidth<=800)toggle(false);
 }
 function tool(title:string,icon:React.ReactNode,action:()=>void,disabled=false){
  return <Tooltip title={title}><Button type="text" aria-label={title} icon={icon} onClick={action} disabled={disabled}/></Tooltip>
 }
 const names=['现场设备',overview?'采集终端 / APP':'采集应用','消息服务','订阅服务','数据存储'];
 return <section className={`net-view${full?' net-full':''}`}>
  {tree&&<ResourceTree rows={relevant} scope={scope} pick={pick} only={only}/>}
  <div className="net-work">
   <div className="net-tools">
    {tool(tree?'收起资源树':'展开资源树',<PanelLeft size={16}/>,()=>toggle(!tree))}
    <button className="net-home" onClick={()=>pick({kind:'project'})}>项目总览</button>
    {!overview&&<><ChevronRight size={13}/><b title={label}>{label}</b></>}
    <span className="net-count">{new Set(rows.flatMap(c=>c.devices.map(n=>JSON.stringify([c.module,n])))).size} 台设备 · {rows.length} 个 APP</span>
    <div className="net-actions">
     <Switch checked={only} size="small" aria-label="仅看异常" onChange={v=>{filter(v);pick({kind:'project'})}}/>仅看异常
     <span className="net-sep"/>
     {tool('缩小',<Minus size={15}/>,()=>scale(Math.max(.5,zoom-.15)),zoom<=.5)}
     <span className="net-scale">{Math.round(ratio*100)}%</span>
     {tool('放大',<Plus size={15}/>,()=>scale(Math.min(2.5,zoom+.15)),zoom>=2.5)}
     {tool('适应画布',<Scan size={16}/>,resetView)}
     {tool(full?'退出全屏':'全屏',full?<Minimize size={16}/>:<Maximize size={16}/>,()=>{maximize(!full);resetView()})}
    </div>
   </div>
   <div ref={board} className="net-board" onPointerDown={e=>{
    if(e.button!==0||e.pointerType==='touch'||(e.target as Element).closest('button,.net-line'))return;
    const el=e.currentTarget;drag.current={x:e.clientX+el.scrollLeft,y:e.clientY+el.scrollTop};el.setPointerCapture(e.pointerId);
   }} onPointerMove={e=>{
    if(drag.current)e.currentTarget.scrollTo(drag.current.x-e.clientX,drag.current.y-e.clientY);
   }} onLostPointerCapture={()=>{drag.current=undefined}}>
    {empty?<Empty description={only?'暂无异常链路':'暂无关联通道'}><Button onClick={()=>{filter(false);pick({kind:'project'})}}>返回项目总览</Button></Empty>:
     <div className="net-stage" style={{width:Math.ceil(graphWidth*ratio),minHeight:'100%'}}>
      <div className="net-heading">{names.map(n=><span key={n}>{n}</span>)}</div>
      <div className="net-space" style={{height:height*ratio}}>
       <div style={{transform:`scale(${ratio})`,transformOrigin:'top left',width:graphWidth}}>
        <NetworkGraph key={`${label}-${visiblePage}-${only}`} rows={visible} scope={scope} height={height} only={only} pick={pick} inspect={inspect}/>
       </div>
      </div>
     </div>}
   </div>
   <div className="net-foot">
    <span className="io-key"><i/>正常<i className="bad"/>异常<i className="off"/>失联<i className="mute"/>停用 / 未知</span>
    <span className="io-key"><em/>采集与控制<em/>数据上报<em className="dash"/>管理关系</span>
    {pages.length>1&&<Pagination simple={{readOnly:true}} size="small" total={pages.length} pageSize={1} current={visiblePage} onChange={n=>{paginate(n);resetView()}}/>}
   </div>
  </div>
 </section>;
}
