import {pending, type AppRow, type Data, type Terminal} from './model';

export type Channel = {
 app: AppRow;
 host: Terminal;
 module: string;
 devices: string[];
 sheet: string;
 protocol: string;
 fault: boolean;
 backlog: number;
 attention: boolean;
};
export type Scope =
 | {kind:'project'}
 | {kind:'module'|'host'|'app'; value:string}
 | {kind:'device'; value:string; module:string};

export function channels(d:Data):Channel[] {
 const points=new Map(d.points.map(p=>[p.id,p]));
 const sheets=new Map(d.sheets.map(s=>[s.id,s]));
 const hosts=new Map(d.terminals.map(t=>[t.id,t]));
 const result:Channel[]=[];
 for(const app of d.apps){
  const host=hosts.get(app.terminal);
  const sheet=sheets.get(app.sheet);
  if(!host||!sheet)continue;
  const devices=new Set<string>(sheet.device?[sheet.device]:[]);
  for(const row of sheet.rows){
   const point=points.get(row.point);
   if(point&&point.module===sheet.module) devices.add(point.device);
  }
  const fault=app.enabled&&(!app.running||!app.connected||!app.mqtt);
  const backlog=pending(d,app.id);
  const attention=fault||backlog>0||host.enabled&&(!host.online||d.incidents.some(e=>e.owner===host.id&&!e.end));
  result.push({app,host,devices:[...devices],module:sheet.module,sheet:sheet.name,
   protocol:d.templates.find(t=>t.id===app.template)?.name??'—',fault,backlog,attention});
 }
 return result;
}

export function matches(c:Channel,scope:Scope) {
 switch(scope.kind){
  case 'project':return true;
  case 'module':return c.module===scope.value;
  case 'device':return c.module===scope.module&&c.devices.includes(scope.value);
  case 'host':return c.host.id===scope.value;
  case 'app':return c.app.id===scope.value;
 }
}

export function groupBy<T>(rows:T[],key:(r:T)=>string){
 const groups=new Map<string,T[]>();
 for(const row of rows){
  const k=key(row);
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k)!.push(row);
 }
 return Array.from(groups,([id,items])=>({id,items}));
}
export const deviceNames=(rows:Channel[])=>[...new Set(rows.flatMap(c=>c.devices))];
export const hostStatus=(t:Terminal)=>!t.enabled?'停用':t.online?'在线':'失联';
export const appStatus=(a:AppRow)=>!a.enabled?'停用':!a.running?'异常停止':!a.mqtt?'上报中断':'上报正常';
export const deviceStatus=(a:AppRow)=>!a.enabled?'停用':!a.running?'未知':a.connected?'连接正常':'通信异常';
