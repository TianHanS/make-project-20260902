/** 门禁管理模块（重构）· 数据模型与 mock 数据 */

export type ControlCommand = 'open' | 'keep_open' | 'close' | 'keep_close';

export type DoorState = 'open' | 'keep_open' | 'closed' | 'keep_closed' | 'unknown';

export const DOOR_STATE_LABEL: Record<DoorState, string> = {
  open: '已开门',
  keep_open: '保持常开',
  closed: '已关门',
  keep_closed: '保持关门',
  unknown: '无法获取状态',
};

export const CONTROL_COMMAND_OPTIONS: Array<{ value: ControlCommand; label: string }> = [
  { value: 'open', label: '开门' },
  { value: 'keep_open', label: '保持常开' },
  { value: 'close', label: '关门' },
  { value: 'keep_close', label: '保持关门' },
];

export const COMMAND_TO_DOOR_STATE: Record<ControlCommand, DoorState> = {
  open: 'open',
  keep_open: 'keep_open',
  close: 'closed',
  keep_close: 'keep_closed',
};

export interface BoundCameraItem {
  cameraId: string;
  cameraName: string;
  boundAt: string;
}

export interface AccessAddress {
  id: string;
  code: string;
  location: string;
  remoteControl: boolean;
  controlCommands: ControlCommand[];
  enabled: boolean;
  online: boolean;
  doorState: DoorState;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  boundCameras: BoundCameraItem[];
}

