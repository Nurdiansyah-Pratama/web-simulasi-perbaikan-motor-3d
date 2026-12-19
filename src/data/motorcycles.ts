import type { MotorcycleId, MotorcycleModel } from '../types/repair';

export const MOTORCYCLES: MotorcycleModel[] = [
  {
    id: 'vario-160',
    name: 'Honda Vario 160',
    brand: 'Honda',
    chassis: 'scooter',
    engineSpec: '156.9 cc eSP+ 4-Katup, PGM-FI (CVT)',
    category: 'Skutik Sporty',
    year: '2024',
    bodyColor: 0x1e2430, // Matte Obsidian Black
    accentColor: 0xef4444, // Racing Red
    wheelColor: 0x334155, // Gunmetal Alloy
    caliperColor: 0xd97706, // Gold Anodized Caliper
    shockColor: 0xef4444,
    visorHeight: 0.24,
    bodyScale: [1, 1, 1],
    badgeColor: '#ef4444',
    tagline: 'Lincah harian, dek rata, performa responsif',
  },
  {
    id: 'nmax-155',
    name: 'Yamaha NMAX 155',
    brand: 'Yamaha',
    chassis: 'scooter',
    engineSpec: '155 cc Blue Core VVA, SOHC (CVT)',
    category: 'Maxi Scooter',
    year: '2024',
    bodyColor: 0x1d4ed8, // Deep Metallic Blue
    accentColor: 0x38bdf8, // Cyan Accent
    wheelColor: 0xd4a017, // Signature Gold Wheels
    caliperColor: 0x475569, // Dark Titanium Caliper
    shockColor: 0xf59e0b,
    visorHeight: 0.42, // Taller Maxi windshield
    bodyScale: [1.06, 1.03, 1.1],
    badgeColor: '#38bdf8',
    tagline: 'Maxi skutik touring dengan posisi berkendara nyaman',
  },
  {
    id: 'beat-110',
    name: 'Honda BeAT 110',
    brand: 'Honda',
    chassis: 'scooter',
    engineSpec: '109.5 cc eSP, PGM-FI (CVT)',
    category: 'Compact Matic',
    year: '2024',
    bodyColor: 0xb91c1c, // Crimson Sport Red
    accentColor: 0xf8fafc, // Crisp White Trim
    wheelColor: 0x1f2937, // Satin Black Wheels
    caliperColor: 0x94a3b8, // Silver Caliper
    shockColor: 0xe2e8f0,
    visorHeight: 0.16,
    bodyScale: [0.94, 0.96, 0.94],
    badgeColor: '#f87171',
    tagline: 'Ringkas, irit bahan bakar, perawatan sangat ekonomis',
  },
  {
    id: 'pcx-160',
    name: 'Honda PCX 160',
    brand: 'Honda',
    chassis: 'scooter',
    engineSpec: '156.9 cc eSP+ 4-Katup, HSTC/ABS (CVT)',
    category: 'Premium Maxi',
    year: '2025',
    bodyColor: 0xe2e8f0, // Pearl Glaze White
    accentColor: 0xb45309, // Champagne Bronze Accent
    wheelColor: 0x78562b, // Burnt Bronze Alloy
    caliperColor: 0xd97706, // Nissin Gold Caliper
    shockColor: 0x334155,
    visorHeight: 0.46, // Tall touring windscreen
    bodyScale: [1.08, 1.04, 1.12],
    badgeColor: '#f59e0b',
    tagline: 'Maxi skutik elegan, bagasi luas, nyaman jarak jauh',
  },
  {
    id: 'aerox-155',
    name: 'Yamaha Aerox 155',
    brand: 'Yamaha',
    chassis: 'scooter',
    engineSpec: '155 cc Blue Core VVA, Smart Motor Gen (CVT)',
    category: 'Sport Scooter',
    year: '2025',
    bodyColor: 0x111827, // Cyber Matte Charcoal
    accentColor: 0x06b6d4, // Neon Cyber Cyan
    wheelColor: 0x0891b2, // Sport Cyan Wheels
    caliperColor: 0xef4444, // Red Sport Caliper
    shockColor: 0xeab308, // Gold Sub-Tank Rear Shock
    visorHeight: 0.22,
    bodyScale: [1.04, 1.03, 1.04],
    badgeColor: '#06b6d4',
    tagline: 'Desain supersport agresif, rasio tenaga-bobot terbaik',
  },
  {
    id: 'cb150r',
    name: 'Honda CB150R Streetfire',
    brand: 'Honda',
    chassis: 'sport',
    engineSpec: '149.16 cc DOHC 4-Katup, 6-Percepatan (Rantai)',
    category: 'Naked Sport',
    year: '2025',
    bodyColor: 0x991b1b, // Macho Matte Red
    accentColor: 0x1e293b, // Stealth Dark Shroud
    wheelColor: 0xd97706, // Burnt Titanium Gold Rims
    caliperColor: 0xd97706, // Gold Wave Disc Caliper
    shockColor: 0xf59e0b, // Pro-Link Monoshock
    visorHeight: 0.14,
    bodyScale: [1.03, 1.02, 1.0],
    badgeColor: '#fb7185',
    tagline: 'Naked sport DOHC 6-speed dengan transmisi rantai & gir terbuka',
  },
];

export const MOTORCYCLE_MAP: Record<MotorcycleId, MotorcycleModel> = {
  'vario-160': MOTORCYCLES[0],
  'nmax-155': MOTORCYCLES[1],
  'beat-110': MOTORCYCLES[2],
  'pcx-160': MOTORCYCLES[3],
  'aerox-155': MOTORCYCLES[4],
  cb150r: MOTORCYCLES[5],
};
