import { TransactionCategory, PaymentMethod } from "../../types";
import { FundingSourceInstance } from "../paymentRegistry";

export type InvestmentType = "reksadana" | "saham" | "obligasi" | "emas";

export type BillType = "pbb" | "pdam" | "pam" | "air" | "listrik" | "pln" | "token" | "pulsa" | "wifi" | "internet" | "indihome" | "biznet" | "firstmedia" | "myrepublic" | "iuran" | "sampah" | "spp" | "sekolah" | "kuliah" | "bpjs" | "asuransi";

export interface ReasonedField<T> {
  value: T;
  reason: string;
  confidence: number;
}

export function createReasonedField<T>(value: T, reason: string, confidence: number): ReasonedField<T> {
  return {
    value,
    reason,
    confidence: Math.min(1.0, Math.max(0, Math.round(confidence * 100) / 100)),
  };
}

export type MerchantChannel = "Subscription" | "Marketplace" | "Online Store" | "Offline Store" | "Bank" | "Payment";

export type ResolutionType =
  | "exact_gazetteer"
  | "alias_gazetteer"
  | "user_learned"
  | "fuzzy_gazetteer"
  | "pattern_inferred"
  | "unresolved";

export interface MerchantResolution {
  surface: string;
  canonical: string | null;
  resolutionType: ResolutionType;
  matchedPattern: string | null;
  merchantCategory: string;
  branch: string | null;
  confidence: number;
  needsReview: boolean;
}

export interface ParserContext {
  userCards?: FundingSourceInstance[];
  userSubs?: Array<{ name: string; isActive?: boolean }>;
  learnedMerchants?: Array<{ raw: string; canonical: string }>;
  overrides?: Map<string, any>;
  preferredFunding?: string[];
}

export interface ParsedTransaction {
  amount: ReasonedField<number>;
  category: ReasonedField<TransactionCategory>;
  description: ReasonedField<string>;
  paymentMethod: ReasonedField<PaymentMethod>;
  paymentMethodDetail: ReasonedField<string>;
  fundingSource: ReasonedField<string>;
  merchantChannel: ReasonedField<MerchantChannel | null>;
  merchantCategory: ReasonedField<string>;
  merchant: ReasonedField<string | null>;
  location: ReasonedField<string | null>;
  activity: ReasonedField<string>;
  stageLink: ReasonedField<string | null>;
  subCategory: ReasonedField<"cash" | "investasi" | null>;
  investmentType: ReasonedField<InvestmentType | null>;
  isFixedExpense: ReasonedField<boolean>;
  isInstallment: ReasonedField<boolean>;
  tenor: ReasonedField<number | undefined>;
  isCcPayment: ReasonedField<boolean>;
  paidCardId: ReasonedField<string | undefined>;
  paidCardQuery?: string | null;
  billingPeriodIntent?: string | null;
  paymentAmountIntent?: string | null;
  isBillPayment: ReasonedField<boolean>;
  billType: ReasonedField<BillType | null>;
  confidence?: any;
  rawInput: string;
  parseTimeMs: number;
}
