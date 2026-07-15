import { MoneyPersonality } from "../types";

export const CATEGORY_LABELS = {
  kebutuhan: "Pokok",
  keinginan: "Jajan",
  tabungan: "Tabungan",
} as const;

export function getCategoryLabel(category: string): string {
  if (category === "kebutuhan") return CATEGORY_LABELS.kebutuhan;
  if (category === "keinginan") return CATEGORY_LABELS.keinginan;
  if (category === "tabungan") return CATEGORY_LABELS.tabungan;
  return category;
}

export function getJajanMicrocopy(
  status: "safe" | "warn" | "over",
  personality: MoneyPersonality
): { statusText: string; statusDesc: string } {
  if (status === "safe") {
    switch (personality) {
      case MoneyPersonality.Avoider:
        return {
          statusText: "Aman",
          statusDesc: "Pace jajan masih aman. Santai, semua tercatat rapi kok!"
        };
      case MoneyPersonality.Vigilance:
        return {
          statusText: "Aman",
          statusDesc: "Masih aman. Gak apa-apa kok jajan sesekali untuk self-reward."
        };
      case MoneyPersonality.Status:
        return {
          statusText: "Aman",
          statusDesc: "Budget jajan masih aman. Belanja pintar biar gaya hidup tetap sustain."
        };
      case MoneyPersonality.Focus:
      default:
        return {
          statusText: "Aman",
          statusDesc: "Pengeluaran jajan seimbang dan sesuai rencana."
        };
    }
  }

  if (status === "warn") {
    switch (personality) {
      case MoneyPersonality.Avoider:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward hari ini udah lumayan nih. Tarik rem dikit biar gak cemas nanti."
        };
      case MoneyPersonality.Vigilance:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward-nya hampir menyentuh batas harian. Yuk, amankan kenyamanan finansialmu!"
        };
      case MoneyPersonality.Status:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward-mu udah pas untuk hari ini. Keep it classy, kurangi spending impulsif."
        };
      case MoneyPersonality.Focus:
      default:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward hari ini udah lumayan nih. Kurangi jajan biar pace harian terjaga."
        };
    }
  }

  // status === "over"
  switch (personality) {
    case MoneyPersonality.Avoider:
      return {
        statusText: "Kelebihan",
        statusDesc: "Jajan melebihi batas. Tarik napas, mari kendalikan pengeluaran besok."
      };
    case MoneyPersonality.Vigilance:
      return {
        statusText: "Kelebihan",
        statusDesc: "Batas jajan terlampaui. Prioritaskan rasa tenangmu, rem dulu jajannya ya."
      };
    case MoneyPersonality.Status:
      return {
        statusText: "Kelebihan",
        statusDesc: "Budget self-reward habis! Saatnya kembali fokus ke prioritas utama."
      };
    case MoneyPersonality.Focus:
    default:
      return {
        statusText: "Kelebihan",
        statusDesc: "Batas pengeluaran jajan terlampaui. Kurangi belanja non-esensial."
      };
  }
}

export const DailyBudget = {
  calculateDailyMax: (incomeMonthly: number, fixedRentAmount?: number, fixedElectricityAmount?: number, fixedLaundryAmount?: number, fixedOthersAmount?: number, totalDaysInMonth: number = 30): number => {
    const allocatedKebutuhan = Math.round(incomeMonthly * 0.5);
    const allocatedKeinginan = Math.round(incomeMonthly * 0.3);
    const fixedExpenses = (fixedRentAmount || 0) + 
                          (fixedElectricityAmount || 0) + 
                          (fixedLaundryAmount || 0) + 
                          (fixedOthersAmount || 0);
    return Math.max(0, Math.round((allocatedKebutuhan - fixedExpenses + allocatedKeinginan) / totalDaysInMonth));
  }
};
