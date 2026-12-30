/**
 * @name 控制操作例举
 * @mode axure
 *
 * 对照自动化配置「控制操作配置」的交互类型，演示用户侧按钮效果。
 */
import React from 'react';
import './style.css';
import {
  DropdownExample,
  LongPressExample,
  PulseExample,
  SingleClickExample,
  TextInputExample,
} from './components/ControlExamples';
import { ToastHost } from './components/toast';

const Component: React.FC = () => {
  return (
    <div className="coe-root">
      <ToastHost />
      <header className="coe-head">
        <div className="coe-brand">
          <h1 className="coe-brand-title">控制操作例举</h1>
          <p className="coe-brand-sub">
            燃料集控平台 · 自动化配置附属样例 · 演示不同交互类型的操作效果
          </p>
        </div>
        <a
          className="coe-link"
          href="/?projectId=make-project-20260902&p=auto-entry-config-form"
        >
          ← 返回自动化配置
        </a>
      </header>

      <main className="coe-body">
        <div className="coe-grid">
          <TextInputExample />
          <DropdownExample />
          <PulseExample />
          <SingleClickExample />
          <LongPressExample />
        </div>
      </main>
    </div>
  );
};

export default Component;
