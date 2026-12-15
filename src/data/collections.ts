import type { CollectionId, CollectionTheme } from '../types';

export const COLLECTIONS: CollectionTheme[] = [
  {
    id: 'rayito-de-sol',
    name: 'RAYITO DE SOL',
    tagline: 'Calidez dorada para abrazar sus primeras mañanas.',
    fabricNote: 'Algodón orgánico peinado · Teñido botánico miel',
    bgHex: '#FBF8F3',
    surfaceHex: '#F6EFE3',
    accentHex: '#E6C79C',
    accentDeepHex: '#A67C46',
    softTintHex: '#F5DFD0',
    romperHex: '#DFBC87',
    cloudTintHex: '#FFFDF8',
    cuffHex: '#C79F65',
  },
  {
    id: 'algodon-puro',
    name: 'ALGODÓN PURO',
    tagline: 'Suavidad sin tintes que respira con la piel del recién nacido.',
    fabricNote: '100% algodón crudo hipoalergénico · Cero químicos',
    bgHex: '#FCF9F5',
    surfaceHex: '#F4EFE7',
    accentHex: '#DDD3C4',
    accentDeepHex: '#8C7B65',
    softTintHex: '#EFE8DD',
    romperHex: '#E3DACB',
    cloudTintHex: '#FFFFFF',
    cuffHex: '#C8BCAE',
  },
  {
    id: 'dulce-arruyo',
    name: 'DULCE ARRUYO',
    tagline: 'Tonos de atardecer en rosa empolvado y melocotón tierno.',
    fabricNote: 'Punto fino orgánico · Costuras planas antiroce',
    bgHex: '#FCF7F5',
    surfaceHex: '#F7EBE7',
    accentHex: '#EED8D4',
    accentDeepHex: '#A66F68',
    softTintHex: '#F5DFD0',
    romperHex: '#DAA8A1',
    cloudTintHex: '#FFF9F7',
    cuffHex: '#C48A82',
  },
  {
    id: 'bosque-tierno',
    name: 'BOSQUE TIERNO',
    tagline: 'Calma botánica en verde salvia inspirada en el primer paseo.',
    fabricNote: 'Algodón orgánico certificado · Botones de madera y nácar',
    bgHex: '#F8FAF7',
    surfaceHex: '#ECF1EC',
    accentHex: '#DCE4DC',
    accentDeepHex: '#5E755F',
    softTintHex: '#E6EDE6',
    romperHex: '#A5BBA5',
    cloudTintHex: '#FAFCF9',
    cuffHex: '#849E84',
  },
];

export function getCollectionById(id: CollectionId): CollectionTheme {
  return COLLECTIONS.find((c) => c.id === id) ?? COLLECTIONS[0];
}
