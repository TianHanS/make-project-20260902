export type Status = '未制样' | '已下发' | '制样中' | '已制样';
export type Transport = '汽车' | '火车';

export type Task = {
  id: string;
  planTime: string;
  transport: Transport;
  supplier: string;
  mine: string;
  finished: boolean;
  device?: string;
  preDry: boolean;
  status: Status;
  weight: number;
  manualUnload?: boolean;
  unreceived?: string;
  alarm?: string;
  unmixed?: number;
  dumped?: number;
  undumped?: number;
};

export type Device = {
  name: string;
  type: string;
  category: string;
  confirmed: boolean;
  normal: boolean;
};

export const today = '2026-12-28';
export const minWeight = 10;
export const preDryChoice = true;
export const statuses: Status[] = ['未制样', '已下发', '制样中', '已制样'];
export const transports: Transport[] = ['汽车', '火车'];

const auto = { type: '制样设备', category: '智能全自动制样系统', confirmed: true, normal: true };
export const devices: Device[] = [
  { name: '1#全自动制样机', ...auto },
  { name: '2#全自动制样机', ...auto },
  { name: '3#全自动制样机', ...auto, normal: false },
  { name: '人工制样间', type: '制样设备', category: '人工制样', confirmed: true, normal: true },
];

export const queryDevices = devices.filter(d => d.type === '制样设备' && d.category === '智能全自动制样系统' && d.confirmed);
export const assignDevices = queryDevices.filter(d => d.normal);

const base = { finished: true, preDry: false, status: '未制样' as Status, weight: 32.5 };

export const seed: Task[] = [
  { ...base, id: 'RC20261228011', planTime: today, transport: '火车', supplier: '鄂尔多斯煤炭运销', mine: '准格尔矿', finished: false, dumped: 54, undumped: 2 },
  { ...base, id: 'RC20261228010', planTime: today, transport: '汽车', supplier: '陕北煤业有限公司', mine: '榆林一矿', device: '1#全自动制样机', preDry: true },
  { ...base, id: 'RC20261228009', planTime: today, transport: '汽车', supplier: '晋北能源集团', mine: '大同矿区', unmixed: 1, device: '2#全自动制样机' },
  { ...base, id: 'RC20261228008', planTime: today, transport: '汽车', supplier: '宁东煤电供应', mine: '梅花井矿', alarm: '样桶M3D称重异常', device: '1#全自动制样机' },
  { ...base, id: 'RC20261228007', planTime: today, transport: '火车', supplier: '鄂尔多斯煤炭运销', mine: '东胜矿', unreceived: 'K7Q', device: '2#全自动制样机', dumped: 50, undumped: 0 },
  { ...base, id: 'RC20261228006', planTime: today, transport: '汽车', supplier: '陕北煤业有限公司', mine: '神木二矿', weight: 8.6, device: '1#全自动制样机' },
  { ...base, id: 'RC20261228005', planTime: today, transport: '汽车', supplier: '晋北能源集团', mine: '朔州矿区', manualUnload: true },
  { ...base, id: 'RC20261228004', planTime: today, transport: '汽车', supplier: '宁东煤电供应', mine: '羊场湾矿', device: '2#全自动制样机', status: '已下发' },
  { ...base, id: 'RC20261228003', planTime: today, transport: '火车', supplier: '鄂尔多斯煤炭运销', mine: '准格尔矿', device: '1#全自动制样机', status: '制样中', dumped: 52, undumped: 0 },
  { ...base, id: 'RC20261228002', planTime: today, transport: '汽车', supplier: '陕北煤业有限公司', mine: '榆林一矿', device: '2#全自动制样机', preDry: true, status: '已制样' },
  { ...base, id: 'RC20261228001', planTime: today, transport: '火车', supplier: '晋北能源集团', mine: '大同矿区', device: '1#全自动制样机', status: '已制样', dumped: 56, undumped: 0 },
  { ...base, id: 'RC20261227008', planTime: '2026-12-27', transport: '汽车', supplier: '宁东煤电供应', mine: '羊场湾矿', device: '2#全自动制样机', status: '已制样' },
  { ...base, id: 'RC20261227007', planTime: '2026-12-27', transport: '火车', supplier: '晋北能源集团', mine: '朔州矿区', device: '1#全自动制样机', status: '已制样', dumped: 56, undumped: 0 },
];

export function dispatchError(task: Task): string | undefined {
  if (task.weight <= minWeight) return '煤量重量不足，不能制样！';
  if (task.unreceived) return `样桶${task.unreceived}待送样，不能下发制样任务`;
  if (task.alarm) return `${task.alarm}，报警尚未解除，不能下发制样任务`;
  if (task.unmixed) return `剩余${task.unmixed}罐未合样，不能下发制样任务`;
  return undefined;
}
