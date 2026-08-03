import { test } from 'node:test';
import { strictEqual, deepEqual, ok } from 'node:assert/strict';
import { getRemaining, loadEvents, saveEvents, addEvent, deleteEvent } from './app.js';

// polyfill localStorage (Node 默认无；提供真实 Storage 接口实现，非 mock 被测对象)
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
};
const reset = () => memory.clear();

// ---- getRemaining ----
test('getRemaining 未来1天', () => {
  const now = new Date('2026-08-03T12:00:00');
  const target = new Date('2026-08-04T12:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.days, 1);
  strictEqual(r.hours, 0);
  strictEqual(r.minutes, 0);
  strictEqual(r.seconds, 0);
  strictEqual(r.isPast, false);
});

test('getRemaining now==target 0秒', () => {
  const d = new Date('2026-08-03T12:00:00');
  const r = getRemaining(d, d);
  strictEqual(r.days, 0);
  strictEqual(r.hours, 0);
  strictEqual(r.minutes, 0);
  strictEqual(r.seconds, 0);
  strictEqual(r.isPast, false);
});

test('getRemaining 已过10天 isPast=true 且四项0', () => {
  const target = new Date('2026-07-24T12:00:00');
  const now = new Date('2026-08-03T12:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.isPast, true);
  strictEqual(r.days, 0);
  strictEqual(r.hours, 0);
  strictEqual(r.minutes, 0);
  strictEqual(r.seconds, 0);
});

test('getRemaining 跨月 2月底→3月初', () => {
  const now = new Date('2026-02-28T10:00:00');
  const target = new Date('2026-03-01T10:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.days, 1);
  strictEqual(r.hours, 0);
  strictEqual(r.isPast, false);
});

test('getRemaining 闰年 2月29边界', () => {
  const now = new Date('2024-02-28T00:00:00');
  const target = new Date('2024-02-29T00:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.days, 1);
  strictEqual(r.isPast, false);
});

test('getRemaining 跨年 12-31→1-1', () => {
  const now = new Date('2026-12-31T00:00:00');
  const target = new Date('2027-01-01T00:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.days, 1);
  strictEqual(r.isPast, false);
});

test('getRemaining 未来1小时', () => {
  const now = new Date('2026-08-03T11:00:00');
  const target = new Date('2026-08-03T12:00:00');
  const r = getRemaining(target, now);
  strictEqual(r.hours, 1);
  strictEqual(r.days, 0);
  strictEqual(r.isPast, false);
});

test('getRemaining 未来1分30秒', () => {
  const now = new Date('2026-08-03T12:00:00');
  const target = new Date('2026-08-03T12:01:30');
  const r = getRemaining(target, now);
  strictEqual(r.minutes, 1);
  strictEqual(r.seconds, 30);
  strictEqual(r.days, 0);
});

// ---- loadEvents / saveEvents ----
test('loadEvents 无数据返回空数组', () => {
  reset();
  const r = loadEvents();
  deepEqual(r, []);
});

test('saveEvents/loadEvents 3个事件往返', () => {
  reset();
  const evs = [
    { id: 'a', title: '旅行', target: '2026-09-01T08:00:00.000Z', emoji: '✈' },
    { id: 'b', title: '生日', target: '2026-10-15T00:00:00.000Z', emoji: '🎂' },
    { id: 'c', title: '考试', target: '2026-12-20T09:00:00.000Z', emoji: '🎓' },
  ];
  saveEvents(evs);
  const loaded = loadEvents();
  deepEqual(loaded, evs);
});

// ---- addEvent / deleteEvent 纯函数性 ----
test('addEvent 不 mutate 入参（Object.freeze 检测）', () => {
  const orig = [];
  Object.freeze(orig);
  const ev = { title: 'X', target: '2026-09-01T00:00:00.000Z' };
  const next = addEvent(orig, ev);
  deepEqual(orig, []);
  ok(next.length === 1, 'next 长度应为 1');
  ok(next[0].id, 'next[0] 应有 id');
  strictEqual(next[0].title, 'X');
});

test('addEvent 同毫秒连加两次 id 不撞', () => {
  const a = addEvent([], { title: 'A', target: '2026-09-01T00:00:00.000Z' });
  const b = addEvent([], { title: 'B', target: '2026-09-01T00:00:00.000Z' });
  ok(a[0].id !== b[0].id, 'ids 应不同');
});

test('deleteEvent 不 mutate 入参 + 删除正确项', () => {
  const orig = [
    { id: 'a', title: 'A', target: '2026-09-01T00:00:00.000Z' },
    { id: 'b', title: 'B', target: '2026-09-02T00:00:00.000Z' },
  ];
  Object.freeze(orig);
  const next = deleteEvent(orig, 'a');
  deepEqual(orig, [
    { id: 'a', title: 'A', target: '2026-09-01T00:00:00.000Z' },
    { id: 'b', title: 'B', target: '2026-09-02T00:00:00.000Z' },
  ]);
  ok(next.length === 1, 'next 长度应为 1');
  strictEqual(next[0].id, 'b');
});
