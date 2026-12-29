import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  allowedJoinQuantities,
  approxUnitPriceBaisa,
  belowCostIssue,
  breakEvenMinimumPriceBaisa,
  checkApproveTerms,
  contributionBaisa,
  formatOmr,
  formatOmrAmount,
  joinQuantityIssue,
  minimumPriceIssue,
  omrPriceError,
  poolAmount,
  poolTermsErrors,
  toBaisa,
  wholeQuantityError,
} from "@/lib/pool-pricing";
import cases from "../fixtures/pool-pricing.cases";

// The backend runs the same table against its own rules
// (tests/services/pool.pricing.test.ts), so what a form warns about is what
// the API refuses.
describe("pool pricing, the cases both sides share", () => {
  it.each(cases.toBaisa)("$omr OMR is $baisa baisa", ({ omr, baisa }) => {
    expect(toBaisa(omr)).toBe(baisa);
  });

  it.each(cases.formatOmr)("$baisa baisa is shown as $text", ({ baisa, text }) => {
    expect(formatOmr(baisa)).toBe(text);
  });

  it.each(cases.breakEven)("break-even: $why", ({ offer, minimum, baisa }) => {
    expect(breakEvenMinimumPriceBaisa(offer, minimum)).toBe(baisa);
  });

  it.each(cases.belowCost)("cost: $why ($price OMR)", ({ offer, minimum, price, issue }) => {
    expect(belowCostIssue(offer, minimum, price)).toBe(issue);
  });

  it.each(cases.poolTerms)("terms: $why", ({ offer, minimum, price, errors }) => {
    expect(poolTermsErrors(offer, minimum, price)).toEqual(errors);
  });

  it.each(cases.minimumPrice)("a lot at $price OMR", ({ price, issue }) => {
    expect(minimumPriceIssue(price)).toBe(issue);
  });

  it.each(cases.joinQuantity)("refuses $quantity in lots of $lot with $free free", ({ lot, free, quantity, issue }) => {
    expect(joinQuantityIssue({ minimumContribution: lot, currentQuantity: free }, quantity)).toBe(issue);
  });

  it.each(cases.allowedQuantities)("in lots of $lot with $free free, accepts exactly $allowed", ({ lot, free, allowed }) => {
    const pool = { minimumContribution: lot, currentQuantity: free };
    const accepted = Array.from({ length: free }, (_, i) => i + 1).filter((n) => joinQuantityIssue(pool, n) === null);
    expect(accepted).toEqual(allowed);
  });

  it.each(cases.contribution)("$quantity units at $price OMR per $lot cost $baisa baisa", ({ lot, price, quantity, baisa }) => {
    expect(contributionBaisa({ minimumContribution: lot, minimumContributionPrice: price }, quantity)).toBe(baisa);
  });
});

// Next to the backend's repo, as on a developer's machine; CI has only this one.
const table = "tests/fixtures/pool-pricing.cases.ts";
const backendCopy = `../order-pools-backend/${table}`;
it.skipIf(!existsSync(backendCopy))("has the same table as the backend", () => {
  expect(readFileSync(table, "utf8")).toBe(readFileSync(backendCopy, "utf8"));
});

const offer = { wholeQuantity: 100, totalWholesalePrice: 1000 };

describe("allowedJoinQuantities", () => {
  // The picker offers exactly what the backend accepts.
  it.each(cases.allowedQuantities)("in lots of $lot with $free free, offers $allowed", ({ lot, free, allowed }) => {
    expect(allowedJoinQuantities({ minimumContribution: lot, currentQuantity: free })).toEqual(allowed);
  });

  it("offers nothing once nothing is free", () => {
    expect(allowedJoinQuantities({ minimumContribution: 25, currentQuantity: 0 })).toEqual([]);
  });
});

describe("omrPriceError", () => {
  it("accepts prices in whole baisa", () => {
    expect(omrPriceError("0.001")).toBeNull();
    expect(omrPriceError("12.345")).toBeNull();
  });

  it.each(["", "0", "-1"])("asks for a positive price for %j", (input) => {
    expect(omrPriceError(input)).toBe("Enter a price greater than 0.");
  });

  it.each(["0.0005", "1.2345"])("rejects %s OMR, which is finer than 1 baisa", (input) => {
    expect(omrPriceError(input)).toContain("at least 0.001 OMR");
  });
});

describe("formatOmrAmount", () => {
  it.each([
    [1000, "1,000.000 OMR"],
    [0.1, "0.100 OMR"],
    [12.345, "12.345 OMR"],
  ])("shows %s as %s", (omr, text) => {
    expect(formatOmrAmount(omr)).toBe(text);
  });

  it("shows a dash for a missing amount", () => {
    expect(formatOmrAmount(undefined)).toBe("—");
  });
});

describe("approxUnitPriceBaisa", () => {
  it("is 10.000 OMR per unit for 100 units costing 1000 OMR", () => {
    expect(approxUnitPriceBaisa(offer)).toBe(10000);
  });

  it("rounds to the nearest baisa", () => {
    // 10 OMR / 3 = 3.3333… OMR
    expect(approxUnitPriceBaisa({ wholeQuantity: 3, totalWholesalePrice: 10 })).toBe(3333);
  });
});

