import React, {useEffect, useState} from 'react';
import {App, Button, ConfigProvider, Empty, Modal, Progress, Table, Tag} from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {ArrowLeft} from 'lucide-react';
import {useHashPage, type HashPageRoute} from '../../common/useHashPage';
import SideMenu, {inboundPage, iotPages, type MenuPage} from './SideMenu';
import InboundTaskPage from '../inbound-sampling-task/InboundTaskPage';
import {Store,Panel, useIo, pending, type Target,type Page,type Data,type Batch} from './model';
import {reconcileEvents, seed, snapshotTime} from './data';
import Topology from './Topology';
import {Apps, Templates} from './Applications';
import {Terminals} from './Terminals';
import {Forwards} from './Forwards';
import Points from './Points';
import Series from './Series';
import Incidents from './Incidents';
import './style.css';

const views={
 topology:Topology,points:Points,templates:Templates,terminals:Terminals,
 apps:Apps,forward:Forwards,series:Series,incidents:Incidents
};
const pages=iotPages.map(({id,title})=>({id,title,component:views[id]}));
const count=(b:Batch)=>b.success+b.waiting+b.failed;
const clock=()=>new Date().toLocaleString('sv-SE');
function History({id,close,repeat,busy}:{id:string;close:()=>void;repeat:(x:Batch)=>void;busy:string[]}){
 const {d,go}=useIo();
 const records=d.batches.filter(x=>x.owner===id);
 const owner=[...d.apps,...d.forwards].find(a=>a.id===id);
 if(!owner)return null;
 const capacity='sheet' in owner?2048:8192;
 return <Panel title={`断点续传 - ${owner.name}`} width={960} close={close}>
  <div className="io-batch-info"><b>{'sheet' in owner?'采集端':'转发端'}</b>
   <Tag color="green">自动补传</Tag><span>保障时长：24 小时</span>
   <span>缓存占用：{(pending(d,id)/1024).toFixed(2)} / {capacity} MB</span><b>待处理 {pending(d,id)} 条</b>
   <Button type="link" onClick={()=>go('incidents',{id})}>关联异常日志</Button></div>
  <Table<Batch> rowKey="id" scroll={{x:870}} dataSource={records} pagination={false} locale={{emptyText:<Empty description="暂无中断记录"/>}} columns={[
    {title:'中断起止时间',width:165,render:(_,b)=><>{b.start}<br/>{b.end||'中断中'}</>},
    {title:'总量',width:72,render:(_,b)=>count(b)},
    {title:'成功',dataIndex:'success',width:70},{title:'待补传',dataIndex:'waiting',width:72},{title:'失败',dataIndex:'failed',width:60},
    {title:'补传进度',width:132,render:(_,b)=><Progress size="small" status={b.failed?'exception':undefined} percent={Math.floor(100*b.success/Math.max(1,count(b)))} format={n=>n+'%'}/>},
    {title:'中断原因 / 缺失时段',render:(_,b)=><>{b.reason}{b.lost&&<div style={{color:'#d45722'}}>无法补回：{b.lost}</div>}</>},
    {title:'操作',width:128,render:(_,b)=>b.failed?<Button type="link" loading={busy.includes(b.id)} onClick={()=>repeat(b)}>重试失败数据</Button>:b.waiting?'补传中':<Tag color={b.lost?'orange':'green'}>{b.lost?'存在缺口':'已补齐'}</Tag>}
  ]}/>
  <p style={{color:'#6f7d91'}}>按原始采集时间补写历史，不更新当前读数。缓存满时保留已有记录，停止追加并记录缺失时段。</p>
 </Panel>
}

