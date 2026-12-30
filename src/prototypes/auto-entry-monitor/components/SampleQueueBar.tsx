/**
 * 入厂点采样排队（标题行右对齐紧凑版）
 * 按采样机展示：待采样数 / 队列最大数；已满提示；手动刷新
 */
import React from 'react';
import { isSamplerFull, type SamplerQueueStat } from '../data';

export default function SampleQueueBar({
  queues,
  lastRefreshAt,
  refreshing,
  onRefresh,
}: {
  queues: SamplerQueueStat[];
  lastRefreshAt: string;
  refreshing?: boolean;
  onRefresh: () => void;
}) {
  return (
    <div
      className="aem-queue-inline"
      title={`定时 30s 自动刷新；登记失败推送即时刷新 · 最近 ${lastRefreshAt.slice(11) || '--:--:--'}`}
    >
      <span className="aem-queue-inline-label">采样排队</span>
      {queues.length === 0 ? (
        <span className="aem-queue-empty">暂无启用队列</span>
      ) : (
        <div className="aem-queue-list" role="list">
          {queues.map((item) => {
            const full = isSamplerFull(item);
            return (
              <div
                key={item.id}
                className={`aem-queue-chip ${full ? 'full' : ''}`.trim()}
                role="listitem"
                title={`${item.samplerName}：待采样 ${item.waitingCount} / 队列最大 ${item.maxQueue}`}
              >
                <span className="aem-queue-name">{item.samplerName}</span>
                <span className="aem-queue-count">
                  <strong>{item.waitingCount}</strong>
                  <span className="aem-queue-sep">/</span>
                  {item.maxQueue}
                </span>
                {full ? <span className="aem-queue-full-tag">已满</span> : null}
              </div>
            );
          })}
        </div>
      )}
      <button
        type="button"
        className="aem-btn aem-queue-refresh"
        disabled={refreshing}
        aria-label="刷新采样排队"
        onClick={onRefresh}
      >
        <svg className={`aem-queue-refresh-ico ${refreshing ? 'spin' : ''}`} viewBox="0 0 16 16" aria-hidden>
          <path
            fill="currentColor"
            d="M8 2.5a5.5 5.5 0 0 1 5.2 3.7h-1.6A4 4 0 1 0 12 8h1.5A5.5 5.5 0 1 1 8 2.5Zm3.2-.9.9 2.6-2.6.1.4-1.2A5.45 5.45 0 0 0 8 2.5c.4 0 .8 0 1.2.1l.4-1.1.6.1Z"
          />
        </svg>
        {refreshing ? '刷新中' : '刷新'}
      </button>
    </div>
  );
}
