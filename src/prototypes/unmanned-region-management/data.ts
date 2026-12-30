/** 无人转运调度 · 配置管理 · 区域管理：数据模型与 mock 数据 */

export const PLANT_NAME = '大唐托克托电厂';
export const PLANT_CODE = 'DTTKT';

/** 模块类型：WRXC = 无人小车 */
export type ModuleType = 'WRXC' | 'MJ' | 'XMQ' | 'MCRK' | 'QCH';

export interface StationModule {
  id: string;
  name: string;
  code: string;
  type: ModuleType;
}

/** 设备类型：SL = 信号灯设备，AB = 广播设备 */
export type DeviceTypeCode = 'PLC' | 'SL' | 'AB' | 'XCSJ' | 'MJKZ' | 'CAM' | 'DB';

export const DEVICE_TYPE_NAME: Record<DeviceTypeCode, string> = {
  PLC: 'PLC',
  SL: '信号灯',
  AB: '广播设备',
  XCSJ: '小车数据',
  MJKZ: '门禁控制器',
  CAM: '摄像头',
  DB: '地磅',
};

export interface TransferDevice {
  id: string;
  name: string;
  /** 设备编号，如 SL-1 */
  code: string;
  moduleId: string;
  type: DeviceTypeCode;
  desc?: string;
}

export interface Region {
  id: string;
  /** 区域编号：整数，唯一；与无人小车系统对接时以编号为主 */
  code: number;
  /** 区域名称：不超过 10 个字，唯一 */
  name: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  /** 已关联设备 id；设备可同时关联多个区域 */
  deviceIds: string[];
}

export const CURRENT_USER = '超级管理员';
export const NAME_MAX_LENGTH = 10;
export const MAX_SIGNAL_LIGHTS = 2;

export function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export const STATION_MODULES: StationModule[] = [
  { id: 'mod-mj', name: '门禁模块', code: 'MJ-1', type: 'MJ' },
  { id: 'mod-xmq', name: '卸煤区模块', code: 'XMQ-1', type: 'XMQ' },
  { id: 'mod-mcrk', name: '1号煤场入口', code: 'MCRK-1', type: 'MCRK' },
  { id: 'mod-wrxc1', name: '无人小车1号模块', code: 'WRXC-1', type: 'WRXC' },
  { id: 'mod-wrxc2', name: '无人小车2号模块', code: 'WRXC-2', type: 'WRXC' },
  { id: 'mod-qch1', name: '1#汽车衡', code: 'QCH-1', type: 'QCH' },
  { id: 'mod-qch2', name: '2#汽车衡', code: 'QCH-2', type: 'QCH' },
];

export const DEVICES: TransferDevice[] = [
  { id: 'mj-1', name: '南门门禁控制器', code: 'MJKZ-1', moduleId: 'mod-mj', type: 'MJKZ' },
  { id: 'xmq-1', name: '卸煤区1#摄像头', code: 'CAM-1', moduleId: 'mod-xmq', type: 'CAM' },
  { id: 'mcrk-1', name: '入口抓拍摄像头', code: 'CAM-1', moduleId: 'mod-mcrk', type: 'CAM' },

  { id: 'w1-plc', name: '无人小车PLC', code: 'PLC-1', moduleId: 'mod-wrxc1', type: 'PLC' },
  { id: 'w1-sl1', name: '1#红绿灯', code: 'SL-1', moduleId: 'mod-wrxc1', type: 'SL' },
  { id: 'w1-sl2', name: '2#红绿灯', code: 'SL-2', moduleId: 'mod-wrxc1', type: 'SL' },
  { id: 'w1-sl3', name: '3#红绿灯', code: 'SL-3', moduleId: 'mod-wrxc1', type: 'SL' },
  { id: 'w1-sl4', name: '4#红绿灯', code: 'SL-4', moduleId: 'mod-wrxc1', type: 'SL' },
  { id: 'w1-sl5', name: '5#红绿灯', code: 'SL-5', moduleId: 'mod-wrxc1', type: 'SL' },
  { id: 'w1-ab1', name: '1#广播', code: 'AB-1', moduleId: 'mod-wrxc1', type: 'AB' },
  { id: 'w1-ab2', name: '2#广播', code: 'AB-2', moduleId: 'mod-wrxc1', type: 'AB' },
  { id: 'w1-xcsj', name: '1号小车数据', code: 'XCSJ-1', moduleId: 'mod-wrxc1', type: 'XCSJ' },

  { id: 'w2-plc', name: '无人小车PLC', code: 'PLC-1', moduleId: 'mod-wrxc2', type: 'PLC' },
  { id: 'w2-sl1', name: '6#红绿灯', code: 'SL-1', moduleId: 'mod-wrxc2', type: 'SL' },
  { id: 'w2-sl2', name: '7#红绿灯', code: 'SL-2', moduleId: 'mod-wrxc2', type: 'SL' },
  { id: 'w2-ab1', name: '3#广播', code: 'AB-1', moduleId: 'mod-wrxc2', type: 'AB' },
  { id: 'w2-xcsj', name: '2号小车数据', code: 'XCSJ-1', moduleId: 'mod-wrxc2', type: 'XCSJ' },

  { id: 'qch1-db', name: '1#汽车衡地磅', code: 'DB-1', moduleId: 'mod-qch1', type: 'DB' },
  { id: 'qch2-db', name: '2#汽车衡地磅', code: 'DB-1', moduleId: 'mod-qch2', type: 'DB' },
];

export const INITIAL_REGIONS: Region[] = [
  {
    id: 'region-1',
    code: 1,
    name: '人行横道1',
    createdBy: '超级管理员',
    createdAt: '2026-11-18 09:20:31',
    updatedBy: '超级管理员',
    updatedAt: '2026-12-02 14:05:12',
    deviceIds: ['w1-sl1', 'w1-sl2', 'w1-ab1'],
  },
  {
    id: 'region-2',
    code: 2,
    name: '人行横道2',
    createdBy: '超级管理员',
    createdAt: '2026-11-18 09:24:07',
    updatedBy: '超级管理员',
    updatedAt: '2026-11-18 09:24:07',
    deviceIds: ['w1-sl3', 'w1-ab2'],
  },
  {
    id: 'region-3',
    code: 3,
    name: '北门横道',
    createdBy: '汪亚辉',
    createdAt: '2026-12-05 16:40:55',
    updatedBy: '汪亚辉',
    updatedAt: '2026-12-08 10:12:43',
    deviceIds: ['w2-sl1', 'w2-ab1'],
  },
];

export function getModule(moduleId: string): StationModule | undefined {
  return STATION_MODULES.find((m) => m.id === moduleId);
}

export function moduleName(moduleId: string): string {
  return getModule(moduleId)?.name ?? '-';
}

export function deviceFullCode(d: TransferDevice): string {
  return `${PLANT_CODE}:${getModule(d.moduleId)?.code ?? '-'}:${d.code}`;
}

/** 可关联区域的设备：无人小车模块（WRXC）下的信号灯（SL）、广播设备（AB） */
export function isRegionDevice(d: TransferDevice): boolean {
  return getModule(d.moduleId)?.type === 'WRXC' && (d.type === 'SL' || d.type === 'AB');
}

export const REGION_MODULES = STATION_MODULES.filter((m) => m.type === 'WRXC');
