import { describe, expect, it } from "vitest";
import { parseTransaction } from "./index";
import { mapParserResultToDraftPatch } from "../draftAdapter";
import { TransactionCategory } from "../../types";

describe("paket 8: wiring billingPeriodIntent & kategori tetap (S7, S19)", () => {
  it("parser mendeteksi periode tunggakan -> PREVIOUS_UNPAID (S7)", () => {
    const res = parseTransaction("bayar tagihan shopee paylater bulan lalu 500rb", {});
    expect(res.isCcPayment.value).toBe(true);
    expect(res.billingPeriodIntent).toBe("PREVIOUS_UNPAID");
  });

  it("parser mendeteksi periode depan -> NEXT_UPCOMING (S7)", () => {
    const res = parseTransaction("bayar tagihan bca visa bulan depan 1 juta", {});
    expect(res.isCcPayment.value).toBe(true);
    expect(res.billingPeriodIntent).toBe("NEXT_UPCOMING");
  });

  it("tanpa keterangan periode default CURRENT_DUE (S7)", () => {
    const res = parseTransaction("bayar tagihan bca visa 500rb", {});
    expect(res.billingPeriodIntent).toBe("CURRENT_DUE");
  });

  it("draft patch membawa billingPeriodIntent (S7)", () => {
    const res = parseTransaction("bayar tagihan shopee paylater bulan lalu 500rb", {});
    const patch = mapParserResultToDraftPatch(res);
    expect(patch.billingPeriodIntent).toBe("PREVIOUS_UNPAID");
    expect(patch.isCcPayment).toBe(true);
  });

  it("kategori tetap dari parser tetap menjadi Tetap di draft patch (S19)", () => {
    const res = parseTransaction("bayar listrik pln 200rb", {});
    expect(res.category.value).toBe("tetap");
    const patch = mapParserResultToDraftPatch(res);
    expect(patch.category).toBe(TransactionCategory.Tetap);
  });
});