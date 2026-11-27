import { MOZ_HIERARCHICAL_LOCATIONS } from '../data/dajeitoData';

export interface MozCoordPoint {
  province: string;
  city: string;
  bairro: string;
  lat: number;
  lng: number;
}

export const MOZ_LOCATION_COORDS: MozCoordPoint[] = [
  // Maputo Cidade
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Polana Cimento A', lat: -25.9689, lng: 32.5924 },
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Sommerschield', lat: -25.9574, lng: 32.5985 },
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Alto Maé', lat: -25.9628, lng: 32.5698 },
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Baixa', lat: -25.9746, lng: 32.5718 },
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Malhangalene', lat: -25.9562, lng: 32.5795 },
  { province: 'Maputo Cidade', city: 'KaMpfumo (Centro)', bairro: 'Coop', lat: -25.9519, lng: 32.5912 },
  { province: 'Maputo Cidade', city: 'KaMavota', bairro: 'Costa do Sol', lat: -25.9218, lng: 32.6335 },
  { province: 'Maputo Cidade', city: 'KaMavota', bairro: 'Triunfo', lat: -25.9324, lng: 32.6207 },
  { province: 'Maputo Cidade', city: 'KaMavota', bairro: 'Laulane', lat: -25.9082, lng: 32.6075 },
  { province: 'Maputo Cidade', city: 'KaMavota', bairro: 'Mahotas', lat: -25.8947, lng: 32.6163 },
  { province: 'Maputo Cidade', city: 'KaMavota', bairro: 'Albazine', lat: -25.8648, lng: 32.6134 },
  { province: 'Maputo Cidade', city: 'KaMaxaquene', bairro: 'Polana Caniço A', lat: -25.9395, lng: 32.6032 },
  { province: 'Maputo Cidade', city: 'KaMaxaquene', bairro: 'Maxaquene A', lat: -25.9512, lng: 32.5735 },
  { province: 'Maputo Cidade', city: 'KaMubukwana', bairro: 'Zimpeto', lat: -25.8398, lng: 32.5759 },
  { province: 'Maputo Cidade', city: 'KaMubukwana', bairro: 'Magoanine', lat: -25.8628, lng: 32.5878 },
  { province: 'Maputo Cidade', city: 'KaMubukwana', bairro: 'Bagamoyo', lat: -25.8935, lng: 32.5672 },
  { province: 'Maputo Cidade', city: 'KaMubukwana', bairro: 'Jardim', lat: -25.9254, lng: 32.5484 },
  { province: 'Maputo Cidade', city: 'Nlhamankulu', bairro: 'Xipamanine', lat: -25.9482, lng: 32.5594 },
  { province: 'Maputo Cidade', city: 'Nlhamankulu', bairro: 'Chamanculo', lat: -25.9558, lng: 32.5517 },
  { province: 'Maputo Cidade', city: 'KaTembe', bairro: 'Guachene', lat: -25.9956, lng: 32.5597 },
  // Maputo Província
  { province: 'Maputo Província', city: 'Matola', bairro: 'Matola A', lat: -25.9622, lng: 32.4589 },
  { province: 'Maputo Província', city: 'Matola', bairro: 'Liberdade', lat: -25.9472, lng: 32.4875 },
  { province: 'Maputo Província', city: 'Matola', bairro: 'Fomento', lat: -25.9538, lng: 32.4731 },
  { province: 'Maputo Província', city: 'Matola', bairro: 'Machava', lat: -25.9182, lng: 32.4956 },
  { province: 'Maputo Província', city: 'Matola', bairro: 'Tchumene', lat: -25.8858, lng: 32.4631 },
  { province: 'Maputo Província', city: 'Matola', bairro: 'Matola Rio', lat: -25.9652, lng: 32.3924 },
  { province: 'Maputo Província', city: 'Boane', bairro: 'Vila de Boane', lat: -26.0439, lng: 32.3264 },
  { province: 'Maputo Província', city: 'Boane', bairro: 'Belo Horizonte', lat: -26.0175, lng: 32.3621 },
  { province: 'Maputo Província', city: 'Marracuene', bairro: 'Vila de Marracuene', lat: -25.7364, lng: 32.6758 },
  { province: 'Maputo Província', city: 'Manhiça', bairro: 'Vila da Manhiça', lat: -25.4052, lng: 32.8076 },
  { province: 'Maputo Província', city: 'Namaacha', bairro: 'Vila de Namaacha', lat: -25.9906, lng: 32.0197 },
  // Sofala
  { province: 'Sofala', city: 'Beira', bairro: 'Ponta Gêa', lat: -19.8396, lng: 34.8414 },
  { province: 'Sofala', city: 'Beira', bairro: 'Macuti', lat: -19.8392, lng: 34.8926 },
  { province: 'Sofala', city: 'Beira', bairro: 'Esturro', lat: -19.8264, lng: 34.8531 },
  { province: 'Sofala', city: 'Dondo', bairro: 'Centro Urbano', lat: -19.6094, lng: 34.7431 },
  // Nampula
  { province: 'Nampula', city: 'Nampula Cidade', bairro: 'Central', lat: -15.1165, lng: 39.2666 },
  { province: 'Nampula', city: 'Nampula Cidade', bairro: 'Muahivire', lat: -15.1258, lng: 39.2804 },
  { province: 'Nampula', city: 'Nacala Porto', bairro: 'Cidade Alta', lat: -14.5428, lng: 40.6728 },
  // Inhambane
  { province: 'Inhambane', city: 'Inhambane Cidade', bairro: 'Balane', lat: -23.865, lng: 35.3833 },
  { province: 'Inhambane', city: 'Maxixe', bairro: 'Chambone', lat: -23.8597, lng: 35.3472 },
  { province: 'Inhambane', city: 'Vilankulo', bairro: 'Central', lat: -22.0086, lng: 35.3197 },
  // Gaza
  { province: 'Gaza', city: 'Xai-Xai', bairro: 'Cidade Baixa', lat: -25.0519, lng: 33.6442 },
  { province: 'Gaza', city: 'Chókwè', bairro: '1.º Bairro', lat: -24.5333, lng: 32.9833 },
  { province: 'Gaza', city: 'Bilene', bairro: 'Praia do Bilene', lat: -25.2764, lng: 33.2492 },
  // Manica
  { province: 'Manica', city: 'Chimoio', bairro: 'Centro', lat: -19.1164, lng: 33.4833 },
  { province: 'Manica', city: 'Gondola', bairro: 'Centro', lat: -19.0833, lng: 33.65 },
  // Tete
  { province: 'Tete', city: 'Tete Cidade', bairro: 'Filipe Samuel Magaia', lat: -16.1564, lng: 33.5867 },
  { province: 'Tete', city: 'Moatize', bairro: 'Vila de Moatize', lat: -16.1125, lng: 33.7294 },
  // Zambézia
  { province: 'Zambézia', city: 'Quelimane', bairro: 'Torrone', lat: -17.8786, lng: 36.8883 },
  { province: 'Zambézia', city: 'Mocuba', bairro: 'Centro', lat: -16.8392, lng: 36.9856 },
  { province: 'Zambézia', city: 'Gurué', bairro: 'Centro', lat: -15.4667, lng: 36.9833 },
  // Cabo Delgado
  { province: 'Cabo Delgado', city: 'Pemba', bairro: 'Cimento', lat: -12.974, lng: 40.5178 },
  { province: 'Cabo Delgado', city: 'Pemba', bairro: 'Wimbe', lat: -12.9685, lng: 40.5561 },
  { province: 'Cabo Delgado', city: 'Montepuez', bairro: 'Centro', lat: -13.1256, lng: 38.9997 },
  // Niassa
  { province: 'Niassa', city: 'Lichinga', bairro: 'Cimento', lat: -13.3128, lng: 35.2406 },
  { province: 'Niassa', city: 'Cuamba', bairro: 'Centro', lat: -14.8031, lng: 36.5372 },
];

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestMozLocation(
  lat: number,
  lng: number
): MozCoordPoint & { distanceKm: number } {
  let best = MOZ_LOCATION_COORDS[0];
  let bestDist = Infinity;
  for (const point of MOZ_LOCATION_COORDS) {
    const d = calculateDistanceKm(lat, lng, point.lat, point.lng);
    if (d < bestDist) {
      bestDist = d;
      best = point;
    }
  }
  return {
    ...best,
    distanceKm: Number(bestDist.toFixed(1)),
  };
}

export interface SearchableLocationHit {
  province: string;
  city: string;
  bairro: string;
}

export function searchMozNeighborhoods(query: string, limit = 8): SearchableLocationHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchableLocationHit[] = [];
  for (const p of MOZ_HIERARCHICAL_LOCATIONS) {
    for (const c of p.cities) {
      for (const n of c.neighborhoods) {
        const hay = `${n} ${c.city} ${p.province}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            province: p.province,
            city: c.city,
            bairro: n,
          });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}