describe("wholeQuantityError", () => {
  it.each(["1", "40", "100000"])("accepts %s", (input) => {
    expect(wholeQuantityError(input)).toBeNull();
  });

  it.each(["", "0", "-3", "12.5"])("refuses %j", (input) => {
    expect(wholeQuantityError(input)).toBe("Enter a whole number greater than 0.");
  });
});

describe("checkApproveTerms", () => {
  it("guides the admin before anything is entered", () => {
    expect(checkApproveTerms(offer, "", "")).toEqual({
      minimumContribution: { hint: "How many units each join takes: one lot." },
      minimumContributionPrice: {
        hint: "The price of one lot. Enter the minimum contribution to see the lowest allowed price.",
      },
    });
  });

  // R2/R4: the break-even is a placeholder and a label, never a value.
  it("shows the break-even once the minimum is valid, as placeholder and hint only", () => {
    const check = checkApproveTerms(offer, "25", "");

    expect(check.minimumContribution).toEqual({ hint: "4 lots of 25." });
    expect(check.pricePlaceholder).toBe("250.000");
    expect(check.minimumContributionPrice).toEqual({
      hint: "Minimum allowed price: 250.000 OMR (the supplier's cost of 25 units).",
    });
    expect(check.terms).toBeUndefined();
  });

  it("says who takes the leftover when the minimum doesn't divide the offer", () => {
    expect(checkApproveTerms(offer, "30", "").minimumContribution).toEqual({
      hint: "100 isn't a multiple of 30: the last joiner takes 30 + 10 units.",
    });
  });

  it.each([
    ["2.5", "Enter a whole number greater than 0."],
    ["0", "Enter a whole number greater than 0."],
    ["101", "Can't be more than the offer's quantity (100)."],
  ])("refuses a minimum of %s", (input, error) => {
    expect(checkApproveTerms(offer, input, "300").minimumContribution).toEqual({ error });
  });

  it.each([200, 249.999])("refuses %s OMR per 25 units as below cost", (price) => {
    const check = checkApproveTerms(offer, "25", String(price));

    expect(check.minimumContributionPrice).toEqual({
      error: "Below 250.000 OMR would put the business below cost for 25 units.",
    });
    expect(check.terms).toBeUndefined();
  });

  it("refuses a lot under the payment provider's minimum", () => {
    expect(checkApproveTerms(offer, "1", "0.099").minimumContributionPrice).toEqual({
      error: "Must be at least 0.100 OMR (the payment provider's minimum).",
    });
  });

  it("refuses a price finer than 1 baisa", () => {
    expect(checkApproveTerms(offer, "25", "300.0005").minimumContributionPrice.error).toContain(
      "at most 3 decimal places",
    );
  });

  it("shows the margin and hands over the terms once both are valid", () => {
    const check = checkApproveTerms(offer, "25", "300");

    expect(check.minimumContributionPrice).toEqual({
      hint: "+50.000 OMR over cost per 25 units (+200.000 OMR on the whole offer).",
    });
    expect(check.terms).toEqual({ minimumContribution: 25, minimumContributionPrice: 300 });
  });

  it("counts the leftover in the whole-offer margin", () => {
    // Lots of 30 at 330: 3 lots + 10 leftover at 110 = 1100 - 1000.
    expect(checkApproveTerms(offer, "30", "330").minimumContributionPrice.hint).toBe(
      "+30.000 OMR over cost per 30 units (+100.000 OMR on the whole offer).",
    );
  });

  it("accepts a price exactly at cost, saying there's no margin", () => {
    expect(checkApproveTerms(offer, "25", "250")).toMatchObject({
      minimumContributionPrice: { hint: "At cost: no margin." },
      terms: { minimumContribution: 25, minimumContributionPrice: 250 },
    });
  });

  it("can't judge a price against cost until the minimum is valid", () => {
    expect(checkApproveTerms(offer, "", "300")).toMatchObject({
      minimumContributionPrice: {
        hint: "Enter a valid minimum contribution to check this price against the supplier's cost.",
      },
    });
    expect(checkApproveTerms(offer, "", "300").terms).toBeUndefined();
  });
});

describe("poolAmount", () => {
  it("is what joins of that much were charged, in OMR", () => {
    expect(poolAmount({ minimumContribution: 25, minimumContributionPrice: 300 }, 50)).toBe(600);
  });

  // Every join but the take-all is whole lots, so the sum of joins of 30,
  // 30 and the take-all of 40 equals the amount for all 100.
  it("adds up joins exactly, the leftover included", () => {
    const pool = { minimumContribution: 30, minimumContributionPrice: 300 };

    expect(poolAmount(pool, 30) + poolAmount(pool, 30) + poolAmount(pool, 40)).toBe(poolAmount(pool, 100));
    expect(poolAmount(pool, 100)).toBe(1000);
  });
});
