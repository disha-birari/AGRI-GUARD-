/**
 * Production-like staging/test seed fixture generator for AgriGuard.
 * Use ONLY in local/staging environments for integration and E2E testing.
 */
export const TEST_PROFILES = [
  { id: "seed-farmer-1", name: "Ramesh Patil (Test)", email: "ramesh.test@agriguard.in", role: "farmer", state: "Maharashtra", district: "Nashik" },
  { id: "seed-buyer-wh", name: "Apex Agro Wholesale (Test)", email: "wholesale.test@agriguard.in", role: "buyer", buyerType: "Wholesaler", state: "Maharashtra", district: "Mumbai" },
  { id: "seed-buyer-ex", name: "Deccan Exports Ltd (Test)", email: "exporter.test@agriguard.in", role: "buyer", buyerType: "Exporter", state: "Maharashtra", district: "Pune" },
  { id: "seed-expert-1", name: "Dr. Meera Deshmukh (Test)", email: "expert.test@agriguard.in", role: "expert", state: "Maharashtra", district: "Nashik" },
  { id: "seed-admin-1", name: "Ops Admin (Test)", email: "admin.test@agriguard.in", role: "admin", state: "Maharashtra", district: "Pune" },
];

export const TEST_BATCHES = [
  {
    id: "seed-batch-tomato-1",
    farmerId: "seed-farmer-1",
    farmerName: "Ramesh Patil (Test)",
    crop: "Tomatoes",
    variety: "Abhinav F1",
    availableKg: 2500,
    minOrderKg: 100,
    farmerPricePerKg: 26,
    supermarketPricePerKg: 48,
    bioCertification: "Low-Residue Bio-Input",
  },
  {
    id: "seed-batch-onion-1",
    farmerId: "seed-farmer-1",
    farmerName: "Ramesh Patil (Test)",
    crop: "Onions",
    variety: "N-53 Red",
    availableKg: 4000,
    minOrderKg: 200,
    farmerPricePerKg: 24,
    supermarketPricePerKg: 42,
    bioCertification: "100% Organic",
  },
];

if (process.argv[1]?.endsWith("seed-test-data.mjs")) {
  console.log(JSON.stringify({ profiles: TEST_PROFILES, batches: TEST_BATCHES }, null, 2));
}
