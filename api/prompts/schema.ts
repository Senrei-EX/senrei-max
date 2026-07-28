import { z } from "zod";

export const ParsedTransactionSchema = z.object({
  amount: z.number().positive(),
  category: z.enum(["kebutuhan", "keinginan", "tabungan"]),
  description: z.string().min(1).max(100),
  paymentMethod: z.enum(["QRIS", "e-wallet", "BNPL", "pinjol", "cash", "transfer"]),
  stageLink: z.enum(["dana_darurat", "tempat_tinggal", "dana_anak", "dana_pensiun"]).nullable().optional(),
  subCategory: z.enum(["cash", "investasi"]).nullable().optional(),
  investmentType: z.enum(["reksadana", "saham", "obligasi", "emas"]).nullable().optional(),
  isFixedExpense: z.boolean().optional(),
  isInstallment: z.boolean().nullable().optional(),
  tenor: z.number().int().positive().nullable().optional(),
  isCcPayment: z.boolean().nullable().optional(),
  paidCardId: z.string().nullable().optional(),
  source: z.enum(["manual", "ai_parsed"]).optional(),
  rawInput: z.string().optional(),
  aiDetails: z.object({
    activity: z.string().optional(),
    item: z.string().optional(),
    location: z.string().nullable().optional(),
    explanation: z.string().optional(),
    paymentMethodDetail: z.string().nullable().optional(),
    fundingSource: z.string().optional(),
    merchantChannel: z.enum(["Offline Store", "Online Store", "Subscription", "Marketplace"]).nullable().optional(),
    merchant: z.string().nullable().optional(),
    merchantCategory: z.string().nullable().optional(),
  }).optional(),
  isFallback: z.boolean().optional(),
});

export type ParsedTransaction = z.infer<typeof ParsedTransactionSchema>;
