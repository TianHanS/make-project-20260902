import { useEffect, useState } from 'react';
import { snapshotTime } from './data';
import type { Point } from './model';

// Simulated stand-in for the backend WebSocket push channel.
const interval = 2000;
const opened = Date.now();
const origin = new Date(snapshotTime.replace(' ', 'T')).getTime() - 1000;
const currentTick = () => Math.floor((Date.now() - opened) / interval);
export const liveTime = (tick = currentTick()) => origin + tick * interval;

function subscribe(listener: (tick: number) => void) {
  let last = currentTick();
  const timer = window.setInterval(() => {
    const tick = currentTick();
    if (tick !== last) { last = tick; listener(tick); }
  }, 250);
  return () => window.clearInterval(timer);
}

export function useLiveTick(active = true) {
  const [tick, setTick] = useState(currentTick);
  useEffect(() => {
    if (!active) return;
    setTick(currentTick());
    return subscribe(setTick);
  }, [active]);
  return tick;
}

// Only analog readings drift, slightly, so they stay close to the end of the history curve.
export function liveValue(p: Point, tick: number) {
  const base = Number(p.value);
  if (p.type !== '遥测' || !p.value || !Number.isFinite(base) || p.name.includes('计数')) return p.value;
  const phase = [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const drift = 0.006 * Math.sin(tick * 0.9 + phase) + 0.003 * Math.sin(tick * 2.3 + phase * 2);
  return (base * (1 + drift)).toFixed(2);
}
