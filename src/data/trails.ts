// List of major Red River Gorge trails for Google Maps integration
// Each trail: name, description, start/end coordinates, length (miles), difficulty

export interface Trail {
  id: string;
  name: string;
  description: string;
  start: { latitude: number; longitude: number };
  end: { latitude: number; longitude: number };
  length: number; // miles
  difficulty: 'easy' | 'moderate' | 'difficult';
}

export const redRiverGorgeTrails: Trail[] = [
  {
    id: 'auxier-ridge',
    name: 'Auxier Ridge Trail',
    description: 'Scenic ridge-top trail with panoramic views, connecting to Double Arch and Courthouse Rock.',
    start: { latitude: 37.8032, longitude: -83.6267 },
    end: { latitude: 37.8002, longitude: -83.6392 },
    length: 4.2,
    difficulty: 'moderate',
  },
  {
    id: 'rough-trail',
    name: 'Rough Trail',
    description: 'Long, rugged trail traversing the heart of the gorge, with many elevation changes.',
    start: { latitude: 37.8089, longitude: -83.6186 },
    end: { latitude: 37.7828, longitude: -83.6472 },
    length: 7.5,
    difficulty: 'difficult',
  },
  {
    id: 'sky-bridge-loop',
    name: 'Sky Bridge Loop',
    description: 'Short, family-friendly loop to a natural arch and scenic overlook.',
    start: { latitude: 37.8011, longitude: -83.6456 },
    end: { latitude: 37.8023, longitude: -83.6478 },
    length: 0.7,
    difficulty: 'easy',
  },
  {
    id: 'gray-arch-loop',
    name: "Gray's Arch Loop",
    description: 'Popular loop trail to Gray\'s Arch, with forest and creek scenery.',
    start: { latitude: 37.8089, longitude: -83.6186 },
    end: { latitude: 37.8112, longitude: -83.6167 },
    length: 3.4,
    difficulty: 'moderate',
  },
];
