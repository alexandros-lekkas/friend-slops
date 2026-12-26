export const money = (n: number): string => {
  const a = Math.abs(n);
  const t = a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M` : a >= 1e5 ? `${(a / 1e3).toFixed(0)}K` : Math.floor(a).toLocaleString('en-US');
  return `${n < 0 ? '-' : ''}$${t}`;
};
