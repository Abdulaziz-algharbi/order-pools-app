// Pool pricing, one table for both sides. This file is the same, byte for
// byte, in order-pools-backend/tests/fixtures and order-pools-app/tests/
// fixtures: change both, with the rules (pool.pricing.ts, pool-pricing.ts).
// The reference scenario (order-pools-backend/docs/pricing-model-plan.md) is
// 100 units for 1000 OMR, sold in lots of 25. A null issue means accepted.
export default {
  formatOmr: [
    { baisa: 250000, text: '250.000' },
    { baisa: 100, text: '0.100' },
    { baisa: 1, text: '0.001' },
    { baisa: 600000, text: '600.000' },
  ],
  toBaisa: [
    { omr: 12.345, baisa: 12345 },
    { omr: 0.1, baisa: 100 },
    { omr: 250, baisa: 250000 },
    { omr: 1.005, baisa: 1005 },
  ],
  breakEven: [
    {
      why: '25 of 100 units costing 1000 OMR',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      baisa: 250000,
    },
    {
      why: 'a fraction of a baisa is rounded up',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000.001 },
      minimum: 25,
      baisa: 250001,
    },
  ],
  belowCost: [
    {
      why: 'above cost',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 300,
      issue: null,
    },
    {
      why: 'exactly at cost',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 250,
      issue: null,
    },
    {
      why: 'one baisa below',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 249.999,
      issue:
        'minimumContributionPrice (249.999 OMR) cannot be below the supplier-cost break-even of 250.000 OMR for 25 units',
    },
    {
      why: 'well below',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 200,
      issue:
        'minimumContributionPrice (200.000 OMR) cannot be below the supplier-cost break-even of 250.000 OMR for 25 units',
    },
    {
      why: 'at the rounded-up break-even',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000.001 },
      minimum: 25,
      price: 250.001,
      issue: null,
    },
    {
      why: 'under the rounded-up break-even',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000.001 },
      minimum: 25,
      price: 250,
      issue:
        'minimumContributionPrice (250.000 OMR) cannot be below the supplier-cost break-even of 250.001 OMR for 25 units',
    },
    {
      why: '0.009 * 3 < 0.027 in floating point, though equal',
      offer: { wholeQuantity: 3, totalWholesalePrice: 0.027 },
      minimum: 1,
      price: 0.009,
      issue: null,
    },
  ],
  poolTerms: [
    {
      why: 'fits the offer and covers its cost',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 300,
      errors: null,
    },
    {
      why: "the minimum needn't divide the quantity",
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 30,
      price: 300,
      errors: null,
    },
    {
      why: 'the minimum may be everything',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 100,
      price: 1000,
      errors: null,
    },
    {
      why: "a minimum over the offer's quantity",
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 101,
      price: 2000,
      errors: {
        minimumContribution: [
          "minimumContribution cannot exceed the offer's quantity (100)",
        ],
      },
    },
    {
      why: 'below cost',
      offer: { wholeQuantity: 100, totalWholesalePrice: 1000 },
      minimum: 25,
      price: 200,
      errors: {
        minimumContributionPrice: [
          'minimumContributionPrice (200.000 OMR) cannot be below the supplier-cost break-even of 250.000 OMR for 25 units',
        ],
      },
    },
  ],
  minimumPrice: [
    { price: 0.1, issue: null },
    { price: 300, issue: null },
    {
      price: 0.099,
      issue:
        "minimumContributionPrice (0.099 OMR) must be at least 0.100 OMR (the payment provider's minimum)",
    },
  ],
  joinQuantity: [
    {
      lot: 25,
      free: 100,
      quantity: 30,
      issue:
        'quantity (30) is not a multiple of the minimum contribution (25) — take a multiple of 25 up to 75, or all 100 still free',
    },
    {
      lot: 25,
      free: 50,
      quantity: 75,
      issue: 'quantity (75) cannot exceed what is still free in the pool (50)',
    },
    {
      lot: 30,
      free: 100,
      quantity: 90,
      issue:
        'quantity (90) would leave 10, less than the minimum contribution (30), which nobody could join — take a multiple of 30 up to 60, or all 100 still free',
    },
    {
      lot: 30,
      free: 70,
      quantity: 40,
      issue:
        'quantity (40) is not a multiple of the minimum contribution (30) — take 30, or all 70 still free',
    },
    {
      lot: 30,
      free: 40,
      quantity: 30,
      issue:
        'quantity (30) would leave 10, less than the minimum contribution (30), which nobody could join — take all 40 still free',
    },
  ],
  allowedQuantities: [
    { lot: 25, free: 100, allowed: [25, 50, 75, 100] },
    { lot: 30, free: 100, allowed: [30, 60, 100] },
    { lot: 30, free: 70, allowed: [30, 70] },
    { lot: 30, free: 40, allowed: [40] },
    { lot: 2, free: 5, allowed: [2, 5] },
    { lot: 10, free: 10, allowed: [10] },
    { lot: 1, free: 4, allowed: [1, 2, 3, 4] },
  ],
  contribution: [
    { lot: 25, price: 300, quantity: 25, baisa: 300000 },
    { lot: 25, price: 300, quantity: 50, baisa: 600000 },
    { lot: 25, price: 300, quantity: 100, baisa: 1200000 },
    { lot: 1, price: 0.1, quantity: 3, baisa: 300 },
    { lot: 30, price: 300, quantity: 30, baisa: 300000 },
    { lot: 30, price: 300, quantity: 40, baisa: 400000 },
    { lot: 30, price: 300, quantity: 70, baisa: 700000 },
    { lot: 30, price: 300, quantity: 100, baisa: 1000000 },
    { lot: 30, price: 100.001, quantity: 40, baisa: 133335 },
  ],
};
