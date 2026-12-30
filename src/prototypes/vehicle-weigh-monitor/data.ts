/** 汽车计量监控 · Mock 数据 */

export interface DemoUser {
  id: string;
  name: string;
  role: string;
  org: string;
  avatarText: string;
}

export interface WeighRecord {
  id: string;
  serialNo: string;
  plate: string;
  weight: number;
  weighAt: string;
  systemType: string;
  scaleCode: string;
  operator: string;
  supplier?: string;
  net?: number;
  gross?: number;
  tare?: number;
  heavyAt?: string;
  lightAt?: string;
}

export interface VehicleInbound {
  cardNo: string;
  serialNo: string;
  samplePos: string;
  cardPlate: string;
  cargoName: string;
  unloadArea: string;
}

export type ProcessTone = 'done' | 'current' | 'pending' | 'idle';

export interface ProcessStep {
  id: string;
  title: string;
  tone: ProcessTone;
}

export interface DeviceRunItem {
  id: string;
  label: string;
  online: boolean;
}

export interface DeviceInitItem {
  id: string;
  label: string;
  online: boolean;
}

export const DEMO_USER: DemoUser = {
  id: 'u-ops-01',
  name: '李计量',
  role: '计量员',
  org: '南门重磅岗',
  avatarText: '李',
};

export const DEFAULT_INBOUND: VehicleInbound = {
  cardNo: 'GF2501210001',
  serialNo: 'GF2501210001',
  samplePos: '1#机械采样机',
  cardPlate: '湘A111201',
  cargoName: '神混1',
  unloadArea: '#1 圆形煤场',
};

export const INITIAL_PROCESS: ProcessStep[] = [
  { id: 'p1', title: '识别车牌号码', tone: 'idle' },
  { id: 'p2', title: '判断车辆状态', tone: 'idle' },
  { id: 'p3', title: '判断车辆是否在衡', tone: 'idle' },
  { id: 'p4', title: '判断出红外是否遮挡', tone: 'idle' },
  { id: 'p5', title: '判断进红外是否遮挡', tone: 'current' },
  { id: 'p6', title: '振动检测', tone: 'pending' },
  { id: 'p7', title: '获取重量', tone: 'pending' },
  { id: 'p8', title: '超载检测', tone: 'pending' },
  { id: 'p9', title: '上传数据', tone: 'pending' },
  { id: 'p10', title: '打开进道闸', tone: 'pending' },
  { id: 'p11', title: '判断车辆是否下衡', tone: 'pending' },
];

export const INITIAL_RUN_DEVICES: DeviceRunItem[] = [
  { id: 'stable', label: '车辆稳定', online: true },
  { id: 'in-limit', label: '进限位装置', online: true },
  { id: 'out-limit', label: '出限位装置', online: false },
];

export const INITIAL_INIT_DEVICES: DeviceInitItem[] = [
  { id: 'java', label: 'Java工程', online: true },
  { id: 'meter', label: '重量仪表', online: true },
  { id: 'led', label: 'LED显示屏', online: true },
  { id: 'in-gate', label: '进道闸', online: true },
  { id: 'out-gate', label: '出道闸', online: false },
  { id: 'plate', label: '车牌识别', online: true },
  { id: 'voice', label: '语音播报', online: false },
];

export const INITIAL_LOGS = [
  { id: 'l1', time: '17:14:08', text: '系统初始化失败，请检查配置', level: 'error' as const },
  { id: 'l2', time: '17:14:05', text: '正在连接重量仪表…', level: 'info' as const },
  { id: 'l3', time: '17:13:58', text: '车牌识别服务已就绪', level: 'info' as const },
  { id: 'l4', time: '17:13:50', text: '进道闸通信正常', level: 'info' as const },
  { id: 'l5', time: '17:13:42', text: '出道闸通信超时', level: 'error' as const },
];

export const WEIGH_RECORDS: WeighRecord[] = [
  {
    id: 'r1',
    serialNo: 'JL202610280018',
    plate: '湘A111201',
    weight: 49.32,
    weighAt: '2026-10-28 16:52:11',
    systemType: '汽车衡',
    scaleCode: 'WBM-1',
    operator: '李计量',
    supplier: '国家能源销售',
    net: 49.32,
    gross: 63.1,
    tare: 13.78,
    heavyAt: '2026-10-28 16:52:11',
    lightAt: '2026-10-28 17:08:03',
  },
  {
    id: 'r2',
    serialNo: 'JL202610280017',
    plate: '蒙A90005',
    weight: 52.08,
    weighAt: '2026-10-28 16:40:22',
    systemType: '汽车衡',
    scaleCode: 'WBM-1',
    operator: '李计量',
    supplier: '大唐燃料',
    net: 52.08,
    gross: 65.9,
    tare: 13.82,
    heavyAt: '2026-10-28 16:40:22',
    lightAt: '2026-10-28 16:55:40',
  },
  {
    id: 'r3',
    serialNo: 'JL202610280016',
    plate: '桂A8T216',
    weight: 47.65,
    weighAt: '2026-10-28 16:21:05',
    systemType: '汽车衡',
    scaleCode: 'WBM-1',
    operator: '王岗',
    supplier: '华润电力燃料',
    net: 47.65,
    gross: 61.4,
    tare: 13.75,
    heavyAt: '2026-10-28 16:21:05',
    lightAt: '2026-10-28 16:36:18',
  },
  {
    id: 'r4',
    serialNo: 'JL202610280015',
    plate: '湘C92223',
    weight: 50.12,
    weighAt: '2026-10-28 15:58:33',
    systemType: '汽车衡',
    scaleCode: 'WBM-1',
    operator: '李计量',
    supplier: '中煤销售',
    net: 50.12,
    gross: 64.0,
    tare: 13.88,
    heavyAt: '2026-10-28 15:58:33',
    lightAt: '2026-10-28 16:12:09',
  },
  {
    id: 'r5',
    serialNo: 'JL202610280014',
    plate: '鲁B12876',
    weight: 48.9,
    weighAt: '2026-10-28 15:30:47',
    systemType: '汽车衡',
    scaleCode: 'WBM-2',
    operator: '王岗',
    supplier: '同煤集团',
    net: 48.9,
    gross: 62.7,
    tare: 13.8,
    heavyAt: '2026-10-28 15:30:47',
    lightAt: '2026-10-28 15:48:22',
  },
  {
    id: 'r6',
    serialNo: 'JL202610270088',
    plate: '豫E66201',
    weight: 51.2,
    weighAt: '2026-10-27 18:12:01',
    systemType: '汽车衡',
    scaleCode: 'WBM-1',
    operator: '李计量',
    supplier: '中煤销售',
    net: 51.2,
    gross: 65.0,
    tare: 13.8,
    heavyAt: '2026-10-27 18:12:01',
    lightAt: '2026-10-27 18:28:44',
  },
];

export function nowTime() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function formatWeight(n: number) {
  return n.toFixed(3);
}
