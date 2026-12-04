export const gcdAll = (xs: bigint[]): bigint => xs.reduce((a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; }, 0n);
