export interface City {
  name: string;
  lat: number;
  lng: number;
}

export const CITIES: City[] = [
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "Pune", lat: 18.5204, lng: 73.8567 },
  { name: "Delhi", lat: 28.7041, lng: 77.1025 },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { name: "Chennai", lat: 13.0827, lng: 80.2707 },
  { name: "Hyderabad", lat: 17.385, lng: 78.4867 },
  { name: "Kolkata", lat: 22.5726, lng: 88.3639 },
  { name: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
  { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { name: "Surat", lat: 21.1702, lng: 72.8311 },
  { name: "Nagpur", lat: 21.1458, lng: 79.0882 },
  { name: "Lucknow", lat: 26.8467, lng: 80.9462 },
  { name: "Indore", lat: 22.7196, lng: 75.8577 },
  { name: "Bhopal", lat: 23.2599, lng: 77.4126 },
  { name: "Coimbatore", lat: 11.0168, lng: 76.9558 },
];

export const CORRIDORS: { name: string; from: string; to: string }[] = [
  { name: "Mumbai → Pune Expressway", from: "Mumbai", to: "Pune" },
  { name: "Delhi → Jaipur NH48", from: "Delhi", to: "Jaipur" },
  { name: "Bengaluru → Chennai NH44", from: "Bengaluru", to: "Chennai" },
  { name: "Hyderabad → Bengaluru NH44", from: "Hyderabad", to: "Bengaluru" },
  { name: "Mumbai → Surat NH48", from: "Mumbai", to: "Surat" },
  { name: "Kolkata → Bhubaneswar Coastal", from: "Kolkata", to: "Chennai" },
  { name: "Ahmedabad → Indore Industrial", from: "Ahmedabad", to: "Indore" },
];

export function pickCity(): City {
  return CITIES[Math.floor(Math.random() * CITIES.length)]!;
}

export function pickPair(): [City, City] {
  const a = pickCity();
  let b = pickCity();
  while (b.name === a.name) b = pickCity();
  return [a, b];
}
