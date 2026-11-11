// A fictional demo site. Coordinates are metres, origin top-left of the floor plan.
// Exposure = estimated hours per day that people and vehicles share the zone.
// It is the denominator for every rate the app reports, so rates stay comparable
// between a busy crossing and a quiet charging bay.

export const DEMO_PLANT = {
  id: 'demo-riverside',
  name: 'Riverside Assembly & Distribution (demo site)',
  width: 60,
  height: 36,
  zones: [
    { id: 'A1', name: 'Receiving dock', kind: 'dock', x: 0, y: 0, w: 14, h: 10, exposureHoursPerDay: 14 },
    { id: 'A2', name: 'Inbound staging', kind: 'staging', x: 14, y: 0, w: 12, h: 10, exposureHoursPerDay: 10 },
    { id: 'B3', name: 'Rack aisle 3', kind: 'aisle', x: 26, y: 0, w: 6, h: 22, exposureHoursPerDay: 9 },
    { id: 'B7', name: 'Rack aisle 7 blind corner', kind: 'corner', x: 32, y: 14, w: 8, h: 8, exposureHoursPerDay: 8 },
    { id: 'C1', name: 'Packing cells', kind: 'workcell', x: 40, y: 0, w: 20, h: 14, exposureHoursPerDay: 16 },
    { id: 'C2', name: 'Canteen walkway crossing', kind: 'crossing', x: 26, y: 22, w: 14, h: 6, exposureHoursPerDay: 6 },
    { id: 'D1', name: 'AMR charging bay', kind: 'charging', x: 0, y: 26, w: 10, h: 10, exposureHoursPerDay: 4 },
    { id: 'E1', name: 'Line-side supermarket', kind: 'lineside', x: 40, y: 14, w: 20, h: 22, exposureHoursPerDay: 15 },
    { id: 'F1', name: 'Main forklift lane', kind: 'lane', x: 0, y: 10, w: 26, h: 16, exposureHoursPerDay: 18 },
    { id: 'F2', name: 'Outbound lane', kind: 'lane', x: 10, y: 26, w: 16, h: 10, exposureHoursPerDay: 12 },
  ],
};

export function zoneAt(plant, x, y) {
  // Smallest containing zone wins, so a corner inside a larger lane is attributed to the corner.
  let best = null;
  for (const z of plant.zones) {
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
      if (!best || z.w * z.h < best.w * best.h) best = z;
    }
  }
  return best;
}

export function zoneById(plant, id) {
  return plant.zones.find((z) => z.id === id) || null;
}

export function zoneCenter(zone) {
  return { x: zone.x + zone.w / 2, y: zone.y + zone.h / 2 };
}
