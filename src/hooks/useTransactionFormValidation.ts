import { TransactionCategory, PaymentMethod } from "../types";

export interface TransactionFormValues {
  amount: number | string;
  description: string;
  category: TransactionCategory;
  paymentMethodDetail: string;
  fundingSource: string;
  stageLink?: string;
  isInstallment?: boolean;
  tenor?: number;
  isCcPayment?: boolean;
  paidCardId?: string;
  merchant?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  warnings: Record<string, string>;
}

export function validateTransactionForm(
  values: TransactionFormValues,
  context?: { ownedCards?: { id: string; dueDate?: number }[] }
): ValidationResult {
  const errors: Record<string, string> = {};
  const warnings: Record<string, string> = {};

  const numAmount = typeof values.amount === "number" ? values.amount : parseFloat(values.amount || "0");

  // Amount
  if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
    errors.amount = "Jumlah harus lebih dari Rp 0";
  }

  // Description
  if (!values.description || !values.description.trim()) {
    errors.description = "Deskripsi wajib diisi";
  }

  // Category specific (Tabungan)
  if (values.category === TransactionCategory.Tabungan && !values.stageLink) {
    errors.stageLink = "Pilih tahap prioritas";
  }

  // Installment
  if (values.isInstallment && (!values.tenor || values.tenor < 2)) {
    errors.tenor = "Tenor minimal 2 bulan";
  }

  // CC Payment
  if (values.isCcPayment && !values.paidCardId) {
    errors.paidCardId = "Pilih kartu yang dilunasi";
  }

  // Funding source
  if (!values.fundingSource) {
    errors.fundingSource = "Pilih sumber dana";
  }

  // Warnings
  if (values.isInstallment && numAmount > 0 && values.tenor) {
    const monthly = Math.round(numAmount / values.tenor);
    warnings.installment = `Est. Rp ${monthly.toLocaleString("id-ID")}/bulan × ${values.tenor} bulan`;
  }

  if (values.isCcPayment && values.paidCardId && context?.ownedCards) {
    const card = context.ownedCards.find(c => c.id === values.paidCardId);
    if (card?.dueDate) {
      const daysUntilDue = Math.ceil((card.dueDate - Date.now()) / (1000 * 60 * 60 * 24));
      if (daysUntilDue >= 0 && daysUntilDue <= 3) {
        warnings.ccDue = `Jatuh tempo ${daysUntilDue} hari lagi!`;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}
