/**
 * Integration Test Suite for AgriGuard API Routes.
 * Tests real HTTP endpoints against a running server (TEST_BASE_URL, default http://127.0.0.1:3000):
 *  - /api/markets input validation, confidence & disclaimer
 *  - /api/glut availability, source & uncertainty band
 *  - /api/voice agronomic safety gate (no pesticide on unknown queries)
 *  - /api/trade full lifecycle (RFQ -> Quote -> Counter -> Sign -> Dispatch -> Deliver -> Settle)
 *  - /api/trade state-transition guards, ledger accounting, role isolation & concurrent signing
 */
import { strict as assert } from "node:assert";
import { TEST_PROFILES } from "./seed-test-data.mjs";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}:`, err.message);
    failed++;
  }
}

async function postJson(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

async function getJson(path) {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

async function main() {
  console.log(`\n▶ INTEGRATION TESTS AGAINST ${BASE}\n`);

  // Verify server reachability
  try {
    await fetch(`${BASE}/`);
  } catch {
    console.error(`Server not reachable at ${BASE}. Start Next.js (npm run dev / npm start) or set TEST_BASE_URL.`);
    process.exit(1);
  }

  const buyer = TEST_PROFILES.find(p => p.buyerType === "Wholesaler");
  const seller = TEST_PROFILES.find(p => p.role === "farmer");

  await test("GET /api/markets rejects invalid negative weight with 400", async () => {
    const { status } = await getJson("/api/markets?crop=Tomato&weight=-100");
    assert.equal(status, 400);
  });

  await test("GET /api/markets returns confidence, uncertaintyPct, and disclaimer", async () => {
    const { status, json } = await getJson("/api/markets?crop=Tomato&weight=500");
    assert.equal(status, 200);
    assert.ok(Array.isArray(json.markets) && json.markets.length > 0);
    assert.ok(typeof json.uncertaintyPct === "number");
    assert.ok(json.confidence && json.disclaimer);
  });

  await test("GET /api/glut returns forecast with explicit source and uncertaintyBand", async () => {
    const { status, json } = await getJson("/api/glut?crop=Tomato");
    assert.equal(status, 200);
    assert.ok(json.source && json.confidence && json.disclaimer);
    assert.ok(json.uncertaintyBand?.predictedLow <= json.uncertaintyBand?.predictedHigh);
  });

  await test("POST /api/voice blocks pesticide advice on unknown queries and escalates", async () => {
    const { status, json } = await postJson("/api/voice", {
      query: "what is the tractor insurance renewal date",
      language: "English",
    });
    assert.equal(status, 200);
    assert.ok(!String(json.response || "").toLowerCase().includes("mancozeb"), "Must never return Mancozeb");
    assert.equal(json.escalateToExpert, true);
  });

  let enquiryId = "";
  let contractId = "";

  await test("POST /api/trade full lifecycle: RFQ -> Quote -> Counter -> Sign -> Dispatch -> Deliver -> Settle", async () => {
    // 1. Create enquiry
    const createRes = await postJson("/api/trade", {
      action: "create_enquiry",
      buyerId: buyer.id,
      buyerName: buyer.name,
      buyerType: buyer.buyerType,
      sellerId: seller.id,
      sellerName: seller.name,
      crop: "Tomato",
      quantityKg: 500,
      targetPricePerKg: 25,
      deliveryLocation: "Vashi APMC, Navi Mumbai",
    });
    assert.equal(createRes.status, 200);
    enquiryId = createRes.json.enquiry.id;
    assert.equal(createRes.json.enquiry.status, "Enquiry Sent");

    // 2. Seller sends quotation
    const quoteRes = await postJson("/api/trade", {
      action: "send_quotation",
      enquiryId,
      sellerId: seller.id,
      sellerName: seller.name,
      quotedPricePerKg: 28,
      paymentTerms: "Escrow 100% on Delivery",
    });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.json.enquiry.status, "Quoted");

    // 3. Buyer sends counter-offer
    const counterRes = await postJson("/api/trade", {
      action: "counter_offer",
      enquiryId,
      actor: "buyer",
      actorName: buyer.name,
      pricePerKg: 26,
      quantityKg: 500,
    });
    assert.equal(counterRes.status, 200);
    assert.equal(counterRes.json.enquiry.status, "Negotiating");

    // 4. Concurrent accept_and_sign — exactly ONE must succeed, others 409
    const race = await Promise.all([
      postJson("/api/trade", { action: "accept_and_sign", enquiryId }),
      postJson("/api/trade", { action: "accept_and_sign", enquiryId }),
    ]);
    const okCount = race.filter(r => r.status === 200).length;
    const conflictCount = race.filter(r => r.status === 409).length;
    assert.equal(okCount, 1, "Only one concurrent contract signing must succeed");
    assert.equal(conflictCount, 1, "Second concurrent signing must fail with 409 Conflict");
    contractId = race.find(r => r.status === 200).json.contract.id;

    // 5. Premature settlement before delivery must return 409
    const earlySettle = await postJson("/api/trade", { action: "settle_contract", contractId });
    assert.equal(earlySettle.status, 409);

    // 6. Dispatch & deliver
    const dispatchRes = await postJson("/api/trade", { action: "update_order_status", contractId, orderStatus: "Dispatched" });
    assert.equal(dispatchRes.status, 200);
    const deliverRes = await postJson("/api/trade", { action: "update_order_status", contractId, orderStatus: "Delivered" });
    assert.equal(deliverRes.status, 200);

    // 7. Settle contract & verify math
    const settleRes = await postJson("/api/trade", { action: "settle_contract", contractId });
    assert.equal(settleRes.status, 200);
    const st = settleRes.json.settlement;
    assert.equal(st.grossAmountINR, st.platformFeeINR + st.netSellerPayoutINR);

    // 8. Double-settlement guard returns 409
    const dupSettle = await postJson("/api/trade", { action: "settle_contract", contractId });
    assert.equal(dupSettle.status, 409);
  });

  await test("GET /api/trade isolates buyer records and includes transaction ledger", async () => {
    const otherBuyer = await getJson("/api/trade?role=buyer&userId=unrelated-buyer-999");
    assert.equal(otherBuyer.status, 200);
    assert.ok(!otherBuyer.json.contracts.some(c => c.id === contractId), "Unrelated buyer must not see contract");

    const ownerBuyer = await getJson(`/api/trade?role=buyer&userId=${buyer.id}`);
    assert.equal(ownerBuyer.status, 200);
    assert.ok(ownerBuyer.json.contracts.some(c => c.id === contractId), "Owner buyer must see contract");
    assert.ok(ownerBuyer.json.transactions.length >= 4, "Ledger must record escrow_hold, escrow_release, platform_fee, seller_payout");
  });

  console.log(`\nINTEGRATION RESULTS: ${passed} PASSED, ${failed} FAILED\n`);
  if (failed > 0) process.exit(1);
}

main();
