import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type ToastItem = { id: number; text: string };

let seq = 0;
const listeners = new Set<(items: ToastItem[]) => void>();
let items: ToastItem[] = [];

function emit() {
  listeners.forEach((fn) => fn(items));
}

export function toast(text: string) {
  const id = ++seq;
  items = [...items, { id, text }];
  emit();
  window.setTimeout(() => {
    items = items.filter((item) => item.id !== id);
    emit();
  }, 2200);
}

export function ToastHost() {
  const [list, setList] = useState(items);
  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);
  if (list.length === 0) return null;
  return createPortal(
    <div className="coe-toast-host" aria-live="polite">
      {list.map((item) => (
        <div key={item.id} className="coe-toast">
          {item.text}
        </div>
      ))}
    </div>,
    document.body,
  );
}
