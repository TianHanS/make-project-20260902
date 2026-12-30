/**
 * @name 汽车计量监控客户端
 *
 * 浅色值守主界面 + 记录查询；侧栏顶用户浮窗登出
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './style.css';
import {
  DEFAULT_INBOUND,
  DEMO_USER,
  INITIAL_INIT_DEVICES,
  INITIAL_LOGS,
  INITIAL_PROCESS,
  INITIAL_RUN_DEVICES,
  WEIGH_RECORDS,
  formatWeight,
  nowTime,
  type DeviceInitItem,
  type DeviceRunItem,
  type ProcessStep,
  type VehicleInbound,
  type WeighRecord,
} from './data';

type NavKey = 'home' | 'query';
type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' };

let toastSeq = 0;

const Component: React.FC = () => {
  const [nav, setNav] = useState<NavKey>('home');
  const [loggedIn, setLoggedIn] = useState(true);
  const [userPop, setUserPop] = useState(false);
  const userRef = useRef<HTMLButtonElement>(null);

  const [weight, setWeight] = useState(332.123);
  const [plate, setPlate] = useState('湘A111201');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [autoMode, setAutoMode] = useState(true);
  const [systemOn, setSystemOn] = useState(true);
  const [inGateOpen, setInGateOpen] = useState(false);
  const [outGateOpen, setOutGateOpen] = useState(false);
  const [inbound, setInbound] = useState<VehicleInbound>(DEFAULT_INBOUND);
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [runDevices, setRunDevices] = useState<DeviceRunItem[]>(INITIAL_RUN_DEVICES);
  const [initDevices, setInitDevices] = useState<DeviceInitItem[]>(INITIAL_INIT_DEVICES);
  const [process, setProcess] = useState<ProcessStep[]>(INITIAL_PROCESS);
  const [records] = useState<WeighRecord[]>(WEIGH_RECORDS);
  const [homePage, setHomePage] = useState(1);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sessionTick, setSessionTick] = useState(0);

  const [qPlate, setQPlate] = useState('');
  const [qSerial, setQSerial] = useState('');
  const [qStart, setQStart] = useState('2026-10-01');
  const [qEnd, setQEnd] = useState('2026-10-28');
  const [qApplied, setQApplied] = useState({ plate: '', serial: '', start: '', end: '' });
  const [qPage, setQPage] = useState(1);

  const pushToast = (text: string, kind: Toast['kind'] = 'info') => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev, { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  };

  const pushLog = (text: string, level: 'info' | 'error' = 'info') => {
    setLogs((prev) => [{ id: `l-${Date.now()}`, time: nowTime(), text, level }, ...prev].slice(0, 40));
  };

  useEffect(() => {
    if (!loggedIn || !systemOn) return;
    const t = window.setInterval(() => {
      setWeight((w) => {
        const delta = (Math.random() - 0.5) * 0.04;
        return Math.max(0, Number((w + delta).toFixed(3)));
      });
    }, 1200);
    return () => window.clearInterval(t);
  }, [loggedIn, systemOn]);

  useEffect(() => {
    if (!loggedIn) return;
    const t = window.setInterval(() => {
      setSessionTick((n) => n + 1);
    }, 30000);
    return () => window.clearInterval(t);
  }, [loggedIn]);

  useEffect(() => {
    if (!userPop) return;
    const onDoc = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserPop(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [userPop]);

  const syncGateDevices = (inOpen: boolean, outOpen: boolean) => {
    setInitDevices((prev) =>
      prev.map((d) => {
        if (d.id === 'in-gate') return { ...d, online: true };
        if (d.id === 'out-gate') return { ...d, online: outOpen || inOpen ? d.online : d.online };
        return d;
      }),
    );
    setRunDevices((prev) =>
      prev.map((d) => {
        if (d.id === 'in-limit') return { ...d, online: !inOpen };
        if (d.id === 'out-limit') return { ...d, online: !outOpen };
        return d;
      }),
    );
  };

  const advanceProcessTo = (currentId: string) => {
    setProcess((prev) => {
      const idx = prev.findIndex((p) => p.id === currentId);
      return prev.map((p, i) => {
        if (i < idx) return { ...p, tone: 'done' };
        if (i === idx) return { ...p, tone: 'current' };
        return { ...p, tone: 'pending' };
      });
    });
  };

  const sendPlate = () => {
    const p = plate.trim();
    if (!p) {
      pushToast('请输入车牌号', 'err');
      return;
    }
    setInbound((prev) => ({ ...prev, cardPlate: p }));
    pushLog(`发送车牌号 ${p}（方向：${direction === 'in' ? '进' : '出'}）`);
    pushToast('车牌号已发送', 'ok');
    advanceProcessTo('p2');
    window.setTimeout(() => advanceProcessTo('p5'), 800);
  };

  const homeRecords = useMemo(() => {
    const size = 5;
    const start = (homePage - 1) * size;
    return records.slice(start, start + size);
  }, [records, homePage]);
  const homePages = Math.max(1, Math.ceil(records.length / 5));

  const queryRows = useMemo(() => {
    return records.filter((r) => {
      const plateKey = qApplied.plate.trim().toUpperCase();
      if (plateKey && !r.plate.toUpperCase().includes(plateKey)) return false;
      if (qApplied.serial && !r.serialNo.includes(qApplied.serial.trim())) return false;
      const day = (r.heavyAt || r.weighAt).slice(0, 10);
      if (qApplied.start && day < qApplied.start) return false;
      if (qApplied.end && day > qApplied.end) return false;
      return true;
    });
  }, [records, qApplied]);

  const queryPageSize = 8;
  const queryPageRows = useMemo(() => {
    const start = (qPage - 1) * queryPageSize;
    return queryRows.slice(start, start + queryPageSize);
  }, [queryRows, qPage]);
  const queryPages = Math.max(1, Math.ceil(queryRows.length / queryPageSize));

  if (!loggedIn) {
    return (
      <div className="vwm-root">
        <div className="vwm-logout-gate">
          <div className="vwm-logout-card">
            <h2>已登出</h2>
            <p>会话已结束。演示环境可重新进入继续值守。</p>
            <button
              type="button"
              className="vwm-btn vwm-btn-primary"
              onClick={() => {
                setLoggedIn(true);
                setNav('home');
                pushLog('用户重新进入客户端');
              }}
            >
              重新进入
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vwm-root">
      <aside className="vwm-side">
        <button
          ref={userRef}
          type="button"
          className="vwm-user-trigger"
          onClick={() => setUserPop((v) => !v)}
          aria-expanded={userPop}
        >
          <span className="vwm-avatar" aria-hidden>
            {DEMO_USER.avatarText}
          </span>
          <span className="vwm-user-name">{DEMO_USER.name}</span>
          {userPop ? (
            <div className="vwm-user-pop" role="dialog" aria-label="用户信息">
              <h4>{DEMO_USER.name}</h4>
              <p>角色：{DEMO_USER.role}</p>
              <p>岗位：{DEMO_USER.org}</p>
              <p>账号：{DEMO_USER.id}</p>
              <p>会话：保持中（已续期 {sessionTick} 次）</p>
              <div className="vwm-user-pop-actions">
                <button
                  type="button"
                  className="vwm-btn vwm-btn-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    setUserPop(false);
                    setLoggedIn(false);
                  }}
                >
                  登出
                </button>
              </div>
            </div>
          ) : null}
        </button>

        <nav className="vwm-nav" aria-label="功能导航">
          <button
            type="button"
            className={`vwm-nav-item${nav === 'home' ? ' is-active' : ''}`}
            onClick={() => setNav('home')}
          >
            <span className="vwm-nav-ico" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
              </svg>
            </span>
            主界面
          </button>
          <button
            type="button"
            className={`vwm-nav-item${nav === 'query' ? ' is-active' : ''}`}
            onClick={() => setNav('query')}
          >
            <span className="vwm-nav-ico" aria-hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h10" />
              </svg>
            </span>
            记录查询
          </button>
        </nav>
        <div className="vwm-side-foot">WBM · MONITOR</div>
      </aside>

      <main className="vwm-main">
        {nav === 'home' ? (
          <div className="vwm-home">
            <section className="vwm-panel vwm-cell-weight">
              <div className="vwm-panel-hd">计量读数及控制面板</div>
              <div className="vwm-panel-bd">
                <div className="vwm-weight-board">
                  <div className="vwm-lcd" aria-live="polite">
                    <div className="vwm-scale-meta">磅号 · 重磅 SCALE</div>
                    <div className="vwm-weight-num">
                      {formatWeight(weight)}
                      <span className="vwm-weight-unit">t</span>
                    </div>
                  </div>
                  <div className="vwm-plate-box">
                    <input
                      className="vwm-plate-input"
                      value={plate}
                      onChange={(e) => setPlate(e.target.value.toUpperCase())}
                      aria-label="车牌号"
                    />
                    <div className="vwm-plate-row">
                      <label className="vwm-radio">
                        <input
                          type="radio"
                          name="dir"
                          checked={direction === 'in'}
                          onChange={() => setDirection('in')}
                        />
                        进
                      </label>
                      <label className="vwm-radio">
                        <input
                          type="radio"
                          name="dir"
                          checked={direction === 'out'}
                          onChange={() => setDirection('out')}
                        />
                        出
                      </label>
                      <button type="button" className="vwm-btn vwm-btn-primary" onClick={sendPlate}>
                        发送车牌号
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-control">
              <div className="vwm-panel-hd">控制操作面板</div>
              <div className="vwm-panel-bd">
                <div className="vwm-ctrl-grid">
                  <div className="vwm-ctrl-pair">
                    <button
                      type="button"
                      className={autoMode ? 'is-on' : ''}
                      onClick={() => {
                        setAutoMode(true);
                        pushLog('切换为自动模式');
                      }}
                    >
                      自动模式
                    </button>
                    <button
                      type="button"
                      className={!autoMode ? 'is-on' : ''}
                      onClick={() => {
                        setAutoMode(false);
                        pushLog('切换为手动模式');
                      }}
                    >
                      手动模式
                    </button>
                  </div>
                  <div className="vwm-ctrl-pair">
                    <button
                      type="button"
                      className={systemOn ? 'is-on' : ''}
                      onClick={() => {
                        setSystemOn(true);
                        pushLog('系统启动');
                        pushToast('系统已启动', 'ok');
                      }}
                    >
                      系统启动
                    </button>
                    <button
                      type="button"
                      className={!systemOn ? 'is-danger-on' : ''}
                      onClick={() => {
                        setSystemOn(false);
                        pushLog('系统停止', 'error');
                        pushToast('系统已停止', 'err');
                      }}
                    >
                      系统停止
                    </button>
                  </div>
                  <div className="vwm-ctrl-pair">
                    <button
                      type="button"
                      className={inGateOpen ? 'is-on' : ''}
                      onClick={() => {
                        setInGateOpen(true);
                        syncGateDevices(true, outGateOpen);
                        pushLog('进道闸开');
                        advanceProcessTo('p10');
                      }}
                    >
                      进道闸开
                    </button>
                    <button
                      type="button"
                      className={!inGateOpen ? 'is-danger-on' : ''}
                      onClick={() => {
                        setInGateOpen(false);
                        syncGateDevices(false, outGateOpen);
                        pushLog('进道闸关');
                      }}
                    >
                      进道闸关
                    </button>
                  </div>
                  <div className="vwm-ctrl-pair">
                    <button
                      type="button"
                      className={outGateOpen ? 'is-on' : ''}
                      onClick={() => {
                        setOutGateOpen(true);
                        setInitDevices((prev) =>
                          prev.map((d) => (d.id === 'out-gate' ? { ...d, online: true } : d)),
                        );
                        pushLog('出道闸开');
                      }}
                    >
                      出道闸开
                    </button>
                    <button
                      type="button"
                      className={!outGateOpen ? 'is-danger-on' : ''}
                      onClick={() => {
                        setOutGateOpen(false);
                        pushLog('出道闸关');
                      }}
                    >
                      出道闸关
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-log">
              <div className="vwm-panel-hd">运行实时信息</div>
              <div className="vwm-panel-bd">
                <ul className="vwm-log-list">
                  {logs.map((l) => (
                    <li key={l.id} className={l.level === 'error' ? 'is-error' : ''}>
                      {l.time} {l.text}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-inbound">
              <div className="vwm-panel-hd">车辆入厂信息</div>
              <div className="vwm-panel-bd">
                <dl className="vwm-inbound-grid">
                  <dt>IC/ID卡号</dt>
                  <dd>{inbound.cardNo}</dd>
                  <dt>流水号</dt>
                  <dd>{inbound.serialNo}</dd>
                  <dt>采样位</dt>
                  <dd>{inbound.samplePos}</dd>
                  <dt>卡车牌号</dt>
                  <dd>{inbound.cardPlate}</dd>
                  <dt>货名</dt>
                  <dd>{inbound.cargoName}</dd>
                  <dt>卸货区</dt>
                  <dd>{inbound.unloadArea}</dd>
                </dl>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-device">
              <div className="vwm-panel-hd">设备状态</div>
              <div className="vwm-panel-bd">
                <div className="vwm-device-block">
                  <p className="vwm-device-sub">设备运行状态</p>
                  <div className="vwm-device-list">
                    {runDevices.map((d) => (
                      <div key={d.id} className="vwm-device-row">
                        <span className={`vwm-dot${d.online ? ' is-on' : ' is-off'}`} />
                        {d.label}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="vwm-device-block">
                  <p className="vwm-device-sub">在线状态（设备初始化）</p>
                  <div className="vwm-device-list">
                    {initDevices.map((d) => (
                      <div key={d.id} className="vwm-device-row">
                        <span className={`vwm-dot${d.online ? ' is-on' : ' is-off'}`} />
                        {d.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-flow">
              <div className="vwm-panel-hd">计量控制流程</div>
              <div className="vwm-panel-bd">
                <ol className="vwm-flow">
                  {process.map((s) => (
                    <li key={s.id} className={`vwm-flow-item is-${s.tone}`}>
                      <span className="vwm-flow-node" aria-hidden />
                      <span>{s.title}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="vwm-panel vwm-cell-records">
              <div className="vwm-panel-hd">
                <span>计量记录</span>
              </div>
              <div className="vwm-table-wrap">
                <table className="vwm-table">
                  <thead>
                    <tr>
                      <th>序号</th>
                      <th>流水号</th>
                      <th>车牌号</th>
                      <th>重量</th>
                      <th>过衡时间</th>
                      <th>系统类型</th>
                      <th>衡器编码</th>
                      <th>计量员</th>
                    </tr>
                  </thead>
                  <tbody>
                    {homeRecords.map((r, i) => (
                      <tr key={r.id}>
                        <td>{(homePage - 1) * 5 + i + 1}</td>
                        <td>{r.serialNo}</td>
                        <td>{r.plate}</td>
                        <td>{r.weight.toFixed(2)}</td>
                        <td>{r.weighAt}</td>
                        <td>{r.systemType}</td>
                        <td>{r.scaleCode}</td>
                        <td>{r.operator}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="vwm-pager">
                <button type="button" disabled={homePage <= 1} onClick={() => setHomePage((p) => p - 1)}>
                  上一页
                </button>
                <span>
                  {homePage} / {homePages}
                </span>
                <button
                  type="button"
                  disabled={homePage >= homePages}
                  onClick={() => setHomePage((p) => p + 1)}
                >
                  下一页
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="vwm-query">
            <div className="vwm-query-bar">
              <label>
                车牌号
                <input value={qPlate} onChange={(e) => setQPlate(e.target.value)} placeholder="请输入" />
              </label>
              <label>
                流水号
                <input value={qSerial} onChange={(e) => setQSerial(e.target.value)} placeholder="请输入" />
              </label>
              <label>
                过磅开始日期
                <input type="date" value={qStart} onChange={(e) => setQStart(e.target.value)} />
              </label>
              <label>
                过磅结束日期
                <input type="date" value={qEnd} onChange={(e) => setQEnd(e.target.value)} />
              </label>
              <button
                type="button"
                className="vwm-btn vwm-btn-primary"
                onClick={() => {
                  setQApplied({ plate: qPlate, serial: qSerial, start: qStart, end: qEnd });
                  setQPage(1);
                  pushToast('查询完成', 'ok');
                }}
              >
                查询
              </button>
              <button
                type="button"
                className="vwm-btn"
                onClick={() => {
                  setQPlate('');
                  setQSerial('');
                  setQStart('2026-10-01');
                  setQEnd('2026-10-28');
                  setQApplied({ plate: '', serial: '', start: '', end: '' });
                  setQPage(1);
                }}
              >
                重置
              </button>
              <button
                type="button"
                className="vwm-btn"
                onClick={() => pushToast('数据重传任务已提交（演示）', 'ok')}
              >
                数据重传
              </button>
            </div>

            <section className="vwm-panel vwm-query-panel">
              <div className="vwm-panel-hd">汽车计量 · 记录查询</div>
              {queryRows.length === 0 ? (
                <div className="vwm-empty">
                  <div className="vwm-empty-ico" aria-hidden>
                    ▢
                  </div>
                  暂无数据
                </div>
              ) : (
                <>
                  <div className="vwm-table-wrap">
                    <table className="vwm-table">
                      <thead>
                        <tr>
                          <th>序号</th>
                          <th>流水号</th>
                          <th>车牌号</th>
                          <th>供应商简称</th>
                          <th>净重 t</th>
                          <th>毛重 t</th>
                          <th>皮重 t</th>
                          <th>过重时间</th>
                          <th>过轻时间</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {queryPageRows.map((r, i) => (
                          <tr key={r.id}>
                            <td>{(qPage - 1) * queryPageSize + i + 1}</td>
                            <td>{r.serialNo}</td>
                            <td>{r.plate}</td>
                            <td>{r.supplier || '—'}</td>
                            <td>{(r.net ?? r.weight).toFixed(2)}</td>
                            <td>{(r.gross ?? 0).toFixed(2)}</td>
                            <td>{(r.tare ?? 0).toFixed(2)}</td>
                            <td>{r.heavyAt || r.weighAt}</td>
                            <td>{r.lightAt || '—'}</td>
                            <td>
                              <button
                                type="button"
                                className="vwm-btn"
                                style={{ height: 26, padding: '0 8px', fontSize: 12 }}
                                onClick={() => pushToast(`已打开 ${r.serialNo} 详情（演示）`, 'info')}
                              >
                                详情
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="vwm-pager">
                    <span>共 {queryRows.length} 条</span>
                    <button type="button" disabled={qPage <= 1} onClick={() => setQPage((p) => p - 1)}>
                      上一页
                    </button>
                    <span>
                      {qPage} / {queryPages}
                    </span>
                    <button
                      type="button"
                      disabled={qPage >= queryPages}
                      onClick={() => setQPage((p) => p + 1)}
                    >
                      下一页
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </main>

      <div className="vwm-toast-host" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`vwm-toast is-${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Component;
