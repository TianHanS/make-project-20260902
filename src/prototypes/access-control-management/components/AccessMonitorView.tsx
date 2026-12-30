import React, { useMemo, useState } from 'react';
import { App, Button, Input, Modal, Pagination, Select, Spin, Switch } from 'antd';
import { Search, SlidersHorizontal, Video } from 'lucide-react';
import { MonitorPage } from '../../video-device-management/pages/MonitorPage';
import type { DeviceDomainData } from '../../video-device-management/data';
import '../../video-device-management/style.css';
import { buildAccessDomainData } from './accessVideo';
import {
  COMMAND_TO_DOOR_STATE,
  CONTROL_COMMAND_OPTIONS,
  CURRENT_USER,
  DOOR_STATE_LABEL,
  formatNow,
  type AccessAddress,
  type AccessUsageLog,
  type ControlCommand,
  type DoorState,
} from '../data';

const PAGE_SIZE = 20;

interface AccessMonitorViewProps {
  addresses: AccessAddress[];
  onUpdateDoorState: (addressId: string, nextState: DoorState) => void;
  onAppendUsageLog: (log: AccessUsageLog) => void;
}

export default function AccessMonitorView({
  addresses,
  onUpdateDoorState,
  onAppendUsageLog,
}: AccessMonitorViewProps) {
  const { message } = App.useApp();

  /* 配置项开关（PUBLIC 组） */
  const [netStateAble, setNetStateAble] = useState(true);
  const [doorStateAble, setDoorStateAble] = useState(true);

  /* 筛选与分页 */
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [nameQ, setNameQ] = useState('');
  const [page, setPage] = useState(1);

  /* 实时监控弹窗 */
  const [videoAddr, setVideoAddr] = useState<AccessAddress | null>(null);

  /* 远程控制弹窗 */
  const [ctrlAddr, setCtrlAddr] = useState<AccessAddress | null>(null);
  const [executingCmd, setExecutingCmd] = useState<ControlCommand | null>(null);

  const monitorDomainData = useMemo<DeviceDomainData | null>(
    () => (videoAddr ? buildAccessDomainData(videoAddr) : null),
    [videoAddr],
  );

  const enabledList = useMemo(() => {
    const q = nameQ.trim().toLowerCase();
    return addresses.filter((a) => {
      if (!a.enabled) return false;
      if (statusFilter === 'online' && !a.online) return false;
      if (statusFilter === 'offline' && a.online) return false;
      if (q && !a.location.toLowerCase().includes(q) && !a.code.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [addresses, statusFilter, nameQ]);

  const pageSafe = Math.min(page, Math.max(1, Math.ceil(enabledList.length / PAGE_SIZE)));
  const pageItems = enabledList.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  const openVideo = (addr: AccessAddress) => {
    if (!addr.boundCameras.length) {
      message.warning('门禁点未关联相关监控设备');
      return;
    }
    setVideoAddr(addr);
  };

  const openControl = (addr: AccessAddress) => {
    if (!addr.remoteControl || !addr.controlCommands.length) {
      message.warning('该门禁点未开启远程控制或未配置可用控制操作');
      return;
    }
    setCtrlAddr(addr);
  };

  const executeCommand = (cmd: ControlCommand) => {
    if (!ctrlAddr || executingCmd) return;
    const label = CONTROL_COMMAND_OPTIONS.find((o) => o.value === cmd)?.label ?? cmd;
    setExecutingCmd(cmd);

    window.setTimeout(() => {
      const ok = ctrlAddr.online;
      const now = formatNow();
      if (ok) {
        onUpdateDoorState(ctrlAddr.id, COMMAND_TO_DOOR_STATE[cmd]);
      }
      onAppendUsageLog({
        id: `log-ctrl-${Date.now()}`,
        addressId: ctrlAddr.id,
        addressCode: ctrlAddr.code,
        location: ctrlAddr.location,
        cardId: null,
        cardNo: '-',
        holderName: CURRENT_USER,
        description: `远程操作${label}${ok ? '' : '（设备离线，下发失败）'}`,
        operatedAt: now,
      });
      setExecutingCmd(null);
      if (ok) {
        message.success(`「${ctrlAddr.location}」远程操作${label}成功`);
        setCtrlAddr(null);
      } else {
        message.error(`「${ctrlAddr.location}」当前离线，远程操作${label}失败`);
      }
    }, 700);
  };

  return (
    <div className="acm-monitor-stage">
      <div className="acm-monitor-top">
        <div className="acm-monitor-title-wrap">
          <h1 className="acm-monitor-title">门禁监控</h1>
          <span className="acm-monitor-sub">已启用门禁点共 {enabledList.length} 个</span>
          <div className="acm-monitor-cfg-pills">
            <label className="acm-cfg-pill" title="PUBLIC.DOOR_NETSTATE_ABLE">
              <span>通信状态</span>
              <Switch size="small" checked={netStateAble} onChange={setNetStateAble} />
            </label>
            <label className="acm-cfg-pill" title="PUBLIC.DOOR_STATE_ABLE">
              <span>门禁状态</span>
              <Switch size="small" checked={doorStateAble} onChange={setDoorStateAble} />
            </label>
          </div>
        </div>

        <div className="acm-monitor-filters">
          <span className="acm-legend">
            <i className="acm-dot is-online" />
            在线
          </span>
          <span className="acm-legend">
            <i className="acm-dot is-offline" />
            离线
          </span>
          <Select
            className="acm-dark-select"
            popupClassName="acm-dark-dropdown"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'online', label: '在线' },
              { value: 'offline', label: '离线' },
            ]}
            style={{ width: 120 }}
          />
          <Input
            className="acm-dark-input"
            allowClear
            prefix={<Search size={14} />}
            placeholder="门禁名称"
            value={nameQ}
            onChange={(e) => {
              setNameQ(e.target.value);
              setPage(1);
            }}
            style={{ width: 190 }}
          />
        </div>
      </div>

      {pageItems.length ? (
        <div className="acm-monitor-grid">
          {pageItems.map((addr) => {
            const canControl = addr.remoteControl && addr.controlCommands.length > 0;
            return (
              <article key={addr.id} className="acm-door-card">
                <header className="acm-door-card-head">
                  <div className="acm-door-name-wrap">
                    <h3 className="acm-door-name" title={addr.location}>
                      {addr.location}
                    </h3>
                    <span className="acm-door-code">{addr.code}</span>
                  </div>
                  {netStateAble ? (
                    <span className="acm-door-net">
                      <i className={`acm-dot ${addr.online ? 'is-online' : 'is-offline'}`} />
                      {addr.online ? '在线' : '离线'}
                    </span>
                  ) : null}
                </header>

                <div className="acm-door-state">
                  {doorStateAble ? DOOR_STATE_LABEL[addr.doorState] : '—'}
                </div>

                <footer className="acm-door-foot">
                  <button
                    type="button"
                    className="acm-door-link"
                    onClick={() => openVideo(addr)}
                  >
                    <Video size={13} />
                    <span>实时监控</span>
                  </button>
                  <button
                    type="button"
                    className={`acm-door-link${canControl ? '' : ' is-muted'}`}
                    onClick={() => openControl(addr)}
                  >
                    <SlidersHorizontal size={13} />
                    <span>门禁控制</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="acm-monitor-empty">暂无符合条件的已启用门禁点</div>
      )}

      <div className="acm-monitor-pager">
        <Pagination
          current={pageSafe}
          pageSize={PAGE_SIZE}
          total={enabledList.length}
          showTotal={(t) => `共 ${t} 条`}
          onChange={(p) => setPage(p)}
        />
      </div>

      {/* 实时监控弹窗（复用视频监控页面，左树仅加载当前门禁关联摄像头） */}
      <Modal
        open={!!videoAddr}
        title={`视频监控 · ${videoAddr?.location ?? ''}（${videoAddr?.code ?? ''}）`}
        width="92vw"
        style={{ top: 24, maxWidth: 1320 }}
        onCancel={() => setVideoAddr(null)}
        footer={null}
        destroyOnClose
        className="acm-vdm-modal"
      >
        {videoAddr && monitorDomainData ? (
          <div className="acm-vdm-host">
            <MonitorPage key={videoAddr.id} data={monitorDomainData} />
          </div>
        ) : null}
      </Modal>

      {/* 门禁远程控制弹窗 */}
      <Modal
        open={!!ctrlAddr}
        title={`门禁控制 · ${ctrlAddr?.location ?? ''}（${ctrlAddr?.code ?? ''}）`}
        width={480}
        maskClosable={!executingCmd}
        closable={!executingCmd}
        onCancel={() => setCtrlAddr(null)}
        footer={
          <Button disabled={!!executingCmd} onClick={() => setCtrlAddr(null)}>
            关闭
          </Button>
        }
      >
        {ctrlAddr ? (
          <Spin spinning={!!executingCmd} tip="正在下发远程控制指令，请稍候...">
            <div className="acm-ctrl-panel">
              <div className="acm-ctrl-meta">
                <span>
                  通信状态：
                  <strong>{ctrlAddr.online ? '在线' : '离线'}</strong>
                </span>
                <span>
                  当前门禁状态：
                  <strong>{DOOR_STATE_LABEL[ctrlAddr.doorState]}</strong>
                </span>
              </div>
              <p className="acm-ctrl-tip">
                请选择要执行的远程控制操作（操作结果将自动记入门禁操作日志）：
              </p>
              <div className="acm-ctrl-grid">
                {ctrlAddr.controlCommands.map((cmd) => {
                  const opt = CONTROL_COMMAND_OPTIONS.find((o) => o.value === cmd);
                  return (
                    <Button
                      key={cmd}
                      type="primary"
                      size="large"
                      loading={executingCmd === cmd}
                      disabled={!!executingCmd && executingCmd !== cmd}
                      onClick={() => executeCommand(cmd)}
                    >
                      {opt?.label ?? cmd}
                    </Button>
                  );
                })}
              </div>
            </div>
          </Spin>
        ) : null}
      </Modal>
    </div>
  );
}
