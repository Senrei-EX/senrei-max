import { describe, expect, it } from "vitest";
import {
  MERCHANT_CATEGORY_DEFS,
  resolveMerchantCategoryFromKeywords,
} from "./merchantCategoryDefs";
import { findMerchant } from "./merchantGazetteer";

describe("merchantCategoryDefs SSOT", () => {
  it("id unik, tidak kosong, dan label/emoji selalu terisi", () => {
    const ids = MERCHANT_CATEGORY_DEFS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of MERCHANT_CATEGORY_DEFS) {
      expect(d.id.trim().length).toBeGreaterThan(0);
      expect(d.label.trim().length).toBeGreaterThan(0);
      expect(d.emoji.trim().length).toBeGreaterThan(0);
    }
  });

  it("semua kategori kecuali Umum punya keyword minimal 1", () => {
    for (const d of MERCHANT_CATEGORY_DEFS) {
      if (d.id === "Umum") continue;
      expect(d.keywords.length, `kategori ${d.id} kosong keyword`).toBeGreaterThan(0);
    }
  });

  it("merchant yang ada di gazetteer selalu punya def kategori", () => {
    const defIds = new Set(MERCHANT_CATEGORY_DEFS.map((d) => d.id));
    const gazetteerCategories = new Set<string>();
    // panggil findMerchant untuk kategori yang dipakai gazetteer via walk sekitar list
    const sampleTexts = ["selsun", "ibox", "grab", "indomaret", "gramedia", "halodoc", "spotify", "bibit", "eiger"];
    for (const t of sampleTexts) {
      const e = findMerchant(t);
      if (e) gazetteerCategories.add(e.category);
    }
    for (const cat of gazetteerCategories) {
      expect(defIds.has(cat), `kategori gazetteer ${cat} tidak ada di defs`).toBe(true);
    }
  });

  it("deteksi contoh transaksi sehari-hari", () => {
    const cases: [string, string][] = [
      ["beli nasi padang 25rb", "Makanan Pokok"],
      ["kopi starbucks", "Kopi & Cemilan"],
      ["thai tea 15k", "Kopi & Cemilan"],
      ["bayar token listrik", "Tagihan Bulanan"],
      ["gym membership", "Olahraga & Fitness"],
      ["susu hilo 1kg", "Makanan Pokok"],
      ["detergen rinso 800g", "Rumah Tangga & Kebersihan"],
      ["pulsa telkomsel 50k", "Pulsa & Data"],
      ["bayar wifi indihome", "Tagihan Bulanan"],
      ["beli parfum", "Perawatan Pribadi"],
      ["sikat gigi", "Perawatan Pribadi"],
      ["salon rambut", "Perawatan Pribadi"],
      ["sepatu lari", "Olahraga & Fitness"],
      ["skin care wardah", "Perawatan Pribadi"],
      ["beli smartphone", "Elektronik & Gadget"],
      ["ganti casing hp", "Elektronik & Gadget"],
      ["kursus bahasa inggris", "Pendidikan"],
      ["langganan spotify", "Layanan Digital"],
      ["cicilan iphone 12 bulan", "Cicilan"],
      ["nabung reksadana", "Investasi"],
      ["top up gojek 50rb", "Transportasi"],
      ["bensin pertamax", "Transportasi"],
      ["toko baju di pasar", "Pakaian & Fashion"],
      ["indomaret belanja", "Belanja Harian"],
      ["obat demam di apotek", "Kesehatan"],
      ["kopi hitam", "Kopi & Cemilan"],
      ["nasi goreng", "Makanan Pokok"],
      ["tak jelas apa ini", "Umum"],
    ];
    for (const [input, expected] of cases) {
      expect(resolveMerchantCategoryFromKeywords(input), `input: ${input}`).toBe(expected);
    }
  });

  it("prioritas urutan: makanan vs kopi, perawatan vs jajan", () => {
    expect(resolveMerchantCategoryFromKeywords("kopi sachet")).toBe("Kopi & Cemilan");
    expect(resolveMerchantCategoryFromKeywords("nasi campur")).toBe("Makanan Pokok");
    expect(resolveMerchantCategoryFromKeywords("skincare routine")).toBe("Perawatan Pribadi");
  });

  it("kata kerja belanja & satuan ukuran tidak mengganggu deteksi", () => {
    expect(resolveMerchantCategoryFromKeywords("beli selsun 60ml")).toBe("Perawatan Pribadi");
    expect(resolveMerchantCategoryFromKeywords("jajan kopi susu 1kg")).toBe("Kopi & Cemilan");
    expect(resolveMerchantCategoryFromKeywords("bayar minyak goreng 2l")).toBe("Makanan Pokok");
  });

  it("substring pendek tidak menghasilkan false-positive merchant", () => {
    expect(resolveMerchantCategoryFromKeywords("workshop soft skills")).toBe("Umum");
    expect(resolveMerchantCategoryFromKeywords("shopping online")).toBe("Belanja Harian");
  });
});
