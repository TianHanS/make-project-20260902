import type { AppRow, Data, Forward, Incident, Point, Sheet, Solution, Template } from './model';

// The monitoring views use a shared snapshot, never a live plant connection.
export const snapshotTime = '2026-12-25 11:30:00';
export function reconcileEvents(prev: Data, next: Data): Data {
 if (prev.terminals === next.terminals && prev.apps === next.apps && prev.forwards === next.forwards) return next;
 const incidents=next.incidents.slice(), solutions=next.solutions.slice();
 for (const terminal of next.terminals) {
  if (!terminal.enabled || !terminal.online) continue;
  const small=terminal.id==='t3';
  const values:[string,string,number,number][]=[
   ['RES-001','CPU',small?18:32,terminal.cpu],
   ['RES-002','内存',small?38:56,terminal.mem],
   ['RES-003','磁盘',small?40:62,terminal.disk],
  ];
  for(const [code,metric,reading,limit] of values){
   const index=incidents.findIndex(x=>x.code===code&&x.owner===terminal.id&&!x.end);
   if(reading<limit){
    if(index!==-1) incidents[index]={...incidents[index],end:snapshotTime};
    continue;
   }
   if(index!==-1) continue;
   const name=metric+' 使用率超限',raw=`${metric} 使用率 ${reading}%，阈值 ${limit}%。`;
   incidents.unshift({code,name,raw,level:'预警',object:terminal.name,owner:terminal.id,id:`threshold-${incidents.length}`,start:snapshotTime,end:'',peak:reading+'%',threshold:limit+'%'});
   if(!solutions.some(s=>s.code===code)){
    solutions.unshift({code,name,symptom:raw,reason:'',method:'',note:'',author:'',updated:''});
   }
  }
 }
 const appsRecovered=next.apps.filter(a=>a.enabled&&a.running&&a.connected&&!prev.apps.find(p=>p.id===a.id)?.connected);
 for(const app of appsRecovered){
  const i=incidents.findIndex(x=>x.owner===app.id&&!x.end&&x.code==='DEV-001');
  if(i>=0)incidents[i]={...incidents[i],end:snapshotTime};
 }
 return {...next,incidents,solutions};
}

const devices = [
 ['门禁模块','DC1-11楼右进2','门禁在线,门锁状态,门磁状态,控制器温度,远程开门','门禁右进采集',0],
 ['2号火车机械采样','轨道火车采样机','大车后限位超时,大车前限位超时,大车前限位,大车后限位,大车坐标,大车故障,允许移动,采样重量,采样头深度,启动采样','西门子 PLC 采集',1],
 ['汽车入厂模块','1号通道读卡器','通信状态,卡片检测,读卡计数,读卡耗时,复位','入厂读卡器采集',2],
 ['卸煤区模块','UCREC1-卸煤区5','设备在线,运行状态,堵煤报警,电机电流,停止','卸煤区 OPC UA',3],
 ['汽车入厂模块','1号重衡仪表','仪表在线,重量稳定,实时重量,清零','重衡仪表数据',4],
 ['门禁模块','DC1-11楼左出3','门禁在线,门锁状态,控制器温度,远程开门','门禁左出采集',0],
 ['2号火车机械采样','集样罐1','满罐信号,集样重量,换罐','集样罐采集',1],
 ['汽车入厂模块','1号通道红绿灯','红灯状态,绿灯状态,切换信号灯','红绿灯采集',4],
 ['门禁模块','DC1-11楼左进4','门禁在线,门锁状态,远程开门','',0],
 ['汽车入厂模块','2号通道道闸','上限位,下限位,抬杆','',4],
] as const;

