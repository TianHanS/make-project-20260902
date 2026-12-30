import React, {useId, useState} from 'react';
import {Activity, Boxes, ChevronRight, Database, HardDrive, Layers, RadioTower, Server, Workflow} from 'lucide-react';
import {appStatus, deviceNames, deviceStatus, groupBy, hostStatus, type Channel, type Scope} from './links';
import {covers, endpoint, scopeText} from './forwardScope';
import type {Data} from './model';

export function downstreamOf(d:Data,rows:Channel[],overview:boolean,only:boolean,scope?:Scope){
 const device=scope?.kind==='device'?scope.value:undefined;
 return d.forwards.filter(f=>(!only||f.enabled&&f.failed||pending(d,f.id))&&(overview||rows.some(c=>covers(d,f,c.app.sheet,device))));
}
import {pending, useIo} from './model';

export type Detail = {
 title:string;info:string;state:string;id?:string;owner?:'apps'|'terminals'|'forward';
 channel?:Channel;time?:string;
};
export const graphWidth=980;
const startX=12, leftW=179, appX=264, appW=203, hubX=533, hubW=102;
type Props={
 rows:Channel[]; scope:Scope; height:number; only:boolean;
 pick:(s:Scope)=>void; inspect:(n:Detail)=>void;
};
const box=(x:number,y:number,w:number,h:number)=>({left:x,top:y-h/2,width:w,height:h});
const distribute=(n:number,i:number,h:number,gap:number)=>h/2+(i-(n-1)/2)*Math.min(gap,h/n);
const colorFor=(state:string)=>/异常|中断|失败/.test(state)?'bad':/失联/.test(state)?'off':/停用|未知/.test(state)?'mute':'ok';
const status=(text:string)=><small className={'net-state '+colorFor(text)}>{text}</small>;

