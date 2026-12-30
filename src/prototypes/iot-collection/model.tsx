import React, { createContext, useContext } from 'react';
import { Button, Drawer, Tooltip } from 'antd';
import { CircleHelp, Plus } from 'lucide-react';

export const project = '大唐托克托电厂';
export type Page = 'topology'|'terminals'|'points'|'templates'|'apps'|'forward'|'incidents'|'series';
export type Target = { id?:string; action?:'monitor'|'retry'|'detail'|'live'|'logs'|'active'; point?:string; terminal?:string };
export type Point = {id:string;device:string;module:string;name:string;type:'遥信'|'遥测'|'遥控';value:string};
export type Mapping = {point:string;address:string;source:string;target:string;factor:number;order:string};
export type SheetStatus = '未下发' | '待更新' | '已同步';
export type Sheet = {id:string;module:string;device:string;name:string;status:SheetStatus;rows:Mapping[]};
export type Runtime = 'Linux'|'Windows';
export type Template = {id:string;name:string;protocol:string;env:Runtime;version:string;file:string;enabled:boolean;config:string;docker:string};
export const runtimeOf = (os:string):Runtime => os==='Windows'?'Windows':'Linux';
export type Terminal = {id:string;name:string;ip:string;arch:string;os:string;user:string;port:string;note:string;cpu:number;mem:number;disk:number;enabled:boolean;online:boolean};
export type AppRow = {id:string;name:string;terminal:string;sheet:string;template:string;version:string;file:string;config:string;docker:string;enabled:boolean;running:boolean;connected:boolean;mqtt:boolean;edge:boolean;lastRead?:string;lastPub?:string;deployed?:{config:string;docker:string}};
/** 全部转发或整模块勾选时为动态范围，之后新增的测点自动纳入。 */
export type ForwardScope = {all:boolean;modules:string[];points:string[]};
export type Owner = '自有平台'|'第三方平台';
// The prototype never keeps the password itself.
export type Forward = {id:string;name:string;owner:Owner;db:'IoTDB';host:string;port:number;user:string;storage:string;primary:boolean;scope:ForwardScope;tested:boolean;note:string;enabled:boolean;failed:boolean};
export type Batch = {id:string;owner:string;start:string;end:string;success:number;waiting:number;failed:number;reason:string;lost?:string};
export type Incident = {id:string;owner:string;object:string;code:string;name:string;level:string;start:string;end:string;raw:string;peak?:string;threshold?:string};
export type Solution = {code:string;name:string;symptom:string;reason:string;method:string;note:string;author:string;updated:string};
export type Data = {points:Point[];sheets:Sheet[];templates:Template[];terminals:Terminal[];apps:AppRow[];forwards:Forward[];batches:Batch[];incidents:Incident[];solutions:Solution[];audit:string[]};
export type Context = {
 d:Data; set:React.Dispatch<React.SetStateAction<Data>>;
 go:(page:Page,target?:Target)=>void; target:Target; back:()=>void;
 retry:(id:string)=>void; remove:(id:string)=>void;
};
export const Store=createContext<Context>(null!);
export const useIo=()=>useContext(Store);
export const pending=(d:Data,id?:string)=>d.batches.reduce((n,x)=>n+(!id||x.owner===id?x.waiting+x.failed:0),0);
export function Header({title,hint,add,addLabel,children}:{title:string;hint?:string;add?:()=>void;addLabel?:string;children?:React.ReactNode}){
 return <div className="io-header"><h2>{title}</h2>{hint&&<Tooltip title={hint} placement="bottomLeft" trigger={['hover','focus']}><span className="io-hint" tabIndex={0} role="img" aria-label={title+'说明：'+hint}><CircleHelp size={15}/></span></Tooltip>}{add&&<Icon label={addLabel??'新增'+title} onClick={add}><Plus size={18}/></Icon>}<div className="io-filters">{children}</div></div>
}
export function Icon({label,onClick,children,disabled=false}:{label:string;onClick:()=>void;children:React.ReactNode;disabled?:boolean}){
 return <Tooltip title={label}><Button type="link" size="small" aria-label={label} className="io-icon" disabled={disabled} onClick={onClick}>{children}</Button></Tooltip>
}
export function Panel({title,close,children,footer,width=760}:{title:string;close:()=>void;children:React.ReactNode;footer?:React.ReactNode;width?:number}){
 return <Drawer open rootClassName="io-panel" title={title} onClose={close} size={width} footer={footer??<Button onClick={close}>关闭</Button>}>{children}</Drawer>
}
export const paging={showTotal:(n:number)=>`共 ${n} 条`,showSizeChanger:true,defaultPageSize:10};
