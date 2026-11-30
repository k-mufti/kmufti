// Eight genres, in shelf order: downstairs left to right, then upstairs.
// `icon` draws about 80px around the origin.
const path = (g, d) => g.fill(new Path2D(d));
export const GENRES = [
  { name: 'Mystery', color: 0x55308a, deep: '#4b2a7a', icon: g => { g.lineWidth = 12; g.beginPath(); g.arc(-8, -8, 26, 0, 7); g.stroke(); g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(12, 12); g.lineTo(36, 36); g.stroke(); } },
  { name: 'Romance', color: 0xc24f80, deep: '#a8295f', icon: g => path(g, 'M0 38C-60 0 -40 -44 -14 -36C-5 -33 0 -24 0 -20C0 -24 5 -33 14 -36C40 -44 60 0 0 38Z') },
  { name: 'Fantasy', color: 0x2f6b38, deep: '#1f5c2c', icon: g => path(g, 'M0 -44L10 -12L44 -12L17 8L27 42L0 21L-27 42L-17 8L-44 -12L-10 -12Z') },
  { name: 'History', color: 0xa5772a, deep: '#6e4a10', icon: g => path(g, 'M0 -42L42 -20V-12H-42V-20ZM-34 -6H-22V26H-34ZM-6 -6H6V26H-6ZM22 -6H34V26H22ZM-42 32H42V42H-42Z') },
  { name: 'Sci-Fi', color: 0x35a6f0, deep: '#0b4f7a', icon: g => path(g, 'M0 -46C20 -30 22 0 15 20H-15C-22 0 -20 -30 0 -46ZM-18 6L-34 34L-14 26ZM18 6L34 34L14 26ZM-8 26H8L0 46Z') },
  { name: 'Horror', color: 0x86161a, deep: '#701212', icon: g => path(g, 'M0 -42C-50 -42 -44 12 -22 18V38H-9V28H-3V38H3V28H9V38H22V18C44 12 50 -42 0 -42ZM-16 -12A10 10 0 1 1 -16 8A10 10 0 1 1 -16 -12ZM16 -12A10 10 0 1 0 16 8A10 10 0 1 0 16 -12Z') },
  { name: 'Kids', color: 0x24468c, deep: '#1c3a78', icon: g => path(g, 'M-28 -44A16 16 0 0 1 -13 -33A40 40 0 0 1 13 -33A16 16 0 1 1 35 -12A38 38 0 1 1 -35 -12A16 16 0 0 1 -28 -44ZM-14 -8A5 5 0 1 0 -14 2A5 5 0 1 0 -14 -8ZM14 -8A5 5 0 1 1 14 2A5 5 0 1 1 14 -8ZM0 8A9 7 0 1 0 0 22A9 7 0 1 0 0 8Z') },
  { name: 'Biography', color: 0xb85a18, deep: '#8a4308', icon: g => path(g, 'M0 -42A20 20 0 1 1 0 -2A20 20 0 1 1 0 -42ZM-38 42C-38 12 -20 4 0 4C20 4 38 12 38 42Z') },
];