export function seed():Data {
 const templates:Template[]=[
  ['hikdoor','海康门禁'],['siemens-s7','西门子S7 TCP通信协议'],['rfid_com','读卡器COM接口'],['opc_ua_pto','OPC UA采集'],['modbustcpcli','Modbus TCP客户端'],['allen_bradley_pto','AB PLC采集'],['plchttp','PLC HTTP转发'],['holy_udp_pto','和利时UDP采集'],['hikplate','海康车牌识别'],['bx56enetled','仰邦LED显示屏']
 ].map(([protocol,name],i)=>({
  id:`tpl${i}`,name,protocol,env:'Linux',enabled:i!==7,version:protocol==='modbustcpcli'?'VL2.0':'VL1.0',file:`${protocol}_${protocol==='modbustcpcli'?'VL2.0':'VL1.0'}.tar`,
  config:`[${protocol.toUpperCase()}]\nModel = "${protocol}"\n${i===2?'portName = "COM1"\nbaudRate = 9600\ndataBits = 8\nstopBits = 1':'Ip = "{DeviceIP}"\nPort = '+[8000,102,0,4840,502][i%5]}\nCycleGap = 300     # 循环间隔（毫秒）\nOvertime = 2000    # 超时时间（毫秒）\nPacketGap = 100\nPeriodUploadTime = 300\nPointsFile = "point.xlsx"\n\n[MqttCfg]\nType = "App"\nServerIP = "{ServerIP}"\nServerPort = "{ServerPort}"\nUserName = "{UserName}"\nPassword = "{Password}"\nProjectId = "{ProjectId}"\nEdgeId = "{EdgeId}"\nAppId = "{AppId}"\nInfoInterval = 5000\n\n[Logger]\nLevel = "info"`,
  docker:`services:\n  collector:\n    image: ${protocol}:1.0\n    restart: unless-stopped\n    network_mode: host`
 }));
 const points:Point[]=[], sheets:Sheet[]=[],apps:AppRow[]=[];
 devices.forEach(([module,device,names,name,n],i)=>{
  const rows=names.split(',').map((signal,j)=>{
   const id=`DTK:${['DC','TR','WBM','UCR','WBM','DC','TR','WBM','DC','WBM'][i]}${i+1}:${String(j+1).padStart(3,'0')}`;
   const analog=/重量|温度|电流|深度|坐标|计数|耗时/.test(signal);
   const control=/开门|复位|停止|启动|清零|切换|换罐|抬杆/.test(signal);
   const value=control?'—':i===2?'异常':analog?(j*5.37+14.7).toFixed(2):/故障|超时|报警|后限位|满罐/.test(signal)?'0':'1';
   points.push({id,module,device,name:signal,type:control?'遥控':analog?'遥测':'遥信',value});
   return {point:id,address:String(1+j),source:analog?'FLOAT32':'INT16',target:analog?'FLOAT64':'BOOL',factor:1,order:'ABCD'};
  });
  if(i>=8)return;
  const sheet='s'+i;
  sheets.push({id:sheet,device,name:device+'点表',module,status:i===7?'未下发':i===1?'待更新':'已同步',rows});
  if(i===7)return;
  const t=templates[n];
  apps.push({id:'a'+i,name,terminal:i<3?'t1':i<5?'t2':'t3',sheet,template:t.id,version:t.version,file:t.file,config:t.config.replace('{DeviceIP}',`192.0.2.${20+i}`).replace('{AppId}','a'+i),docker:t.docker,enabled:true,running:true,connected:i!==2,mqtt:true,edge:i===4});
 });
 // Add enough linked channels to exercise the same topology and drill-down
 // as a busy station. Keep the original unbound sheet available for setup.
 const lines = [
  ['汽车入厂模块','入厂车道',1,4,'车辆到位,道闸状态,红灯状态,抬杆'],
  ['门禁模块','煤场门禁',1,0,'门禁在线,门锁状态,远程开门'],
  ['卸煤区模块','卸煤工位',2,3,'设备在线,运行状态,电机电流,停止'],
  ['输煤系统','输煤皮带',2,1,'运行状态,堵煤报警,电机电流,停止'],
  ['2号火车机械采样','集样罐',3,1,'满罐信号,集样重量,换罐'],
  ['制样系统','制样单元',3,4,'设备在线,运行状态,设备温度,复位'],
 ] as const;
 lines.forEach(([module,label,host,driver,signals],line)=>{
  for(let i=0;i<(line===4?3:4);i++){
   const id=`line${line+1}-${i+1}`, device=label+(i+(line===4?2:1));
   const rows=signals.split(',').map((name,j)=>{
    const point=`DTK:L${line+1}:${i+1}:${j+1}`;
    const type=/停止|抬杆|换罐|复位|开门/.test(name)?'遥控':/电流|重量|温度/.test(name)?'遥测':'遥信';
    points.push({id:point,device,module,name,type,value:type==='遥控'?'—':point==='DTK:L1:1:3'?'异常':type==='遥测'?String(20+i*2.4):name.includes('报警')?'0':'1'});
    return {point,address:String(j+1),source:'INT16',target:type==='遥测'?'FLOAT64':'BOOL',factor:1,order:'ABCD'};
   });
   sheets.push({id:`s-${id}`,device,module,rows,name:device+'点表',status:'已同步'});
   const t=templates[driver];
   apps.push({id,name:device+'采集',terminal:'t'+host,sheet:`s-${id}`,template:t.id,version:t.version,file:t.file,
    config:t.config.replace('{DeviceIP}',`192.0.2.${50+line*5+i}`).replace('{AppId}',id),
    docker:t.docker,enabled:true,running:true,connected:true,mqtt:true,edge:false});
  }
 });
 const terminals=['1#终端','2#终端','3#终端'].map((name,i)=>({
  id:`t${i+1}`,name,ip:`192.0.2.${i+11}`,arch:i===2?'ARM':'X86',os:i===0?'Windows':'Linux',user:'iot_user'+(i+1),port:'eth0',note:'',cpu:80,mem:80,disk:80,enabled:true,online:i!==1
 }));
 const windows:Template[]=templates.slice(0,6).map(t=>({...t,id:`${t.id}w`,env:'Windows',version:'VW1.0',file:`${t.protocol}_VW1.0.zip`}));
 templates.splice(0,templates.length,...templates.flatMap((t,i)=>windows[i]?[t,windows[i]]:[t]));
 apps.forEach(a=>{
  if(a.terminal!=='t1')return;
  const win=templates.find(t=>t.id===a.template+'w')!;
  a.template=win.id;a.file=win.file;a.version=win.version;
 });
 apps.filter(a=>a.template==='tpl4').slice(0,2).forEach(a=>{a.version='VL1.0';a.file='modbustcpcli_VL1.0.tar';});
 const crashed=apps.find(a=>a.id==='line1-3')!;
 Object.assign(crashed,{enabled:false,running:false,connected:false,mqtt:false});
 apps.forEach(a=>{a.deployed={config:a.config,docker:a.docker};});
 const draft=apps.find(a=>a.id==='a5')!;
 draft.config=draft.config.replace('CycleGap = 300','CycleGap = 500');
 const forwards:Forward[]=[
  {id:'f1',name:'IoTDB',owner:'自有平台',db:'IoTDB',host:'192.0.2.66',port:6667,user:'iot_writer',storage:'root.tkt',primary:true,scope:{all:true,modules:[],points:[]},tested:true,note:'本平台历史库',enabled:true,failed:true},
  {id:'f2',name:'设备诊断平台',owner:'第三方平台',db:'IoTDB',host:'198.51.100.21',port:6667,user:'diag_writer',storage:'root.diag.fuel',primary:false,scope:{all:false,modules:['输煤系统'],points:['DTK:WBM5:003']},tested:true,note:'提供输煤与汽车衡历史数据',enabled:true,failed:false},
 ];
 const batches=[
  {id:'b1',owner:'f1',start:'2026-12-25 11:12:00',end:'2026-12-25 11:26:00',success:4310,waiting:0,failed:1286,reason:'历史库写入超时'},
  {id:'b2',owner:'a1',start:'2026-12-25 10:16:00',end:'2026-12-25 10:25:00',success:966,waiting:0,failed:214,reason:'上报确认超时'},
  {id:'b3',owner:'a1',start:'2026-12-23 07:00:00',end:'2026-12-23 07:25:00',success:2814,waiting:0,failed:0,reason:'MQTT 连接中断'},
  {id:'b4',owner:'f1',start:'2026-12-21 10:00:00',end:'2026-12-22 12:15:00',success:862400,waiting:0,failed:0,reason:'目标库维护，缓存达到上限',lost:'12-22 11:55 至 12:15'}
 ];
 const events=[
  ['f1','DB-001','历史库写入超时','11:12:00','','IoTDB 写入未收到确认，部分批次重试失败。'],
  ['line1-3','APP-001','应用异常停止','11:08:40','','采集进程非预期退出，自动重启失败。'],
  ['t2','AG-001','Agent 心跳中断','11:04:28','','未收到管理心跳，所管 APP 仍有数据上报。'],
  ['a2','DEV-001','设备通信异常','10:51:25','','COM1 读卡器无响应，最近一次读取超时。'],
  ['a1','REP-002','历史补传失败','10:25:00','','部分记录未收到接收确认。'],
  ['a1','MQ-001','MQTT 连接中断','10:16:00','10:25:00','消息连接中断，已启用本地缓存。'],
  ['t1','RES-001','CPU 使用率超限','08:30:00','08:45:00','CPU 使用率达到 92%。'],
  ['a2','DEV-001','设备通信异常','07:45:19','07:48:23','串口读取超时。'],
  ['a0','APP-001','应用异常停止','06:48:00','06:48:25','采集进程非预期退出，已恢复。'],
  ['t3','AG-002','Agent 异常退出','04:10:00','04:11:16','Agent 恢复后报告上次非正常退出。'],
  ['a0','APP-002','应用离线','03:22:15','03:28:13','应用连接中断，未收到状态报告。'],
  ['t3','HOST-001','服务器宕机','01:48:00','02:05:03','主机监测确认宕机，服务已恢复。']
 ];
 const incidents:Incident[]=events.map(([owner,code,name,start,end,raw],i)=>({
  id:`log${i}`,owner,object:[...apps,...terminals,...forwards].find(a=>a.id===owner)!.name,code,name,raw,level:code==='RES-001'?'预警':'异常',
 start:'2026-12-25 '+start,end:end?'2026-12-25 '+end:'',...(code==='RES-001'?{peak:'92%',threshold:'80%'}:{})
 }));
 const solutions:Solution[]=[];
 const knowledge:Record<string,string[]>={
  'DEV-001':['设备供电或通信参数异常','1. 核对现场设备指示灯、接线和串口参数，检查最近成功时间。\n2. 恢复设备连接，核对点位实时读数。'],
  'DB-001':['目标库响应缓慢或转发连接异常','1. 核对实时支路及转发积压，查看目标库运行状态。\n2. 恢复写入后检查自动补传结果，对仍失败的数据执行重试。'],
  'AG-001':['管理服务停止或心跳延迟','1. 先查看 APP 独立上报时间，再核对主机和 Agent 运行情况。\n2. 恢复管理连接并复核最近心跳，不要直接停用仍在上报的应用。']
 };
 for(const {code,name,raw} of incidents){
  if(solutions.some(s=>s.code===code))continue;
  const [reason='',method='']=knowledge[code]??[];
  solutions.push({code,name,symptom:raw,reason,method,note:'',author:reason?'运维员':'',updated:reason?'2026-12-24 13:28:03':''});
 }
 return {templates,terminals,sheets,apps,forwards,points,batches,incidents,solutions,audit:[]};
}
