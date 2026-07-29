import { TransactionCategory, PaymentMethod } from "../../types";
import { FundingSourceInstance } from "../paymentRegistry";

export type InvestmentType = "reksadana" | "saham" | "obligasi" | "emas";

export interface ReasonedField<T> {
  value: T;
  reason: string;
  confidence: number;
}

export type MerchantChannel = "Subscription" | "Marketplace" | "Online Store" | "Offline Store";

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
  rawInput: string;
  parseTimeMs: number;
}
