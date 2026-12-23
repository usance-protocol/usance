export function rateTicks(values: number[], step = 5): number[] {
  const low = Math.floor((Math.min(...values) - 2) / step) * step;
  const high = Math.ceil((Math.max(...values) + 2) / step) * step;
  const span = (high - low) / step;
  const stride = span > 5 ? Math.ceil(span / 4) * step : step;
  const ticks: number[] = [];
  for (let value = low; value <= high; value += stride) ticks.push(value);
  if (ticks[ticks.length - 1] !== high) ticks.push(ticks[ticks.length - 1] + stride);
  return ticks;
}
