/**
 * @name 入厂采制对接制样任务
 * @mode axure
 */
import React from 'react';
import { defineHashPageRoute } from '../../common/useHashPage';
import PlatformShell from '../iot-collection/PlatformShell';

const route = defineHashPageRoute([
  { id: 'inbound-sampling-task', title: '入厂采制对接制样任务' },
], { defaultPageId: 'inbound-sampling-task' });

export default function InboundSamplingTask() {
  return <PlatformShell route={route} />;
}
