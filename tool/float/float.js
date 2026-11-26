// IEEE 754 binary64 arithmetic over bit patterns, in whole numbers only.
//
// Every value here is a bigint: a double is its 64-bit pattern. Rounding is to nearest, ties to even, which is what
// JavaScript's + - * / and Math.sqrt do. The file is written in the dialect uothree lifts, so the LexLean float
// model is this file, lifted. test/float.test.mjs holds it to the machine's own doubles.
const monus = (a, b) => (a > b ? a - b : 0n);
const quotient = (a, b, whenZero) => (b === 0n ? whenZero : a / b);
const remainder = (a, b, whenZero) => (b === 0n ? whenZero : a % b);

// 2^exponent, for exponent < 2^fuel.
export function power(fuel, exponent) {
  if (fuel === 0n) return 1n;
  const rest = fuel - 1n;
  if (exponent === 0n) return 1n;
  const half = power(rest, exponent / 2n);
  const square = half * half;
  return exponent % 2n === 1n ? square * 2n : square;
}

export function two(exponent) {
  return power(13n, exponent);
}

// The number of bits in value, by trying 4096, 2048, ... 1 bits at a time.
export function lengthStep(fuel, value, step) {
  if (fuel === 0n) return value === 0n ? 0n : 1n;
  const rest = fuel - 1n;
  const block = two(step);
  return value >= block ? step + lengthStep(rest, quotient(value, block, 0n), step / 2n) : lengthStep(rest, value, step / 2n);
}

export function bitLength(value) {
  return lengthStep(13n, value, 4096n);
}

export function nan() {
  return 9221120237041090560n;
}

export function infinity() {
  return 9218868437227405312n;
}

export function signOf(bits) {
  return bits / 9223372036854775808n;
}

export function exponentOf(bits) {
  return (bits / 4503599627370496n) % 2048n;
}

export function fractionOf(bits) {
  return bits % 4503599627370496n;
}

export function isNan(bits) {
  return exponentOf(bits) === 2047n && fractionOf(bits) !== 0n;
}

export function isInfinite(bits) {
  return exponentOf(bits) === 2047n && fractionOf(bits) === 0n;
}

export function withSign(sign, magnitude) {
  return sign * 9223372036854775808n + magnitude;
}

// The size of a finite double, counted in units of 2^-1074.
export function unitsOf(bits) {
  const exponent = exponentOf(bits);
  return exponent === 0n ? fractionOf(bits) : (fractionOf(bits) + 4503599627370496n) * two(monus(exponent, 1n));
}

// value / 2^drop, to the nearest whole number, ties to even.
export function roundHalfEven(value, drop) {
  if (drop === 0n) return value;
  const block = two(drop);
  const whole = quotient(value, block, 0n);
  const left = remainder(value, block, 0n);
  const half = two(monus(drop, 1n));
  return left > half ? whole + 1n : left === half ? whole + whole % 2n : whole;
}

// The double nearest to value * 2^-(1074 + scale), with the given sign.
export function encode(sign, value, scale) {
  const length = bitLength(value);
  const drop = length > scale + 53n ? monus(length, 53n) : scale;
  const rounded = roundHalfEven(value, drop);
  const carried = rounded === 9007199254740992n;
  const kept = carried ? 4503599627370496n : rounded;
  const dropped = carried ? drop + 1n : drop;
  const biased = monus(dropped, scale) + 1n;
  const magnitude = kept < 4503599627370496n ? kept : biased >= 2047n ? infinity() : biased * 4503599627370496n + monus(kept, 4503599627370496n);
  return withSign(sign, magnitude);
}

export function bitsNeg(a) {
  if (isNan(a)) return nan();
  return a >= 9223372036854775808n ? monus(a, 9223372036854775808n) : a + 9223372036854775808n;
}

export function bitsAbs(a) {
  if (isNan(a)) return nan();
  return a % 9223372036854775808n;
}

export function addFinite(a, b) {
  const signA = signOf(a);
  const signB = signOf(b);
  const unitsA = unitsOf(a);
  const unitsB = unitsOf(b);
  if (signA === signB) return encode(signA, unitsA + unitsB, 0n);
  if (unitsA === unitsB) return 0n;
  return unitsA > unitsB ? encode(signA, monus(unitsA, unitsB), 0n) : encode(signB, monus(unitsB, unitsA), 0n);
}

export function bitsAdd(a, b) {
  if (isNan(a) || isNan(b)) return nan();
  if (isInfinite(a)) return isInfinite(b) && signOf(a) !== signOf(b) ? nan() : a;
  if (isInfinite(b)) return b;
  return addFinite(a, b);
}

export function bitsSub(a, b) {
  return bitsAdd(a, bitsNeg(b));
}

