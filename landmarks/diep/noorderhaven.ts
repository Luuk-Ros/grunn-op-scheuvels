import type { Landmark } from './types';
import { buildShips, centre, shipCollider } from './noorderhaven-schepen';
import { fleet } from './noorderhaven-vloot';
import { panden } from './noorderhaven-panden';

const ICE = 0.5;

const ships: Landmark[] = Object.entries(fleet).map(([area, list], i) => {
  const id = area === 'a' ? 'schepen-a' : `noorderhaven-schepen-${area}`, [x, z] = centre(list);
  return {
    id, name: area === 'a' ? 'Schepen in de A' : 'Noorderhaven', replaces: [], position: [x, ICE, z], rotationY: 0,
    build: () => buildShips(id, list, 11 + i), colliders: list.map(shipCollider),
  };
});

export const landmarks: Landmark[] = [...ships, ...panden];
