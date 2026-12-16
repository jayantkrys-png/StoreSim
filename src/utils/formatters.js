export function formatINR(value, decimals = 0) {
  const num = Number(value) || 0;
  const absFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}₹${absFormatted}`;
}

export function formatSignedINR(value, decimals = 0) {
  const num = Number(value) || 0;
  if (num > 0) return `+${formatINR(num, decimals)}`;
  return formatINR(num, decimals);
}

export function formatUnits(value) {
  const num = Number(value) || 0;
  if (!Number.isFinite(num)) return 'Impossible';
  return num >= 10 ? Math.round(num).toString() : num.toFixed(1);
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