export function NetworkGraph({rows,scope,height,only,pick,inspect}:Props){
 const {d,go}=useIo();
 const uid=useId().replace(/:/g,'');
 const [over,highlight]=useState<Channel[]>();
 const isOverview=scope.kind==='project';
 const modules=groupBy(rows,c=>c.module);
 const hosts=groupBy(rows,c=>c.host.id);
 const mid=height/2;
 const dim=(items:Channel[])=>over&&!items.some(c=>over.includes(c))?' faded':'';
 const hover=(items:Channel[])=>({
  onMouseEnter:()=>highlight(items),onMouseLeave:()=>highlight(undefined),
  onFocus:()=>highlight(items),onBlur:()=>highlight(undefined),
 });
 const lines:React.ReactNode[]=[];
 const nodes:React.ReactNode[]=[];
 const ports:React.ReactNode[]=[];
 // The same coordinates drive the HTML nodes and the SVG lines, even at non-integer zoom.
 function wire(key:string,x:number,y:number,toX:number,toY:number,items:Channel[],label:string,onClick:()=>void,both=false,bad=false,quiet=false){
  const bend=(toX-x)*.52;
  const path=`M${x} ${y} C${x+bend} ${y},${toX-bend} ${toY},${toX} ${toY}`;
  const tone=bad?'bad':quiet?'mute':'ok';
  const marker=`url(#${uid}-${tone})`;
  lines.push(<g key={key} {...hover(items)} className={'net-line '+tone+dim(items)} onClick={onClick}>
   <title>{label}</title>
   <path d={path} markerEnd={marker} markerStart={both?marker:undefined}/>
   <path d={path} stroke="transparent" strokeWidth="13"/>
  </g>);
 }
 function agentInfo(items:Channel[]){
  const t=items[0].host;
  inspect({owner:'terminals',id:t.id,title:t.name+' · Agent',state:hostStatus(t),
   info:`${t.ip} · ${t.os} / ${t.arch} · 管理 ${d.apps.filter(a=>a.terminal===t.id).length} 个 APP。管理连接与数据上报分别判断。`});
 }
 function channelInfo(c:Channel,device=false){
  const {app:a,devices}=c;
  inspect({id:a.id,owner:'apps',title:device?devices.join('、'):a.name,channel:c,
   state:device?deviceStatus(a):appStatus(a),info:`${c.module} · ${c.sheet} · ${a.edge?'边缘部署':'本机部署'}`});
 }
 function hubInfo(){
  inspect({title:'MQTT 消息服务',state:'运行正常',info:'APP 直接发布消息。实时处理服务、历史数据转发服务各自订阅；Agent 不转发采集数据。'});
 }

 if(isOverview){
  const hostY=(i:number)=>distribute(hosts.length,i,height,151);
  const average=(items:Channel[])=>items.reduce((s,c)=>s+hosts.findIndex(h=>h.id===c.host.id),0)/items.length;
  modules.sort((a,b)=>average(a.items)-average(b.items));
  modules.forEach(({id,items},i)=>{
   const y=distribute(modules.length,i,height,78);
   const faults=items.filter(c=>c.fault).length;
   const count=deviceNames(items).length;
   nodes.push(<button key={id} {...hover(items)} className={`net-card net-module${faults?' error':''}${dim(items)}`}
    style={box(startX,y,leftW,60)} onClick={()=>pick({kind:'module',value:id})} title={id+' · 展开设备链路'}>
    <HardDrive size={19}/><span><b>{id}</b><small>{count} 台设备{faults>0?<em>异常 {faults}</em>:<span> · {items.length} 通道</span>}</small></span><ChevronRight size={14}/>
   </button>);
   hosts.forEach((host,j)=>{
    const related=items.filter(c=>c.host.id===host.id);
    if(!related.length)return;
    const to=hostY(j)+18+(i-(modules.length-1)/2)*7;
    const label=`${id} ↔ ${host.items[0].host.name} 的 ${related.length} 个 APP`;
    wire(id+host.id,startX+leftW+1,y,appX-1,to,related,label,()=>pick({kind:'module',value:id}),true,
     related.some(c=>c.app.enabled&&c.app.running&&!c.app.connected),related.every(c=>!c.app.enabled));
   });
  });
  hosts.forEach(({id,items},j)=>{
   const t=items[0].host, y=hostY(j),bad=items.filter(c=>c.fault).length;
   const edge=items.filter(c=>c.app.edge).length;
   const backlog=items.reduce((n,c)=>n+c.backlog,0);
   const active=items.filter(c=>c.app.enabled&&c.app.running).length;
   const threshold=d.incidents.find(e=>e.owner===id&&!e.end&&e.code.startsWith('RES-'));
   nodes.push(<div key={id} className={'net-agent'+dim(items)} style={box(appX,y,appW,112)} {...hover(items)}>
    <button className="net-host" title="查看终端运行监测" onClick={()=>agentInfo(items)}><Server size={15}/><b>{t.name} · Agent</b>{status(hostStatus(t))}</button>
    <button className="net-cluster" onClick={()=>pick({kind:'host',value:id})} title={`${t.name} · 展开采集应用`}>
     <span><Boxes size={16}/><b>{items.length} 个 APP</b>{bad>0&&<em>异常 {bad}</em>}<ChevronRight size={15}/></span>
     <small>{active} 运行{edge?` · ${edge} 边缘`:''}{backlog?<em>积压 {backlog}</em>:threshold?<em>资源超限</em>:!t.online?' · 管理未知':t.enabled?` · CPU ${id==='t3'?18:32}%`:' · 管理停用'}</small>
    </button>
   </div>);
   wire('pub'+id,appX+appW+1,y+15,hubX-1,mid+(j-(hosts.length-1)/2)*14,items,`${t.name} APP 上报`,()=>pick({kind:'host',value:id}),false,items.some(c=>c.app.enabled&&!c.app.mqtt));
  });
 }else{
  // Only the APP column is inside the management boundary.
  const total=rows.length*72+hosts.length*48;
  let top=(height-total)/2;
  hosts.forEach(({id,items})=>{
   const t=items[0].host;
   const h=items.length*72+36;
   nodes.push(<section key={id} className={'net-agent net-group'+dim(items)} style={{left:appX-8,top,width:appW+16,height:h}}>
    <button className="net-host" onClick={()=>agentInfo(items)}><Server size={15}/><b>{t.name} · Agent</b>{status(hostStatus(t))}</button>
   </section>);
   items.forEach((c,j)=>{
    const {app:a,devices}=c;
    const y=top+68+j*72;
    const label=scope.kind==='device'?scope.value:devices[0];
    const bad=a.enabled&&a.running&&!a.connected;
    const pubBad=a.enabled&&(!a.mqtt||!a.running);
    nodes.push(<button key={'device'+a.id} style={box(startX,y,leftW,55)} {...hover([c])} title={devices.join('、')}
     className={'net-card'+(bad?' error':'')+dim([c])} onClick={()=>channelInfo(c,true)}>
     <HardDrive size={18}/><span><b>{label}{devices.length>1?` 等${devices.length}台`:''}</b>{status(deviceStatus(a))}</span>
    </button>);
    nodes.push(<button key={a.id} style={box(appX,y,appW,55)} {...hover([c])} title={a.name}
     className={'net-card net-app'+(pubBad?' error':'')+dim([c])} onClick={()=>channelInfo(c)}>
     <Boxes size={17}/><span><b>{a.name}{a.edge&&<em>边缘</em>}</b>{status(appStatus(a))}{c.backlog>0&&<em>积压 {c.backlog}</em>}</span>
    </button>);
    wire('device'+a.id,startX+leftW+1,y,appX-9,y,[c],`${label} ↔ ${a.name}`,()=>channelInfo(c,true),true,bad,!a.enabled);
    wire('app'+a.id,appX+appW+9,y,hubX-1,mid+(rows.indexOf(c)-(rows.length-1)/2)*12,[c],a.name+' 上报',()=>channelInfo(c),false,pubBad,!a.enabled);
   });
   top+=h+12;
  });
 }
 const showLive=!only||rows.length>0;
 const device=scope.kind==='device'?scope.value:undefined;
 const forwards=downstreamOf(d,rows,isOverview,only,scope);
 const branches=[
  ...(showLive?[{id:'realtime',name:'实时数据库',forward:undefined}]:[]),
  ...forwards.map(f=>({id:f.id,name:f.name,forward:f}))
 ];

 branches.forEach(({id,name,forward:f},i)=>{
  const y=distribute(branches.length,i,height,190)-4;
  const left=f?'历史数据转发服务':'实时处理服务';
  const paused=f&&!f.enabled;
  const bad=!!f?.enabled&&f.failed;
  const n=f?pending(d,f.id):0;
  const related=f?rows.filter(c=>covers(d,f,c.app.sheet,device)):rows;
  const open=(database:boolean)=>inspect({title:database?name:f?`${left}（${name}）`:left,id:f?.id,owner:f?'forward':undefined,
   info:f?`${f.owner} · ${f.db} ${endpoint(f)} · ${f.storage} · ${scopeText(d,f.scope)}${f.primary?' · 平台历史数据源':''} · ${n} 条待处理`:'本平台固定的实时数据订阅节点。独立订阅实时数据，补传不更新当前值，不触发自动化。',
   state:paused?'停用':database?bad?'写入异常':'写入正常':'订阅正常'});
  ports.push(<div key={id}>
   <span className="net-caption" style={{left:698,top:y-72}}>{f?'历史数据':'实时数据'}</span>
   <button className="net-service" {...hover(related)} style={box(698,y,126,96)} onClick={()=>open(false)}>
    {f?<Workflow/>:<Activity/>}<b>{left}</b>{status(paused?'停用':'订阅正常')}
   </button>
   <button {...hover(related)} className={'net-service'+(bad?' error':'')} style={box(858,y,112,96)} onClick={()=>open(true)}>
    <Database/><b title={name}>{name}</b>{status(paused?'停用':bad?'写入异常':'写入正常')}
   </button>
   {n>0&&<button className="net-retry" style={{top:y+52}} onClick={()=>go('forward',{id,action:'retry'})}>积压 {n.toLocaleString('en-US')} 条 <ChevronRight size={13}/></button>}
  </div>);
  wire('sub'+id,hubX+hubW,mid,697,y,related,'查看'+left,()=>open(false),false,false,paused);
  wire('write'+id,824,y,857,y,related,name+' 写入详情',()=>open(true),false,bad,paused);
 });
 return <div className="net-graph" style={{width:graphWidth,height}}>
  <svg width={graphWidth} height={height} className="net-lines">
   <defs>{['ok','bad','mute'].map((key,i)=><marker key={key} id={`${uid}-${key}`} markerWidth="6" markerHeight="8" refX="5.5" refY="4" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
    <path d="M0 0 L6 4 L0 8" fill={['#739bd6','#e35858','#a6b1c5'][i]}/>
   </marker>)}</defs>
   {lines}
  </svg>
  {nodes}
  {!rows.length&&<span className="net-no-upstream">采集侧无异常</span>}
  <button className="net-service net-mqtt" style={box(hubX,mid,hubW,128)} onClick={hubInfo}>
   <RadioTower size={29}/><strong>MQTT</strong><b>消息服务</b>{status('运行正常')}
  </button>
  {ports}
 </div>;
}