function Workspace({route}:{route:HashPageRoute}){
 const {page,setPage}=useHashPage(route);
 const inbound=page===inboundPage;
 const current=pages.find(p=>p.id===page)??pages[0];
 const topology=!inbound&&current.id==='topology';
 const [visited,visit]=useState({inbound,topology});
 if(inbound&&!visited.inbound)visit({...visited,inbound:true});
 if(topology&&!visited.topology)visit({...visited,topology:true});
 const [d,set]=React.useReducer((prev:Data,update:React.SetStateAction<Data>)=>
  reconcileEvents(prev,typeof update==='function'?update(prev):update),undefined,seed);
 const [stack,navigate]=useState<{page:Page;to:Target}[]>([]);
 const [record,retry]=useState('');
 const [busy,working]=useState<string[]>([]);
 const [deletion,confirm]=useState({id:'',force:false});
 const {message}=App.useApp();
 const focus=stack[stack.length-1];
 const target=focus?.page===current.id?focus.to:{};
 function go(next:Page,to:Target={}){
  retry('');
  navigate(s=>[...(s.length?s:[{page:current.id,to:{}}]),{page:next,to}]);
  setPage(next);
 }
 function back(){
  retry(''); navigate(s=>s.slice(0,-1)); setPage(stack[stack.length-2]?.page||'topology');
 }
 useEffect(()=>{
  retry(target.action==='retry'?target.id||'':'');
  if(page!=='topology')return;
  document.querySelector('.io-main')?.scrollTo(0,0);
 },[page,focus]);
 function repeat(b:Batch){
  if(busy.includes(b.id))return;
  working(s=>[...s,b.id]);
  window.setTimeout(()=>{
   set(prev=>{
    const batches=prev.batches.map(x=>x.id===b.id?{...x,success:x.success+x.failed,failed:0}:x);
    const complete=!batches.some(x=>x.owner===b.owner&&(x.waiting||x.failed));
    if(!complete)return {...prev,batches};
    return {...prev,batches,
     forwards:prev.forwards.map(f=>f.id===b.owner?{...f,failed:false}:f),
     incidents:prev.incidents.map(x=>x.owner===b.owner&&!x.end&&['DB-001','REP-002'].includes(x.code)?{...x,end:snapshotTime}:x)};
   });
   working(s=>s.filter(x=>x!==b.id));message.success(`已补写 ${b.failed} 条历史数据`);
  },900);
 }
 const objects=[...d.apps,...d.forwards];
 const remove=(id:string)=>{
  const item=objects.find(v=>v.id===id);
  if(!item)return;
  if(item.enabled){message.warning('请先停用，再执行删除');return;}
  if(d.batches.some(b=>b.owner===id&&busy.includes(b.id))){message.warning('正在补传，请完成后再删除');return;}
  confirm({id,force:false});
 };
 const owner=objects.find(v=>v.id===deletion.id);
 const amount=owner?pending(d,owner.id):0;
 const cancel=()=>confirm({id:'',force:false});
 function commit(){
  if(!owner||owner.enabled)return cancel();
  if(amount&&!deletion.force){confirm({...deletion,force:true});return;}
  const span=d.batches.filter(b=>b.owner===owner.id&&(b.failed||b.waiting)).map(b=>b.start+' 至 '+b.end).join('；');
  const note=`${clock()} 运维员 ${amount?'强制':''}删除 ${owner.name}，未补传 ${amount} 条 ${span}`;
  set(prev=>({...prev,audit:[note,...prev.audit],apps:prev.apps.filter(a=>a.id!==owner.id),forwards:prev.forwards.filter(a=>a.id!==owner.id),batches:prev.batches.filter(b=>b.owner!==owner.id)}));
  cancel();message.success(amount?note:'删除成功');
 }
 return <Store.Provider value={{d,set,go,target,back,retry,remove}}>
  <div className="io-shell">
   <SideMenu current={inbound?inboundPage:current.id} select={(id:MenuPage)=>{retry('');navigate([]);setPage(id)}}/>
   <main className="io-main" hidden={inbound}>
    {stack.length>1&&<Button type="link" size="small" onClick={back} icon={<ArrowLeft size={14}/>}>返回{pages.find(p=>p.id===stack[stack.length-2].page)?.title}</Button>}
    {visited.topology&&<div className="io-top-host" hidden={!topology}><Topology/></div>}
    {!inbound&&current.id!=='topology'&&<current.component key={page+stack.length}/>}
   </main>
   {visited.inbound&&<InboundTaskPage hidden={!inbound}/>}
   {record&&<History id={record} close={()=>retry('')} repeat={repeat} busy={busy}/>}
   <Modal title={deletion.force?'存在未补传数据，是否强制删除？':'确认删除'} open={!!owner} onCancel={cancel} onOk={commit}
    okButtonProps={{danger:true}} okText={deletion.force?'强制删除':'删除'} cancelText="取消">
    {deletion.force?<p>「{owner?.name}」存在 <b>{amount.toLocaleString('en-US')}</b> 条未补传数据，强制删除后将无法恢复该部分历史数据。是否确认删除？</p>:<p>是否删除「{owner?.name}」？{owner&&'primary' in owner&&owner.primary&&'该配置是平台历史数据源，删除后时序数据查询将无法读取历史数据。'}</p>}
   </Modal>
  </div>
 </Store.Provider>
}

export default function PlatformShell({route}:{route:HashPageRoute}){
 return <ConfigProvider locale={zhCN} componentSize="small" theme={{token:{colorPrimary:'#4083e8',colorLink:'#377ffc',fontSize:13,borderRadius:4,controlHeightSM:28,fontFamily:'"Microsoft YaHei", "PingFang SC", sans-serif',colorBorder:'#dce1ea',colorText:'#303745'},components:{Table:{headerBg:'#edf3ff',headerColor:'#556174',borderColor:'#dce8ff',cellPaddingBlockSM:8,cellPaddingInlineSM:9,rowHoverBg:'#edf4ff'},Tabs:{horizontalMargin:'0 0 8px 0'}}}}>
  <App><Workspace route={route}/></App>
 </ConfigProvider>
}
