export interface GeoPoint {
  lat: number;
  lon: number;
  label: string;
}

const DISTRICT_COORDS: Record<string, GeoPoint> = {
  nashik:     { lat: 19.9975, lon: 73.7898, label: "Nashik, Maharashtra" },
  pune:       { lat: 18.5204, lon: 73.8567, label: "Pune, Maharashtra" },
  mumbai:     { lat: 19.0760, lon: 72.8777, label: "Mumbai, Maharashtra" },
  nagpur:     { lat: 21.1458, lon: 79.0882, label: "Nagpur, Maharashtra" },
  ahmednagar: { lat: 19.0948, lon: 74.7480, label: "Ahmednagar, Maharashtra" },
  jalgaon:    { lat: 21.0077, lon: 75.5626, label: "Jalgaon, Maharashtra" },
  kolhapur:   { lat: 16.7050, lon: 74.2433, label: "Kolhapur, Maharashtra" },
  solapur:    { lat: 17.6599, lon: 75.9064, label: "Solapur, Maharashtra" },
  delhi:      { lat: 28.7041, lon: 77.1025, label: "Delhi NCR" },
  bangalore:  { lat: 12.9716, lon: 77.5946, label: "Bengaluru, Karnataka" },
  bengaluru:  { lat: 12.9716, lon: 77.5946, label: "Bengaluru, Karnataka" },
  chennai:    { lat: 13.0827, lon: 80.2707, label: "Chennai, Tamil Nadu" },
  coimbatore: { lat: 11.0168, lon: 76.9558, label: "Coimbatore, Tamil Nadu" },
  madurai:    { lat: 9.9252,  lon: 78.1198, label: "Madurai, Tamil Nadu" },
  hyderabad:  { lat: 17.3850, lon: 78.4867, label: "Hyderabad, Telangana" },
  warangal:   { lat: 17.9689, lon: 79.5941, label: "Warangal, Telangana" },
  vijayawada: { lat: 16.5062, lon: 80.6480, label: "Vijayawada, Andhra Pradesh" },
  kolkata:    { lat: 22.5726, lon: 88.3639, label: "Kolkata, West Bengal" },
  ahmedabad:  { lat: 23.0225, lon: 72.5714, label: "Ahmedabad, Gujarat" },
  surat:      { lat: 21.1702, lon: 72.8311, label: "Surat, Gujarat" },
  rajkot:     { lat: 22.3039, lon: 70.8022, label: "Rajkot, Gujarat" },
  lucknow:    { lat: 26.8467, lon: 80.9462, label: "Lucknow, Uttar Pradesh" },
  varanasi:   { lat: 25.3176, lon: 82.9739, label: "Varanasi, Uttar Pradesh" },
  patna:      { lat: 25.5941, lon: 85.1376, label: "Patna, Bihar" },
  jaipur:     { lat: 26.9124, lon: 75.7873, label: "Jaipur, Rajasthan" },
  bhopal:     { lat: 23.2599, lon: 77.4126, label: "Bhopal, Madhya Pradesh" },
  indore:     { lat: 22.7196, lon: 75.8577, label: "Indore, Madhya Pradesh" },
  amritsar:   { lat: 31.6340, lon: 74.8723, label: "Amritsar, Punjab" },
  ludhiana:   { lat: 30.9010, lon: 75.8573, label: "Ludhiana, Punjab" },
};

const STATE_COORDS: Record<string, GeoPoint> = {
  maharashtra:       { lat: 19.7515, lon: 75.7139, label: "Maharashtra" },
  gujarat:           { lat: 22.2587, lon: 71.1924, label: "Gujarat" },
  punjab:            { lat: 31.1471, lon: 75.3412, label: "Punjab" },
  "uttar pradesh":   { lat: 26.8467, lon: 80.9462, label: "Uttar Pradesh" },
  "tamil nadu":      { lat: 11.1271, lon: 78.6569, label: "Tamil Nadu" },
  telangana:         { lat: 18.1124, lon: 79.0193, label: "Telangana" },
  karnataka:         { lat: 15.3173, lon: 75.7139, label: "Karnataka" },
  "andhra pradesh":  { lat: 15.9129, lon: 79.7400, label: "Andhra Pradesh" },
  "madhya pradesh":  { lat: 22.9734, lon: 78.6569, label: "Madhya Pradesh" },
  rajasthan:         { lat: 27.0238, lon: 74.2179, label: "Rajasthan" },
  bihar:             { lat: 25.0961, lon: 85.3131, label: "Bihar" },
  "west bengal":     { lat: 22.9868, lon: 87.8550, label: "West Bengal" },
};

const INDIA_CENTER: GeoPoint = { lat: 20.5937, lon: 78.9629, label: "India" };

/**
 * Resolves coordinates from the user's saved district or state before falling back to India center.
 */
export function resolveUserCoords(district?: string, state?: string): GeoPoint {
  if (district) {
    const key = district.trim().toLowerCase();
    if (DISTRICT_COORDS[key]) return DISTRICT_COORDS[key];
    const partial = Object.keys(DISTRICT_COORDS).find(k => key.includes(k) || k.includes(key));
    if (partial) return DISTRICT_COORDS[partial];
  }
  if (state) {
    const key = state.trim().toLowerCase();
    if (STATE_COORDS[key]) return STATE_COORDS[key];
  }
  return INDIA_CENTER;
}
