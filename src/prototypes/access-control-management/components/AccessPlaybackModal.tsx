import React, { useMemo } from 'react';
import { Drawer } from 'antd';
import { MonitorPage } from '../../video-device-management/pages/MonitorPage';
import '../../video-device-management/style.css';
import type { AccessAddress, AccessUsageLog } from '../data';
import { buildAccessDomainData } from './accessVideo';

/** 回放区间：操作时间前后各 30 秒 */
export const PLAYBACK_WINDOW_MS = 30 * 1000;

interface AccessPlaybackModalProps {
  log: AccessUsageLog | null;
  address: AccessAddress | null;
  onClose: () => void;
}

export default function AccessPlaybackModal({ log, address, onClose }: AccessPlaybackModalProps) {
  const domainData = useMemo(() => (address ? buildAccessDomainData(address) : null), [address]);

  const range = useMemo(() => {
    if (!log) return null;
    const at = new Date(log.operatedAt.replace(' ', 'T')).getTime();
    return { from: at - PLAYBACK_WINDOW_MS, to: at + PLAYBACK_WINDOW_MS };
  }, [log]);

  const open = !!log && !!address && !!domainData && !!range;

  return (
    <Drawer
      open={open}
      title={
        log && address
          ? `视频回放 · ${address.location}（${address.code}） · 操作时间 ${log.operatedAt}`
          : ''
      }
      width="min(1280px, 92vw)"
      onClose={onClose}
      destroyOnClose
      className="acm-vdm-drawer"
    >
      {open ? (
        <div className="acm-vdm-host is-drawer">
          <MonitorPage
            key={log!.id}
            data={domainData!}
            playbackOnly
            initialRange={range!}
            continuousRecord
            flatCameraList
          />
        </div>
      ) : null}
    </Drawer>
  );
}
