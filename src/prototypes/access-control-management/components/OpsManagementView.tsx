import React, { useState } from 'react';
import { App, Button, Checkbox, DatePicker, Input, Popconfirm, Tag } from 'antd';
import dayjs from 'dayjs';
import { Play, Power } from 'lucide-react';
import { formatNow } from '../data';

const PRODUCT_VERSIONS: Array<{ name: string; version: string; undeployed?: boolean }> = [
  { name: '基础管理', version: '6.2.0release+20261209135414' },
  { name: '汽车煤入厂监管', version: '6.2.0release+20261209161732' },
  { name: '火车煤入厂监管', version: '6.2.0release+20261209161906' },
  { name: '船运煤入厂监管', version: '6.2.0release+20261209135647' },
  { name: '管道煤入厂监管', version: '6.2.0release+20261209135030' },
  { name: '数字化标准化验室', version: '6.2.0release+20261209134801' },
  { name: '数字化煤场', version: '6.2.0release+20261209134113' },
  { name: '输煤程控', version: '6.2.0release+20261209133859' },
  { name: '统计分析', version: '6.2.0release+20261209135244' },
  { name: '对外接口', version: '6.2.0release+20261209134415' },
  { name: '门禁采集程序', version: '6.2.0release+20261209171022' },
  { name: '定时任务', version: '未部署', undeployed: true },
  { name: '手机移动端', version: '6.2.0release+20261209133757' },
  { name: '价值链', version: '未部署', undeployed: true },
  { name: '公网接口', version: '6.2.0release+20261209135133' },
  { name: '文档审批', version: '6.1.0release+20261209134317' },
];

