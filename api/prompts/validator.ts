import { ParsedTransactionSchema, ParsedTransaction } from "./schema";

export class SchemaValidator {
  static validate(jsonStr: string): { success: true; data: ParsedTransaction; repaired?: boolean } | { success: false; errors: string[] } {
    const cleaned = this.extractJson(jsonStr);

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch (_) {
      return { success: false, errors: ["Invalid JSON format"] };
    }

    const result = ParsedTransactionSchema.safeParse(parsed);
    if (result.success) {
      return { success: true, data: result.data as ParsedTransaction };
    }

    const repaired = this.attemptRepair(parsed);
    if (repaired) {
      const retry = ParsedTransactionSchema.safeParse(repaired);
      if (retry.success) {
        return { success: true, data: retry.data as ParsedTransaction, repaired: true };
      }
    }

    return {
      success: false,
      errors: result.error.issues.map(e => `${e.path.join(".")}: ${e.message}`)
    };
  }

  private static extractJson(text: string): string {
    const blockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (blockMatch) return blockMatch[1].trim();

    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return text.slice(start, end + 1).trim();
    }
    return text.trim();
  }

  private static attemptRepair(raw: any): ParsedTransaction | null {
    if (!raw || typeof raw !== "object") return null;

    try {
      const copy = { ...raw };

      // Type coercions
      if (typeof copy.amount === "string") copy.amount = parseFloat(copy.amount) || 15000;
      if (copy.isCcPayment === "true") copy.isCcPayment = true;
      if (copy.isCcPayment === "false") copy.isCcPayment = false;
      if (copy.isInstallment === "true") copy.isInstallment = true;
      if (copy.isInstallment === "false") copy.isInstallment = false;
      if (typeof copy.tenor === "string") copy.tenor = parseInt(copy.tenor, 10) || undefined;

      if (!copy.category || !["kebutuhan", "keinginan", "tabungan"].includes(copy.category)) {
        copy.category = "keinginan";
      }

      if (!copy.paymentMethod || !["QRIS", "e-wallet", "BNPL", "pinjol", "cash", "transfer"].includes(copy.paymentMethod)) {
        copy.paymentMethod = "transfer";
      }

      if (!copy.description) copy.description = "Transaksi Baru";

      return copy as ParsedTransaction;
    } catch (_) {
      return null;
    }
  }
}
