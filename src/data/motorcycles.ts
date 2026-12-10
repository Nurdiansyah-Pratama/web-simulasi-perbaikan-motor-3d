import type { MotorcycleId, MotorcycleModel } from '../types/repair';

export const MOTORCYCLES: MotorcycleModel[] = [
  {
    id: 'vario-160',
    name: 'Honda Vario 160',
    brand: 'Honda',
    engineSpec: '156.9 cc eSP+ 4-Katup, PGM-FI',
    category: 'Skutik Sporty',
    year: '2024',
    bodyColor: 0x1e2430, // Matte Obsidian Black
    accentColor: 0xef4444, // Racing Red
    wheelColor: 0x334155, // Gunmetal Alloy
    caliperColor: 0xd97706, // Gold Anodized Caliper
    visorHeight: 0.24,
    bodyScale: [1, 1, 1],
    badgeColor: '#ef4444',
    tagline: 'Lincah harian, dek rata, performa responsif',
  },
  {
    id: 'nmax-155',
    name: 'Yamaha NMAX 155',
    brand: 'Yamaha',
    engineSpec: '155 cc Blue Core VVA, SOHC',
    category: 'Maxi Scooter',
    year: '2024',
    bodyColor: 0x1d4ed8, // Deep Metallic Blue
    accentColor: 0x38bdf8, // Cyan Accent
    wheelColor: 0xd4a017, // Signature Gold Wheels
    caliperColor: 0x475569, // Dark Titanium Caliper
    visorHeight: 0.42, // Taller Maxi windshield
    bodyScale: [1.06, 1.03, 1.1],
    badgeColor: '#38bdf8',
    tagline: 'Maxi skutik touring dengan posisi berkendara nyaman',
  },
  {
    id: 'beat-110',
    name: 'Honda BeAT 110',
    brand: 'Honda',
    engineSpec: '109.5 cc eSP, PGM-FI',
    category: 'Compact Matic',
    year: '2024',
    bodyColor: 0xb91c1c, // Crimson Sport Red
    accentColor: 0xf8fafc, // Crisp White Trim
    wheelColor: 0x1f2937, // Satin Black Wheels
    caliperColor: 0x94a3b8, // Silver Caliper
    visorHeight: 0.16,
    bodyScale: [0.94, 0.96, 0.94],
    badgeColor: '#f87171',
    tagline: 'Ringkas, irit bahan bakar, perawatan sangat ekonomis',
  },
];

export const MOTORCYCLE_MAP: Record<MotorcycleId, MotorcycleModel> = {
  'vario-160': MOTORCYCLES[0],
  'nmax-155': MOTORCYCLES[1],
  'beat-110': MOTORCYCLES[2],
};
