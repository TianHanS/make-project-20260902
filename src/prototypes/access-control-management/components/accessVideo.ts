import type { DeviceDomainData } from '../../video-device-management/data';
import { CAMERA_LIST, CURRENT_USER, formatNow, type AccessAddress } from '../data';

/** 把门禁点关联的摄像头组装成视频监控页面所需的数据（单分组，仅含关联摄像头） */
export function buildAccessDomainData(addr: AccessAddress): DeviceDomainData {
  const now = formatNow();
  const audit = {
    createdAt: now,
    createdBy: CURRENT_USER,
    updatedAt: now,
    updatedBy: CURRENT_USER,
  };
  const groupId = `acm-grp-${addr.id}`;
  return {
    groups: [
      {
        id: groupId,
        name: `${addr.location}（关联摄像头）`,
        parentId: null,
        sort: 1,
        remark: '',
        ...audit,
      },
    ],
    cameras: addr.boundCameras.map((b, idx) => {
      const meta = CAMERA_LIST.find((c) => c.id === b.cameraId);
      return {
        id: b.cameraId,
        name: b.cameraName,
        groupId,
        accessType: 'gb',
        deviceId: `34020000001320000${String(idx + 1).padStart(3, '0')}`,
        channelId: `34020000001310000${String(idx + 1).padStart(3, '0')}`,
        channelNo: String(idx + 1),
        host: '10.16.8.21',
        port: '554',
        username: 'admin',
        password: '',
        vendor: '海康威视',
        cameraType: meta?.kind ?? (b.cameraName.includes('球机') ? '球机' : '枪机'),
        sort: idx + 1,
        sn: meta?.code ?? `CAM-${idx + 1}`,
        mac: '',
        remark: '',
        ...audit,
      };
    }),
  };
}