export function bitsMul(a, b) {
  if (isNan(a) || isNan(b)) return nan();
  const sign = (signOf(a) + signOf(b)) % 2n;
  const zeroA = bitsAbs(a) === 0n;
  const zeroB = bitsAbs(b) === 0n;
  if (isInfinite(a) || isInfinite(b)) return zeroA || zeroB ? nan() : withSign(sign, infinity());
  return encode(sign, unitsOf(a) * unitsOf(b), 1074n);
}

export function bitsDiv(a, b) {
  if (isNan(a) || isNan(b)) return nan();
  const sign = (signOf(a) + signOf(b)) % 2n;
  const zeroA = bitsAbs(a) === 0n;
  const zeroB = bitsAbs(b) === 0n;
  if (isInfinite(a)) return isInfinite(b) ? nan() : withSign(sign, infinity());
  if (isInfinite(b)) return withSign(sign, 0n);
  if (zeroB) return zeroA ? nan() : withSign(sign, infinity());
  const scaled = unitsOf(a) * two(3274n);
  const divisor = unitsOf(b);
  const whole = quotient(scaled, divisor, 0n);
  const exact = remainder(scaled, divisor, 0n) === 0n;
  return encode(sign, exact ? whole * 2n : whole * 2n + 1n, 2201n);
}

// Newton's steps down to the whole square root; guess starts at or above it.
export function rootStep(fuel, value, guess) {
  if (fuel === 0n) return guess;
  const rest = fuel - 1n;
  const next = (guess + quotient(value, guess, 0n)) / 2n;
  return next >= guess ? guess : rootStep(rest, value, next);
}

export function wholeRoot(value) {
  if (value === 0n) return 0n;
  return rootStep(64n, value, two((bitLength(value) + 1n) / 2n));
}

export function bitsSqrt(a) {
  if (isNan(a)) return nan();
  if (bitsAbs(a) === 0n) return a;
  if (signOf(a) === 1n) return nan();
  if (isInfinite(a)) return a;
  const scaled = unitsOf(a) * two(1194n);
  const root = wholeRoot(scaled);
  return encode(0n, root * root === scaled ? root * 2n : root * 2n + 1n, 61n);
}

// Where a double sits in order: larger doubles get larger keys, and the two zeros share one.
export function orderKey(bits) {
  return bits >= 9223372036854775808n ? monus(9223372036854775808n, monus(bits, 9223372036854775808n)) : bits + 9223372036854775808n;
}

export function bitsLt(a, b) {
  return !isNan(a) && !isNan(b) && orderKey(a) < orderKey(b);
}

export function bitsLe(a, b) {
  return !isNan(a) && !isNan(b) && orderKey(a) <= orderKey(b);
}

export function bitsEq(a, b) {
  return !isNan(a) && !isNan(b) && orderKey(a) === orderKey(b);
}

export function bitsMin(a, b) {
  if (isNan(a) || isNan(b)) return nan();
  if (orderKey(a) < orderKey(b)) return a;
  if (orderKey(b) < orderKey(a)) return b;
  return a >= 9223372036854775808n ? a : b;
}

export function bitsMax(a, b) {
  if (isNan(a) || isNan(b)) return nan();
  if (orderKey(a) < orderKey(b)) return b;
  if (orderKey(b) < orderKey(a)) return a;
  return a >= 9223372036854775808n ? b : a;
}

export function bitsFloor(a) {
  if (isNan(a)) return nan();
  if (isInfinite(a)) return a;
  const one = two(1074n);
  const units = unitsOf(a);
  const whole = quotient(units, one, 0n);
  if (signOf(a) === 0n) return encode(0n, whole * one, 0n);
  const up = remainder(units, one, 0n) === 0n ? whole : whole + 1n;
  return encode(1n, up * one, 0n);
}

// A few fixed cases, which the model proves of itself. 0.1 + 0.2 is 0.30000000000000004.
console.assert(bitsAdd(4591870180066957722n, 4596373779694328218n) === 4599075939470750516n);
console.assert(bitsMul(4609434218613702656n, 4609434218613702656n) === 4612248968380809216n);
console.assert(bitsDiv(4607182418800017408n, 4613937818241073152n) === 4599676419421066581n);
console.assert(bitsSqrt(4611686018427387904n) === 4609047870845172685n);
console.assert(bitsSub(4607182418800017408n, 4607182418800017408n) === 0n);
console.assert(bitsFloor(13832806255468478464n) === 13835058055282163712n);
console.assert(bitsLt(13830554455654793216n, 0n) && bitsEq(9223372036854775808n, 0n) && !bitsEq(nan(), nan()));
console.assert(bitsMul(9218868437227405312n, 0n) === 9221120237041090560n);
console.assert(bitsDiv(1n, 4611686018427387904n) === 0n);
