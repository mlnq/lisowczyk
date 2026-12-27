export const nextOreFor = (ores, x, z) => { let b = null, d = 80; for (const o of ores) if (o.kind === 'stone' && o.amount > 0) { const q = Math.hypot(o.x - x, o.z - z); if (q < d) { d = q; b = o; } } return b; };
export const clock = s => (s / 60 | 0) + ':' + String(s % 60 | 0).padStart(2, '0');
const told = {}; export const msgOnce = (k, f) => { if (!told[k]) { told[k] = 1; f(); } };
