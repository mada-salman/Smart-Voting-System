function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  if (modulus === 1n) return 0n;
  let result = 1n;
  let b = base % modulus;
  let e = exponent;

  while (e > 0n) {
    if (e % 2n === 1n) result = (result * b) % modulus;
    e >>= 1n;
    b = (b * b) % modulus;
  }

  return result;
}

function egcd(a: bigint, b: bigint): { g: bigint; x: bigint; y: bigint } {
  if (b === 0n) return { g: a, x: 1n, y: 0n };
  const next = egcd(b, a % b);
  return { g: next.g, x: next.y, y: next.x - (a / b) * next.y };
}

function modInverse(a: bigint, m: bigint): bigint {
  const { g, x } = egcd(a, m);
  if (g !== 1n) throw new Error("No modular inverse for selected random factor");
  return ((x % m) + m) % m;
}

function randomBigInt(bytes = 32): bigint {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  const hex = Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return BigInt(`0x${hex}`);
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateToken(n: bigint): bigint {
  return randomBigInt(24) % n;
}

export function blindToken(token: bigint, n: bigint, e: bigint): { blinded: bigint; r: bigint } {
  let r = randomBigInt(24) % n;
  while (r <= 1n) {
    r = randomBigInt(24) % n;
  }

  const blinded = (token * modPow(r, e, n)) % n;
  return { blinded, r };
}

export function unblindSignature(signedBlinded: bigint, r: bigint, n: bigint): bigint {
  const rInv = modInverse(r, n);
  return (signedBlinded * rInv) % n;
}
