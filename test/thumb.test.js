import test from 'node:test';
import assert from 'node:assert/strict';
import { thumb } from '../src/thumb.js';

Object.assign(globalThis, { innerWidth: 390, innerHeight: 780 });
function rig() {
  const h = {}, log = []; let t = 1000, move = 0;
  thumb({ addEventListener: (n, f) => { h[n] = f; }, setPointerCapture() {} }, { move: (v) => { move = v; }, aim: (s) => log.push('vise' + s), tap: (s) => log.push('tape' + s), flick: (d, l) => log.push(d + l) });
  const ev = (n, x, y, dt = 16) => { t += dt; h[n]({ pointerId: 1, clientX: x, clientY: y, timeStamp: t }); };
  return { log, ev, get move() { return move; }, slide(x, y, dx, dy, n, dt = 16) { for (let i = 1; i <= n; i++) ev('pointermove', x + dx * i, y + dy * i, dt); } };
}
test('les quatre balayages', () => {
  for (const [dx, dy, want] of [[0, -20, 'up0'], [0, 20, 'down0'], [-20, 0, 'left-1'], [20, 0, 'right1'], [8, -20, 'up1']]) {
    const r = rig(); r.ev('pointerdown', 200, 500); r.slide(200, 500, dx, dy, 6); r.ev('pointerup', 200 + dx * 6, 500 + dy * 6);
    assert.deepEqual(r.log, [want]);
  }
});
test('taper = feinte du côté touché', () => {
  const r = rig(); r.ev('pointerdown', 80, 500); r.ev('pointerup', 82, 501, 80); assert.deepEqual(r.log, ['tape-1']);
});
test('glisser doucement fait marcher, relâcher arrête', () => {
  const r = rig(); r.ev('pointerdown', 200, 500); r.slide(200, 500, 0, -3, 15); assert.ok(r.move > 0.5); assert.deepEqual(r.log, []);
  r.ev('pointerup', 200, 455); assert.equal(r.move, 0);
});
test('balayer puis maintenir enchaîne sur la marche', () => {
  const r = rig(); r.ev('pointerdown', 200, 500); r.slide(200, 500, 0, -20, 5); r.slide(200, 400, 0, -0.2, 14); assert.deepEqual(r.log, ['up0']); assert.ok(r.move > 0.5);
});
test('sans lever le pouce : parade puis riposte, le retour ne compte pas', () => {
  const r = rig(); r.ev('pointerdown', 200, 500); r.slide(200, 500, -20, 0, 5); r.slide(100, 500, 0, 0, 7); r.slide(100, 500, 20, 0, 4); r.slide(180, 500, 0, 0, 7); r.slide(180, 500, 0, -20, 5);
  assert.deepEqual(r.log.filter((x) => !x.startsWith('vise')), ['left-1', 'up0']);
});
