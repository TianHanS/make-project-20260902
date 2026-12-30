/**
 * 车辆基本信息 · Mock 数据与办卡权限
 */

export type VehicleType = '自卸车' | '半挂车' | '厢式车' | '罐车';
export type ConfirmStatus = 'confirmed' | 'unconfirmed';
export type EnableStatus = 'enabled' | 'disabled';

export interface VehicleRecord {
  id: string;
  plate: string;
  vehicleType: VehicleType;
  ratedLoad: number;
  boxLength: number;
  boxWidth: number;
  wallThickness: number;
  tailgateLength: number;
  floorHeight: number;
  tensionRod: string;
  createdAt: string;
  /** 车辆卡号；空表示未绑卡 */
  cardNo: string;
  confirmStatus: ConfirmStatus;
  enableStatus: EnableStatus;
  isNew?: boolean;
}

export const VEHICLE_TYPE_OPTIONS: VehicleType[] = ['自卸车', '半挂车', '厢式车', '罐车'];

export const CONFIRM_OPTIONS = [
  { value: '', label: '全部' },
  { value: 'confirmed', label: '已确认' },
  { value: 'unconfirmed', label: '未确认' },
];

export const ENABLE_OPTIONS = [
  { value: '', label: '全部' },
  { value: 'enabled', label: '启用' },
  { value: 'disabled', label: '禁用' },
];

const STORAGE_KEY = 'vbi-vehicles-v1';
const PERM_KEY = 'vbi-card-op-enabled';

const seed: VehicleRecord[] = [
  {
    id: 'v1',
    plate: '湘C102002',
    vehicleType: '自卸车',
    ratedLoad: 49,
    boxLength: 5.6,
    boxWidth: 2.3,
    wallThickness: 0.006,
    tailgateLength: 0.8,
    floorHeight: 1.2,
    tensionRod: '有',
    createdAt: '2023-05-26 17:02:00',
    cardNo: '',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
    isNew: true,
  },
  {
    id: 'v2',
    plate: '蒙KM7789',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:25:00',
    cardNo: 'VC-KM7789',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v3',
    plate: '蒙K79965',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:24:00',
    cardNo: '',
    confirmStatus: 'unconfirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v4',
    plate: '蒙KM3356',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:22:00',
    cardNo: 'VC-KM3356',
    confirmStatus: 'confirmed',
    enableStatus: 'disabled',
  },
  {
    id: 'v5',
    plate: '蒙KE3751',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:21:00',
    cardNo: '',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v6',
    plate: '蒙KE3756',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:19:00',
    cardNo: 'VC-KE3756',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v7',
    plate: '蒙KE3761',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:18:00',
    cardNo: '',
    confirmStatus: 'confirmed',
    enableStatus: 'disabled',
  },
  {
    id: 'v8',
    plate: '蒙KE3765',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:16:00',
    cardNo: '',
    confirmStatus: 'unconfirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v9',
    plate: '蒙KE3767',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:15:00',
    cardNo: 'VC-KE3767',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v10',
    plate: '蒙KE3771',
    vehicleType: '半挂车',
    ratedLoad: 49,
    boxLength: 13,
    boxWidth: 2.55,
    wallThickness: 0.005,
    tailgateLength: 1.2,
    floorHeight: 1.5,
    tensionRod: '无',
    createdAt: '2023-05-26 16:13:00',
    cardNo: '',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v11',
    plate: '蒙KF8821',
    vehicleType: '自卸车',
    ratedLoad: 45,
    boxLength: 5.8,
    boxWidth: 2.4,
    wallThickness: 0.006,
    tailgateLength: 0.9,
    floorHeight: 1.25,
    tensionRod: '有',
    createdAt: '2023-05-25 11:08:00',
    cardNo: '',
    confirmStatus: 'confirmed',
    enableStatus: 'enabled',
  },
  {
    id: 'v12',
    plate: '晋C22890',
    vehicleType: '厢式车',
    ratedLoad: 32,
    boxLength: 9.6,
    boxWidth: 2.4,
    wallThickness: 0.004,
    tailgateLength: 0,
    floorHeight: 1.1,
    tensionRod: '无',
    createdAt: '2023-05-24 09:40:00',
    cardNo: 'VC-C22890',
    confirmStatus: 'confirmed',
    enableStatus: 'disabled',
  },
];

export function loadVehicles(): VehicleRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveVehicles(seed);
      return structuredClone(seed);
    }
    return JSON.parse(raw) as VehicleRecord[];
  } catch {
    return structuredClone(seed);
  }
}

export function saveVehicles(list: VehicleRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function readCardOpEnabled(): boolean {
  try {
    const v = localStorage.getItem(PERM_KEY);
    if (v == null) return true;
    return v === '1';
  } catch {
    return true;
  }
}

export function writeCardOpEnabled(on: boolean) {
  localStorage.setItem(PERM_KEY, on ? '1' : '0');
}

/** Mock 读卡：多数成功，偶发失败 */
export async function mockReadCard(): Promise<{ ok: true; cardNo: string } | { ok: false; reason: string }> {
  await new Promise((r) => window.setTimeout(r, 900));
  if (Math.random() < 0.12) {
    return { ok: false, reason: '未检测到卡片，请将卡片放置在读卡器上后重试' };
  }
  const n = Date.now().toString().slice(-6);
  return { ok: true, cardNo: `VC-${n}` };
}

/** Mock 绑定/解绑保存 */
export async function mockSaveCard(
  vehicleId: string,
  cardNo: string,
  list: VehicleRecord[],
): Promise<{ ok: true; list: VehicleRecord[] } | { ok: false; reason: string }> {
  await new Promise((r) => window.setTimeout(r, 700));
  if (Math.random() < 0.08) {
    return { ok: false, reason: '保存失败：卡务服务暂时不可用' };
  }
  // 卡号全局唯一（非空时）
  if (cardNo) {
    const clash = list.find((v) => v.id !== vehicleId && v.cardNo && v.cardNo === cardNo);
    if (clash) {
      return { ok: false, reason: `保存失败：卡号已被车辆 ${clash.plate} 占用` };
    }
  }
  const next = list.map((v) => (v.id === vehicleId ? { ...v, cardNo } : v));
  saveVehicles(next);
  return { ok: true, list: next };
}