export interface AccessCard {
  id: string;
  cardNo: string;
  holderName: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface AccessUsageLog {
  id: string;
  addressId: string | null;
  addressCode: string;
  location: string;
  cardId: string | null;
  cardNo: string;
  holderName: string;
  description: string;
  operatedAt: string;
}

export interface CameraGroupNode {
  id: string;
  name: string;
  parentId: string | null;
}

export type CameraKind = '枪机' | '球机' | '全景';

export interface CameraItem {
  id: string;
  name: string;
  groupId: string;
  /** 摄像头种类 */
  kind: CameraKind;
  code: string;
  online: boolean;
}

export const CURRENT_USER = '超级管理员';

export function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export const CAMERA_GROUPS: CameraGroupNode[] = [
  { id: 'g-root', name: '燃料集控视频分组', parentId: null },
  { id: 'g-gate', name: '厂区出入口', parentId: 'g-root' },
  { id: 'g-floor11', name: '11楼办公及集控区', parentId: 'g-root' },
  { id: 'g-sample', name: '采制化区域', parentId: 'g-root' },
  { id: 'g-yard', name: '煤场与卸煤区', parentId: 'g-root' },
];

export const CAMERA_LIST: CameraItem[] = [
  { id: 'cam-1', name: '11楼过道3', groupId: 'g-floor11', kind: '枪机', code: 'CAM-11F-03', online: true },
  { id: 'cam-2', name: '11楼右进2门禁球机', groupId: 'g-floor11', kind: '球机', code: 'CAM-11F-02', online: true },
  { id: 'cam-3', name: '11楼左进4门禁枪机', groupId: 'g-floor11', kind: '枪机', code: 'CAM-11F-04', online: true },
  { id: 'cam-4', name: '11楼集控室北门', groupId: 'g-floor11', kind: '枪机', code: 'CAM-11F-05', online: true },
  { id: 'cam-5', name: '南门入厂通道枪机1', groupId: 'g-gate', kind: '枪机', code: 'CAM-SG-01', online: true },
  { id: 'cam-6', name: '北门出厂通道枪机2', groupId: 'g-gate', kind: '枪机', code: 'CAM-NG-02', online: true },
  { id: 'cam-7', name: '制样间东门全景', groupId: 'g-sample', kind: '全景', code: 'CAM-SP-01', online: true },
  { id: 'cam-8', name: '存样室门禁抓拍', groupId: 'g-sample', kind: '枪机', code: 'CAM-SP-02', online: false },
  { id: 'cam-9', name: '1#煤场值班室门口', groupId: 'g-yard', kind: '枪机', code: 'CAM-YD-01', online: true },
];

export const INITIAL_ADDRESSES: AccessAddress[] = [
  {
    id: 'addr-1',
    code: 'DAC_5',
    location: '化验室主入口',
    remoteControl: true,
    controlCommands: ['open', 'close'],
    enabled: true,
    online: true,
    doorState: 'closed',
    createdBy: '超级管理员',
    createdAt: '2026-04-27 15:47:49',
    updatedBy: '超级管理员',
    updatedAt: '2026-12-08 09:59:29',
    boundCameras: [
      { cameraId: 'cam-7', cameraName: '制样间东门全景', boundAt: '2026-12-08 10:12:00' },
    ],
  },
  {
    id: 'addr-2',
    code: 'DAC_4',
    location: '11楼左进4',
    remoteControl: true,
    controlCommands: ['open', 'keep_open', 'close'],
    enabled: true,
    online: true,
    doorState: 'keep_open',
    createdBy: '超级管理员',
    createdAt: '2026-01-08 09:48:33',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-08 16:43:57',
    boundCameras: [
      { cameraId: 'cam-3', cameraName: '11楼左进4门禁枪机', boundAt: '2026-03-10 14:20:00' },
    ],
  },
  {
    id: 'addr-3',
    code: 'DAC_3',
    location: '11楼左出3',
    remoteControl: false,
    controlCommands: [],
    enabled: true,
    online: false,
    doorState: 'keep_open',
    createdBy: '超级管理员',
    createdAt: '2026-01-08 09:48:12',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-08 16:44:02',
    boundCameras: [],
  },
  {
    id: 'addr-4',
    code: 'DAC_2',
    location: '11楼右进2',
    remoteControl: true,
    controlCommands: ['open', 'keep_open', 'close', 'keep_close'],
    enabled: true,
    online: true,
    doorState: 'open',
    createdBy: '超级管理员',
    createdAt: '2026-01-08 09:47:53',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-08 16:44:06',
    boundCameras: [
      { cameraId: 'cam-1', cameraName: '11楼过道3', boundAt: '2026-11-20 09:15:30' },
      { cameraId: 'cam-2', cameraName: '11楼右进2门禁球机', boundAt: '2026-10-12 16:05:11' },
    ],
  },
  {
    id: 'addr-5',
    code: 'DAC_1',
    location: '11楼右出1',
    remoteControl: false,
    controlCommands: [],
    enabled: true,
    online: true,
    doorState: 'unknown',
    createdBy: '超级管理员',
    createdAt: '2026-01-08 09:47:38',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-08 16:44:10',
    boundCameras: [],
  },
  {
    id: 'addr-6',
    code: 'DAC_SAMPLE_01',
    location: '存样室北门',
    remoteControl: true,
    controlCommands: ['open', 'keep_close'],
    enabled: true,
    online: true,
    doorState: 'keep_closed',
    createdBy: '汪亚辉',
    createdAt: '2025-10-22 11:16:04',
    updatedBy: '汪亚辉',
    updatedAt: '2025-10-22 11:17:03',
    boundCameras: [
      { cameraId: 'cam-8', cameraName: '存样室门禁抓拍', boundAt: '2025-10-23 08:30:00' },
    ],
  },
  {
    id: 'addr-7',
    code: 'DAC_GATE_S1',
    location: '南门集控通道',
    remoteControl: false,
    controlCommands: [],
    enabled: false,
    online: false,
    doorState: 'closed',
    createdBy: '超级管理员',
    createdAt: '2025-08-18 18:52:46',
    updatedBy: '超级管理员',
    updatedAt: '2025-08-20 17:25:52',
    boundCameras: [],
  },
];

export const INITIAL_CARDS: AccessCard[] = [
  {
    id: 'card-1',
    cardNo: '202609030001',
    holderName: '沈三',
    createdBy: '超级管理员',
    createdAt: '2026-09-03 14:58:37',
    updatedBy: '超级管理员',
    updatedAt: '2026-09-03 14:58:37',
  },
  {
    id: 'card-2',
    cardNo: '7337C654',
    holderName: '陈志强',
    createdBy: '超级管理员',
    createdAt: '2026-08-11 14:13:15',
    updatedBy: '超级管理员',
    updatedAt: '2026-08-11 14:13:15',
  },
  {
    id: 'card-3',
    cardNo: '2026042702',
    holderName: '王建国',
    createdBy: '超级管理员',
    createdAt: '2026-04-27 15:57:31',
    updatedBy: '超级管理员',
    updatedAt: '2026-04-27 15:57:31',
  },
  {
    id: 'card-4',
    cardNo: '2026042701',
    holderName: '刘敏',
    createdBy: '超级管理员',
    createdAt: '2026-04-27 15:38:31',
    updatedBy: '超级管理员',
    updatedAt: '2026-12-04 16:00:46',
  },
  {
    id: 'card-5',
    cardNo: '2026011302',
    holderName: '李四',
    createdBy: '超级管理员',
    createdAt: '2026-01-13 19:05:29',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-13 19:05:29',
  },
  {
    id: 'card-6',
    cardNo: '2026011301',
    holderName: '张三',
    createdBy: '超级管理员',
    createdAt: '2026-01-13 19:05:22',
    updatedBy: '超级管理员',
    updatedAt: '2026-01-13 19:05:22',
  },
  {
    id: 'card-7',
    cardNo: '123456789',
    holderName: '热通威运维',
    createdBy: '超级管理员',
    createdAt: '2025-08-20 14:44:36',
    updatedBy: '超级管理员',
    updatedAt: '2025-08-20 15:00:43',
  },
];

export const INITIAL_USAGE_LOGS: AccessUsageLog[] = [
  {
    id: 'log-1',
    addressId: 'addr-4',
    addressCode: 'DAC_2',
    location: '11楼右进2',
    cardId: 'card-1',
    cardNo: '202609030001',
    holderName: '沈三',
    description: '合法卡认证通过',
    operatedAt: '2026-12-09 11:24:18',
  },
  {
    id: 'log-2',
    addressId: 'addr-1',
    addressCode: 'DAC_5',
    location: '化验室主入口',
    cardId: 'card-4',
    cardNo: '2026042701',
    holderName: '刘敏',
    description: '合法卡认证通过',
    operatedAt: '2026-12-09 10:42:05',
  },
  {
    id: 'log-3',
    addressId: 'addr-6',
    addressCode: 'DAC_SAMPLE_01',
    location: '存样室北门',
    cardId: null,
    cardNo: '99812044',
    holderName: '未识别',
    description: '无效卡刷卡拒绝',
    operatedAt: '2026-12-09 09:51:33',
  },
  {
    id: 'log-4',
    addressId: null,
    addressCode: 'DAC_UNKNOWN_09',
    location: '未识别',
    cardId: null,
    cardNo: '7745A102',
    holderName: '未识别',
    description: '未匹配门禁点异常刷卡',
    operatedAt: '2026-12-08 18:16:40',
  },
  {
    id: 'log-5',
    addressId: 'addr-2',
    addressCode: 'DAC_4',
    location: '11楼左进4',
    cardId: 'card-6',
    cardNo: '2026011301',
    holderName: '张三',
    description: '合法卡认证通过',
    operatedAt: '2026-12-08 15:09:22',
  },
  {
    id: 'log-6',
    addressId: 'addr-4',
    addressCode: 'DAC_2',
    location: '11楼右进2',
    cardId: 'card-5',
    cardNo: '2026011302',
    holderName: '李四',
    description: '非授权时段刷卡失败',
    operatedAt: '2026-12-08 06:15:09',
  },
  {
    id: 'log-7',
    addressId: 'addr-5',
    addressCode: 'DAC_1',
    location: '11楼右出1',
    cardId: 'card-2',
    cardNo: '7337C654',
    holderName: '陈志强',
    description: '合法卡认证通过',
    operatedAt: '2026-12-07 17:38:51',
  },
];