export default function OpsManagementView() {
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<'ops' | 'groupLog' | 'cloudLog'>('ops');

  /* 门禁采集程序状态 */
  const [collectorRunning, setCollectorRunning] = useState(true);
  const [commOnline, setCommOnline] = useState(true);
  const [lastHeartbeat, setLastHeartbeat] = useState('2026-12-09 17:18:15');
  const [operating, setOperating] = useState<'start' | 'stop' | null>(null);

  const handleStart = () => {
    if (collectorRunning || operating) return;
    setOperating('start');
    window.setTimeout(() => {
      setCollectorRunning(true);
      setCommOnline(true);
      setLastHeartbeat(formatNow());
      setOperating(null);
      message.success('门禁采集程序已启动，平台通信已恢复正常');
    }, 650);
  };

  const handleStop = () => {
    if (!collectorRunning || operating) return;
    setOperating('stop');
    window.setTimeout(() => {
      setCollectorRunning(false);
      setCommOnline(false);
      setOperating(null);
      message.warning('门禁采集程序已停止，平台通信已断开');
    }, 650);
  };

  return (
    <div className="acm-ops-wrap">
      <div className="acm-ops-tabs">
        <button
          type="button"
          className={`acm-ops-tab${activeTab === 'ops' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('ops')}
        >
          运维管理
        </button>
        <button
          type="button"
          className={`acm-ops-tab${activeTab === 'groupLog' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('groupLog')}
        >
          集团上传日志
        </button>
        <button
          type="button"
          className={`acm-ops-tab${activeTab === 'cloudLog' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('cloudLog')}
        >
          云驿上传日志
        </button>
      </div>

      {activeTab === 'ops' ? (
        <div className="acm-ops-body">
          <div className="acm-ops-left">
            {/* 原有运维管理卡片骨架 */}
            <section className="acm-ops-card">
              <header className="acm-ops-card-head">
                <span className="acm-ops-dots" aria-hidden />
                <h3>数据修改同步操作</h3>
              </header>
              <div className="acm-ops-form-rows">
                <div className="acm-ops-row">
                  <span className="acm-ops-label">操作类型</span>
                  <Checkbox>上传集团</Checkbox>
                  <DatePicker showTime defaultValue={dayjs('2026-12-09 17:18:15')} />
                  <Checkbox>同步报表</Checkbox>
                  <DatePicker defaultValue={dayjs('2026-12-09')} />
                </div>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">计量数据</span>
                  <Checkbox>汽车计量</Checkbox>
                  <Checkbox>火车计量</Checkbox>
                  <Checkbox>船运计量</Checkbox>
                  <Checkbox>管道计量</Checkbox>
                  <Checkbox>入炉计量</Checkbox>
                  <Checkbox>入库卸煤（煤场出入库统计）</Checkbox>
                </div>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">化验数据</span>
                  <Checkbox>入厂化验</Checkbox>
                  <Checkbox>入炉化验</Checkbox>
                </div>
              </div>
              <div className="acm-ops-card-foot">
                <Button type="primary" onClick={() => message.info('已触发数据同步任务（演示）')}>
                  开始同步
                </Button>
              </div>
            </section>

            <div className="acm-ops-row-2">
              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>初始数据上传集团</h3>
                </header>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">基础数据</span>
                  <Checkbox>车辆信息</Checkbox>
                  <Checkbox>电厂配置项信息</Checkbox>
                  <Checkbox>火车车型</Checkbox>
                  <Checkbox>班次</Checkbox>
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发上传集团（演示）')}>
                    开始同步
                  </Button>
                </div>
              </section>

              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>入炉班次日期修正</h3>
                </header>
                <div className="acm-ops-form-rows">
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">入炉制样批次</span>
                    <Input placeholder="请输入入炉制样批次" style={{ flex: 1, minWidth: 160 }} />
                  </div>
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">入炉日期</span>
                    <DatePicker showTime defaultValue={dayjs('2026-12-09 17:18:15')} />
                  </div>
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">班次code</span>
                    <Input placeholder="请输入班次code" style={{ width: 160 }} />
                    <span className="acm-ops-warn">需在发布页面重新发布</span>
                  </div>
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发班次日期修正（演示）')}>
                    开始处理
                  </Button>
                </div>
              </section>
            </div>

            <div className="acm-ops-row-2">
              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>价值链数据修改同步</h3>
                </header>
                <div className="acm-ops-form-rows">
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">操作类型</span>
                    <DatePicker defaultValue={dayjs('2026-12-09')} />
                    <span>同步日期</span>
                  </div>
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">价值链数据</span>
                    <Checkbox>入厂计量数据</Checkbox>
                    <Checkbox>入厂化验数据</Checkbox>
                  </div>
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发价值链同步（演示）')}>
                    开始同步
                  </Button>
                </div>
              </section>

              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>同步集团价格数据</h3>
                </header>
                <div className="acm-ops-form-rows">
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">结束日期</span>
                    <DatePicker defaultValue={dayjs('2026-12-09')} />
                  </div>
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">同步量</span>
                    <Input placeholder="请输入同步量" style={{ flex: 1, minWidth: 160 }} />
                  </div>
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发价格数据同步（演示）')}>
                    开始同步
                  </Button>
                </div>
              </section>
            </div>

            <div className="acm-ops-row-3">
              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>根据盘点校准煤堆</h3>
                </header>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">日期</span>
                  <DatePicker picker="month" defaultValue={dayjs('2026-11')} style={{ flex: 1 }} />
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发煤堆校准（演示）')}>
                    开始校准
                  </Button>
                </div>
              </section>

              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>报警数据同步集团</h3>
                </header>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">开始时间</span>
                  <DatePicker
                    showTime
                    defaultValue={dayjs('2026-12-09 17:18:15')}
                    style={{ flex: 1 }}
                  />
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发报警数据同步（演示）')}>
                    开始同步
                  </Button>
                </div>
              </section>

              <section className="acm-ops-card">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>出库入炉数据重新确认</h3>
                </header>
                <div className="acm-ops-row">
                  <span className="acm-ops-label">出库记录id</span>
                  <Input placeholder="请输入出库记录id" style={{ flex: 1 }} />
                </div>
                <div className="acm-ops-card-foot">
                  <Button type="primary" onClick={() => message.info('已触发数据重新确认（演示）')}>
                    开始同步
                  </Button>
                </div>
              </section>
            </div>

            {/* 新增：门禁采集程序卡片（1/3 宽度，位于最下方） */}
            <div className="acm-ops-row-3">
              <section className="acm-ops-card acm-ops-card--highlight">
                <header className="acm-ops-card-head">
                  <span className="acm-ops-dots" aria-hidden />
                  <h3>门禁采集程序</h3>
                </header>

                <div className="acm-ops-form-rows">
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">平台通信</span>
                    <span
                      className={`acm-comm-dot ${commOnline ? 'is-online' : 'is-offline'}`}
                    />
                    <Tag color={commOnline ? 'success' : 'error'} style={{ margin: 0 }}>
                      {commOnline ? '在线' : '离线'}
                    </Tag>
                  </div>
                  <div className="acm-ops-row">
                    <span className="acm-ops-label">最近心跳</span>
                    <span className="acm-collector-time">{lastHeartbeat}</span>
                  </div>
                </div>

                <div className="acm-ops-card-foot">
                  <Button
                    type="primary"
                    icon={<Play size={14} />}
                    loading={operating === 'start'}
                    disabled={collectorRunning || !!operating}
                    onClick={handleStart}
                  >
                    启动
                  </Button>
                  <Popconfirm
                    title="确认停止门禁采集程序？"
                    description="停止后将暂停门禁刷卡数据采集与远程控制通信。"
                    okText="确认停止"
                    cancelText="取消"
                    onConfirm={handleStop}
                    disabled={!collectorRunning || !!operating}
                  >
                    <Button
                      danger
                      icon={<Power size={14} />}
                      loading={operating === 'stop'}
                      disabled={!collectorRunning || !!operating}
                    >
                      停止
                    </Button>
                  </Popconfirm>
                </div>
              </section>
            </div>
          </div>

          <aside className="acm-ops-right">
            <section className="acm-ops-card acm-ops-versions">
              <header className="acm-ops-card-head">
                <span className="acm-ops-dots" aria-hidden />
                <h3>产品版本</h3>
              </header>
              <dl className="acm-version-list">
                {PRODUCT_VERSIONS.map((item) => (
                  <div key={item.name} className="acm-version-item">
                    <dt>{item.name}:</dt>
                    <dd className={item.undeployed ? 'is-warn' : ''}>{item.version}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </aside>
        </div>
      ) : (
        <div className="acm-ops-placeholder">
          「{activeTab === 'groupLog' ? '集团上传日志' : '云驿上传日志'}」延续现有系统功能，本原型重点展示「运维管理」中的门禁采集程序状态与启停控制。
        </div>
      )}
    </div>
  );
}
