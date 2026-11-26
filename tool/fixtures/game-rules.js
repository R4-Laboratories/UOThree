// The rules of a small arena game, as a Three.js app would hold them beside its scene.
// Counts are bigint; positions, speeds and times are ordinary numbers. The functions at the end are view code.
import * as THREE from 'three';

const monus = (a, b) => (a > b ? a - b : 0n);
const quotient = (a, b, whenZero) => (b === 0n ? whenZero : a / b);

export const MAX_SCORE = 999999n;

// --- counts: bigint ---

export function pointsFor(kind, combo) {
  const base = kind === 0n ? 10n : kind === 1n ? 25n : 100n;
  return base * (combo + 1n);
}

export function addScore(score, kind, combo) {
  const total = score + pointsFor(kind, combo);
  if (total > 999999n) {
    return 999999n;
  }
  return total;
}

export function livesAfterHit(lives, shielded) {
  if (shielded) return lives;
  return monus(lives, 1n);
}

export function isGameOver(lives, timeLeft) {
  return lives === 0n || timeLeft === 0n;
}

export function levelFor(score) {
  const level = score / 1000n + 1n;
  return level >= 20n ? 20n : level;
}

/** @param {bigint} x @param {bigint} z @param {bigint} width */
export function cellIndex(x, z, width) {
  return z * width + x;
}

/** @param {bigint} level reserved for the difficulty curve */
export function nextWave(wave, alive, level) {
  if (alive !== 0n) {
    return wave;
  }
  const bonus = wave % 5n === 4n;
  const step = bonus ? 2n : 1n;
  return wave + step;
}

export function averageScore(total, players) {
  return quotient(total, players, 0n);
}

// Triangle numbers by counting down: recursion on fuel.
export function waveBonus(fuel) {
  if (fuel === 0n) return 0n;
  const rest = fuel - 1n;
  return fuel * 10n + waveBonus(rest);
}

// --- motion: number ---

export function moveSpeed(level) {
  return 2.5 + level * 0.1;
}

export function distance(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.sqrt(dx * dx + dz * dz);
}

export function stepToward(from, to, speed, dt) {
  const gap = to - from;
  const reach = speed * dt;
  if (Math.abs(gap) <= reach) return to;
  return gap > 0 ? from + reach : from - reach;
}

export function clampToArena(x, half) {
  return Math.max(-half, Math.min(half, x));
}

export function inRange(ax, az, bx, bz, radius) {
  return distance(ax, az, bx, bz) <= radius;
}

export function cellOf(x, size) {
  return Math.floor(x / size);
}

/** @param {number} t from 0 to 1 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// --- what does not lift, and why ---

export function heading(dx, dz) {
  return Math.atan2(dx, dz);
}

export function mix(a, b) {
  return a + b;
}

/** @param {bigint} health @param {bigint} hit */
export function damage(health, hit) {
  return health - hit;
}

export function countdown(n) {
  let left = n;
  while (left > 0n) left = left - 1n;
  return left;
}

export function factorial(n) {
  return n === 0n ? 1n : n * factorial(monus(n, 1n));
}

export function bossScore(score) {
  return addScore(score, 2n, 0n) + factorial(3n);
}

export function placeEnemy(mesh, x, z) {
  mesh.position.set(x, 0, z);
  return mesh;
}

export const spin = (mesh, dt) => { mesh.rotation.y += dt; };

export class Arena extends THREE.Group {}

console.assert(pointsFor(2n, 3n) === 400n);
console.assert(addScore(999990n, 2n, 0n) === 999999n);
console.assert(livesAfterHit(0n, false) === 0n && livesAfterHit(3n, true) === 3n);
console.assert(isGameOver(0n, 30n) && !isGameOver(2n, 30n));
console.assert(levelFor(54321n) === 20n && levelFor(999n) === 1n);
console.assert(nextWave(4n, 0n, 1n) === 6n && nextWave(4n, 3n, 1n) === 4n);
console.assert(averageScore(10n, 0n) === 0n);
console.assert(waveBonus(4n) === 100n);
console.assert(moveSpeed(3) === 2.8);
console.assert(0.1 + 0.2 === 0.30000000000000004);
console.assert(distance(0, 0, 3, 4) === 5);
console.assert(stepToward(0, 10, 4, 0.5) === 2 && stepToward(9, 10, 4, 0.5) === 10 && stepToward(0, -10, 4, 0.5) === -2);
console.assert(clampToArena(12.5, 8) === 8 && clampToArena(-12.5, 8) === -8 && clampToArena(1.25, 8) === 1.25);
console.assert(inRange(0, 0, 3, 4, 5) && !inRange(0, 0, 3, 4, 4.999));
console.assert(cellOf(-0.5, 2) === -1 && cellOf(7.9, 2) === 3);
console.assert(lerp(2, 4, 0.25) === 2.5);
console.assert(heading(0, 1) === 0);
