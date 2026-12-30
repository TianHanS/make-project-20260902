/**
 * 单个入厂点：标题行（名称左 / 采样排队右）· 左设备监测 · 中运行日志 · 右入厂登记记录
 */
import React, { useEffect, useMemo, useState } from 'react';
import VideoMonitor from './VideoMonitor';
import SampleQueueBar from './SampleQueueBar';
import { Modal, Popconfirm, Segmented, Switch, Tag, Tooltip, message } from './ui';
import {
  CONTROL_REASON_MAX,
  LOG_KIND_LABEL,
  NO_CONTROL_TIP,
  gateDeviceStatus,
  hasControlPermission,
  type ControlAction,
  type ControlConfirmPayload,
  type EntryRecord,
  type GatePoint,
  type LogLevel,
  type RunLog,
  type SamplerQueueStat,
} from '../data';

function DeviceDot({ label, online }: { label: string; online: boolean }) {
  return (
    <span className="aem-device-dot">
      <i className={`aem-dot ${online ? 'on' : 'off'}`} aria-hidden />
      <span>{label}</span>
    </span>
  );
}

export default function GatePointCard({
  gate,
  logs,
  records,
  queues,
  queueRefreshAt,
  queueRefreshing,
  clock,
  onToggleService,
  onControlAction,
  onRefreshQueue,
}: {
  gate: GatePoint;
  logs: RunLog[];
  records: EntryRecord[];
  queues: SamplerQueueStat[];
  queueRefreshAt: string;
  queueRefreshing?: boolean;
  clock: string;
  onToggleService: (next: boolean) => void;
  onControlAction: (action: ControlAction, payload: ControlConfirmPayload) => void;
  onRefreshQueue: () => void;
}) {
  const [logFilter, setLogFilter] = useState<'all' | LogLevel>('all');
  const [serviceConfirmOpen, setServiceConfirmOpen] = useState(false);
  const [pendingEnabled, setPendingEnabled] = useState<boolean | null>(null);

  /** 仅二次确认（无原因） */
  const [simpleConfirmOpen, setSimpleConfirmOpen] = useState(false);
  /** 必须录入控制原因 → Modal */
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [pendingControl, setPendingControl] = useState<ControlAction | null>(null);
  const [controlReason, setControlReason] = useState('');

  const pointStatus = gateDeviceStatus(gate);
  const canControl = hasControlPermission(gate);
  const deviceOffline = gate.recognizer === 'offline';
  const controlDisabled = !canControl || deviceOffline;
  const serviceDisabled = !canControl;

  const controlDisableTip = !canControl
    ? NO_CONTROL_TIP
    : deviceOffline
      ? '设备离线，暂不可下发控制'
      : '';

  const filteredLogs = useMemo(
    () => (logFilter === 'all' ? logs : logs.filter((item) => item.level === logFilter)),
    [logs, logFilter],
  );

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => b.enterAt.localeCompare(a.enterAt)),
    [records],
  );

  const pendingAction = pendingEnabled ? '启用' : '停用';
  const confirmTitle = `${pendingAction}自动入厂登记服务`;
  const confirmDesc = pendingEnabled
    ? `确认启用「${gate.name}」？启用后将恢复车号识别与自动登记，并仅拉取启用后的新日志与登记记录。`
    : `确认停用「${gate.name}」？停用后该点不再自动识别登记，运行日志与入厂登记记录将清空隐藏。`;

  useEffect(() => {
    if (!reasonModalOpen) return;
    setControlReason('');
  }, [reasonModalOpen]);

  const handleSwitchChange = (checked: boolean) => {
    if (serviceDisabled) return;
    setReasonModalOpen(false);
    setSimpleConfirmOpen(false);
    setPendingControl(null);
    setPendingEnabled(checked);
    setServiceConfirmOpen(true);
  };

  const executeControl = (action: ControlAction, payload: ControlConfirmPayload) => {
    onControlAction(action, payload);
  };

  const handleControlClick = (action: ControlAction) => {
    if (controlDisabled) return;
    setServiceConfirmOpen(false);
    setPendingEnabled(null);
    setPendingControl(action);

    if (action.requireReason) {
      setSimpleConfirmOpen(false);
      setReasonModalOpen(true);
      return;
    }
    if (action.requireConfirm) {
      setReasonModalOpen(false);
      setSimpleConfirmOpen(true);
      return;
    }
    executeControl(action, { reason: '' });
    setPendingControl(null);
  };

  const handleServiceConfirm = () => {
    if (pendingEnabled !== null) onToggleService(pendingEnabled);
    setServiceConfirmOpen(false);
    setPendingEnabled(null);
  };

  const handleServiceCancel = () => {
    setServiceConfirmOpen(false);
    setPendingEnabled(null);
  };

  const handleSimpleConfirm = () => {
    if (pendingControl) executeControl(pendingControl, { reason: '' });
    setSimpleConfirmOpen(false);
    setPendingControl(null);
  };

  const handleSimpleCancel = () => {
    setSimpleConfirmOpen(false);
    setPendingControl(null);
  };

  const handleReasonCancel = () => {
    setReasonModalOpen(false);
    setPendingControl(null);
    setControlReason('');
  };

  const handleReasonOk = () => {
    if (!pendingControl) return;
    const reason = controlReason.trim();
    if (!reason) {
      message.error('请填写控制原因');
      return;
    }
    if (reason.length > CONTROL_REASON_MAX) {
      message.error(`控制原因不能超过 ${CONTROL_REASON_MAX} 个字符`);
      return;
    }
    executeControl(pendingControl, { reason });
    handleReasonCancel();
  };

  const reasonLen = controlReason.length;
  const reasonOkDisabled = !controlReason.trim() || reasonLen > CONTROL_REASON_MAX;

  return (
    <section className="aem-gate">
      <div className="aem-gate-title-row">
        <div className="aem-gate-title-left">
          <span className="aem-gate-ico" aria-hidden>
            <svg viewBox="0 0 20 20" width="16" height="16">
              <path
                fill="currentColor"
                d="M10 2.2c-3.1 0-5.6 2.4-5.6 5.4 0 3.6 4.4 8.9 5.2 9.8.2.2.6.2.8 0 .8-.9 5.2-6.2 5.2-9.8 0-3-2.5-5.4-5.6-5.4Zm0 7.4a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"
              />
            </svg>
          </span>
          <div className="aem-gate-title">{gate.name}</div>
          {!canControl ? (
            <span className="aem-gate-perm-tag" title={NO_CONTROL_TIP}>
              无控制权限
            </span>
          ) : null}
        </div>
        <SampleQueueBar
          queues={queues}
          lastRefreshAt={queueRefreshAt}
          refreshing={queueRefreshing}
          onRefresh={onRefreshQueue}
        />
      </div>

      <div className="aem-gate-bd">
        <div className="aem-col aem-col-device">
          <h3 className="aem-col-title">设备监测</h3>
          <div className="aem-device-toolbar">
            <div className="aem-device-status">
              <DeviceDot label="车号识别" online={gate.recognizer === 'online'} />
              <DeviceDot label="LED" online={gate.led === 'online'} />
            </div>
            {gate.controlActions.length > 0 ? (
              <div className="aem-control-ops" aria-label="控制操作">
                {gate.controlActions.map((action) => {
                  const showSimple =
                    simpleConfirmOpen && pendingControl?.id === action.id && !action.requireReason;
                  return (
                    <Popconfirm
                      key={action.id}
                      open={showSimple}
                      title={`确认${action.label}`}
                      description={`将向「${gate.name}」下发「${action.label}」指令，请确认现场安全后再执行。`}
                      okText={`确认${action.label}`}
                      cancelText="取消"
                      danger={action.kind === 'lower'}
                      onConfirm={handleSimpleConfirm}
                      onCancel={handleSimpleCancel}
                    >
                      <Tooltip title={controlDisableTip} disabled={controlDisabled}>
                        <button
                          type="button"
                          className={`aem-btn aem-control-btn aem-control-btn-${action.kind}`}
                          disabled={controlDisabled}
                          onClick={() => handleControlClick(action)}
                        >
                          {action.label}
                        </button>
                      </Tooltip>
                    </Popconfirm>
                  );
                })}
              </div>
            ) : null}
          </div>
          <div className="aem-col-subtitle">车号识别实时监控</div>
          <div className="aem-monitor-stack">
            <VideoMonitor
              cameraName={gate.cameraName}
              clock={clock}
              plate={gate.currentPlate}
              deviceStatus={pointStatus}
              serviceEnabled={gate.serviceEnabled}
            />
            <div className={`aem-led ${gate.led === 'offline' ? 'off' : ''}`} title={gate.ledText}>
              <span className="aem-led-label">LED</span>
              <span className="aem-led-text">{gate.ledText}</span>
            </div>
          </div>
        </div>

        <div className="aem-col aem-col-logs">
          <div className="aem-col-head">
            <h3 className="aem-col-title">运行日志</h3>
            <div className="aem-service-row">
              <span className="aem-service-label">自动入厂</span>
              <Popconfirm
                open={serviceConfirmOpen && pendingEnabled !== null}
                title={confirmTitle}
                description={confirmDesc}
                okText={`确认${pendingAction}`}
                cancelText="取消"
                danger={!pendingEnabled}
                onConfirm={handleServiceConfirm}
                onCancel={handleServiceCancel}
              >
                <Tooltip title={NO_CONTROL_TIP} disabled={serviceDisabled}>
                  <span>
                    <Switch
                      checked={gate.serviceEnabled}
                      checkedChildren="启用"
                      unCheckedChildren="停用"
                      disabled={serviceDisabled}
                      onChange={handleSwitchChange}
                    />
                  </span>
                </Tooltip>
              </Popconfirm>
            </div>
          </div>
          {gate.serviceEnabled ? (
            <>
              <div className="aem-log-filter">
                <Segmented
                  size="small"
                  value={logFilter}
                  onChange={setLogFilter}
                  options={[
                    { label: '全部', value: 'all' },
                    { label: '正常', value: 'normal' },
                    { label: '异常', value: 'exception' },
                  ]}
                />
              </div>
              <div className="aem-col-scroll aem-logs">
                {filteredLogs.length === 0 ? (
                  <div className="aem-log aem-log-empty">暂无启用后的运行日志</div>
                ) : (
                  filteredLogs.map((item) => (
                    <div key={item.id} className={`aem-log ${item.level}`}>
                      <span className="time">{item.time.slice(11)}</span>
                      <Tag
                        color={
                          item.level === 'exception'
                            ? 'error'
                            : item.kind === 'inspect'
                              ? 'warning'
                              : 'default'
                        }
                      >
                        {LOG_KIND_LABEL[item.kind]}
                      </Tag>
                      <span className="msg">{item.message}</span>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="aem-panel-cleared">服务已停用，运行日志已清空隐藏</div>
          )}
        </div>

        <div className="aem-col aem-col-records">
          <h3 className="aem-col-title">入厂登记记录</h3>
          {gate.serviceEnabled ? (
            <>
              <p className="aem-col-desc">本入厂点按入厂时间逆序 · 仅展示启用后新记录</p>
              <div className="aem-records-wrap">
                <div className="aem-table-scroll">
                  <table className="aem-table">
                    <thead>
                      <tr>
                        <th style={{ width: 96 }}>车牌号</th>
                        <th style={{ width: 148 }}>入厂时间</th>
                        <th>采样位</th>
                        <th>过衡位</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedRecords.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="aem-table-empty">
                            暂无启用后的入厂登记记录
                          </td>
                        </tr>
                      ) : (
                        sortedRecords.map((row) => (
                          <tr key={row.id}>
                            <td>{row.plate}</td>
                            <td>{row.enterAt}</td>
                            <td className="aem-ellipsis" title={row.samplePos}>
                              {row.samplePos}
                            </td>
                            <td className="aem-ellipsis" title={row.weighPos}>
                              {row.weighPos}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="aem-col-desc">本入厂点按入厂时间逆序</p>
              <div className="aem-panel-cleared">服务已停用，入厂登记记录已清空隐藏</div>
            </>
          )}
        </div>
      </div>

      <Modal
        open={reasonModalOpen}
        title={`确认${pendingControl?.label ?? '控制'} · ${gate.name}`}
        okText="确认下发"
        cancelText="取消"
        okDisabled={reasonOkDisabled}
        onOk={handleReasonOk}
        onCancel={handleReasonCancel}
      >
        <div className="aem-dispatch-form">
          <p className="aem-control-confirm-desc">
            将向「{gate.name}」下发「{pendingControl?.label}」
            {pendingControl?.pointCode ? `（${pendingControl.pointCode}）` : ''}
            ，请填写控制原因后确认。
          </p>
          <label className="aem-dispatch-field">
            <span className="aem-dispatch-label">
              <em>*</em>控制原因
            </span>
            <div className="aem-dispatch-textarea-wrap">
              <textarea
                className="aem-textarea"
                value={controlReason}
                placeholder="请输入控制原因"
                rows={4}
                maxLength={CONTROL_REASON_MAX}
                onChange={(e) =>
                  setControlReason(e.target.value.slice(0, CONTROL_REASON_MAX))
                }
              />
              <span
                className={`aem-dispatch-count${reasonLen >= CONTROL_REASON_MAX ? ' is-full' : ''}`}
              >
                {reasonLen}/{CONTROL_REASON_MAX}
              </span>
            </div>
          </label>
        </div>
      </Modal>
    </section>
  );
}
