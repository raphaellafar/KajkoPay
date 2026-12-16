export const toHex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
