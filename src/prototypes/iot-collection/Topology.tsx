import React, { useState } from 'react';
import { Button, Descriptions, Empty, Select, Space, Tag } from 'antd';
import { Cable, ChevronRight, Layers, MonitorCog, Server, Unplug } from 'lucide-react';
import { Header, Panel, pending, project, useIo, type AppRow } from './model';
import NetworkView from './NetworkView';
import type { Detail } from './NetworkGraph';
import {appStatus,deviceStatus,hostStatus} from './links';

const metrics = [
 ['离线终端',Server,'#ed852f'],['异常 APP',MonitorCog,'#e45151'],
 ['异常链路',Unplug,'#df555c'],['补传积压',Layers,'#4285e8']
] as const;
export default function Topology(){
 const {d,go}=useIo();
 const jump:typeof go=(page,to)=>{select(undefined);group(undefined);go(page,to)};
 const [detail,select]=useState<Detail>();
 const [groupList,group]=useState<number>();
 const enabled=d.apps.filter(a=>a.enabled);
 const error=(a:AppRow)=>a.enabled&&!a.running;
 const broken=(a:AppRow)=>a.enabled&&(!a.running||!a.connected||!a.mqtt);
 const offline=d.terminals.filter(t=>t.enabled&&!t.online);
 const faulty=d.forwards.filter(f=>f.enabled&&f.failed);
 const badApps=enabled.filter(broken);
 const problems=[
  offline.map(t=>({name:t.name,id:t.id,owner:'terminals' as const,status:'管理连接离线'})),
  badApps.map(a=>({name:a.name,id:a.id,owner:'apps' as const,status:error(a)?'异常停止':!a.connected?'设备通信异常':'上报中断'})),
  [...badApps.map(a=>({name:a.name,id:a.id,owner:'apps' as const,status:a.connected?'应用上报中断':'设备连接中断'})),...faulty.map(f=>({name:f.name,id:f.id,owner:'forward' as const,status:'历史写入失败'}))],
  [...d.apps,...d.forwards].filter(a=>pending(d,a.id)>0).map(a=>({name:a.name,id:a.id,owner:'sheet' in a?'apps' as const:'forward' as const,status:`${pending(d,a.id)} 条待处理`})),
 ];
 const event=detail?.id&&d.incidents.find(x=>x.owner===detail.id&&!x.end);
 const obj=detail?.owner==='apps'?d.apps.find(a=>a.id===detail.id):undefined;
 const channel=detail?.channel;
 const endpoint=obj?.config.split('\n').filter(line=>/^\s*(Ip|Port|portName|baudRate)\s*=/i.test(line)).map(line=>line.split('=')[1].split('#')[0].trim().replace(/"/g,'')).join(' : ');
 const lastOk=!detail||/停用|未知/.test(detail.state)?'—':
  event&&!/正常|在线/.test(detail.state)?new Date(Date.parse(event.start.replace(' ','T')+'Z')-1000).toISOString().slice(0,19).replace('T',' '):'2026-12-25 11:29:58';
 return <div className="io-top">
  <Header title="通信拓扑监测">
   <Select style={{width:162}} aria-label="项目名称" value={project} options={[{value:project}]}/>
  </Header>
  <div className="io-stats">{metrics.map(([label,Icon,color],i)=><button key={label} onClick={()=>group(i)}>
   <span style={{background:color+'13',color}}><Icon size={22} strokeWidth={1.65}/></span>
   <span>{label}<strong style={{color:problems[i].length?color:'#33435a'}}>{(i===3?pending(d):problems[i].length).toLocaleString('en-US')}<small>{i===3?'条':i===0?'台':i===1?'个':'条'}</small></strong></span>
   <ChevronRight size={15}/></button>)}</div>
  <NetworkView inspect={select}/>
  {groupList!==undefined&&<Panel title={metrics[groupList][0]} width={550} close={()=>group(undefined)}>
   {!problems[groupList].length&&<Empty description="暂无记录"/>}
   {problems[groupList].map(x=><button className="io-problem" key={x.id} onClick={()=>{group(undefined);go(x.owner,{id:x.id,action:groupList===3?'retry':'monitor'})}}><Cable size={17}/><b>{x.name}</b><span>{x.status}</span><ChevronRight size={16}/></button>)}
  </Panel>}
  {detail&&<Panel title="通信详情" close={()=>select(undefined)} width={560}>
   <Descriptions column={1} bordered size="small">
    <Descriptions.Item label="节点 / 链路">{detail.title}</Descriptions.Item>
    <Descriptions.Item label="当前状态"><Tag color={/正常|在线/.test(detail.state)?'green':'orange'}>{detail.state}</Tag></Descriptions.Item>
    <Descriptions.Item label="关联信息">{detail.info}</Descriptions.Item>
    {channel&&<Descriptions.Item label="现场设备">{channel.devices.join('、')} · {deviceStatus(channel.app)}</Descriptions.Item>}
    {channel&&<Descriptions.Item label="采集 APP">{channel.app.name} · {appStatus(channel.app)}</Descriptions.Item>}
    {channel&&<Descriptions.Item label="管理终端">{channel.host.name} · Agent {hostStatus(channel.host)}</Descriptions.Item>}
    {channel&&<Descriptions.Item label="通信协议">{channel.protocol}</Descriptions.Item>}
    {channel&&<Descriptions.Item label="连接参数">{endpoint||'见应用配置'}</Descriptions.Item>}
    <Descriptions.Item label="最近成功时间">{lastOk}</Descriptions.Item>
    {event&&<Descriptions.Item label="异常开始">{event.start}</Descriptions.Item>}
    {event&&<Descriptions.Item label="关联异常">{event.code} · {event.raw}</Descriptions.Item>}
   </Descriptions>
   <Space wrap style={{marginTop:16}}>
    {detail.owner&&<Button type="primary" onClick={()=>jump(detail.owner!,{id:detail.id,action:'monitor'})}>运行监测</Button>}
    {obj&&<Button onClick={()=>jump('points',{id:obj.sheet})}>采集点表</Button>}
    {obj&&<Button onClick={()=>jump('apps',{id:obj.id,action:'live'})}>实时数据</Button>}
    {obj&&<Button onClick={()=>jump('apps',{id:obj.id,action:'logs'})}>下载日志</Button>}
    {detail.id&&<Button onClick={()=>jump('incidents',{id:detail.id})}>异常日志</Button>}
    {detail.id&&pending(d,detail.id)>0&&<Button onClick={()=>jump(detail.owner!,{id:detail.id,action:'retry'})}>补传记录</Button>}
    {!detail.id&&<Button onClick={()=>jump('series')}>设备监测</Button>}
   </Space>
  </Panel>}
 </div>
}
