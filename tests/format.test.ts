import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setCurrentLocale } from "@/lib/i18n";
import {
  formatCompactMAD,
  formatDate,
  formatDateLong,
  formatMAD,
  formatMonthYear,
  formatNumber,
  formatPercent,
  isISODate,
  parseAmount,
  toISODate,
} from "@/lib/format";

// Les cas historiques sont en français ; l'anglais (langue par défaut) est testé à la fin.
beforeAll(() => setCurrentLocale("fr"));
afterAll(() => setCurrentLocale("en"));

/** Remplace les espaces insécables par des espaces simples et "−" par "-" pour lisibilité des tests. */
const plain = (s: string) => s.replace(/[  ]/g, " ").replace(/−/g, "-");

describe("formatNumber", () => {
  it("groupe les milliers avec une espace fine insécable et utilise la virgule", () => {
    expect(formatNumber(1234567.5)).toBe("1 234 567,50");
  });
  it("arrondit correctement (pas de bug flottant 1.005)", () => {
    expect(formatNumber(1.005)).toBe("1,01");
    expect(formatNumber(2.675)).toBe("2,68");
  });
  it("gère négatifs, zéro négatif et signe +", () => {
    expect(plain(formatNumber(-1500))).toBe("-1 500,00");
    expect(formatNumber(-0.001)).toBe("0,00");
    expect(plain(formatNumber(42, { signed: true, decimals: 0 }))).toBe("+42");
    expect(formatNumber(0, { signed: true })).toBe("0,00");
  });
  it("renvoie un tiret pour NaN / Infinity", () => {
    expect(formatNumber(Number.NaN)).toBe("—");
    expect(formatNumber(Infinity)).toBe("—");
  });
});

describe("formatMAD", () => {
  it("respecte le format de la charte : 12 500,00 MAD", () => {
    expect(plain(formatMAD(12500))).toBe("12 500,00 MAD");
    expect(formatMAD(12500)).toBe("12 500,00 MAD");
  });
  it("petits montants et décimales personnalisées", () => {
    expect(plain(formatMAD(0))).toBe("0,00 MAD");
    expect(plain(formatMAD(999.999))).toBe("1 000,00 MAD");
    expect(plain(formatMAD(16288.946, { decimals: 0 }))).toBe("16 289 MAD");
  });
});

describe("formatCompactMAD", () => {
  it("abrège k / M / Md", () => {
    expect(plain(formatCompactMAD(950))).toBe("950 MAD");
    expect(plain(formatCompactMAD(12500))).toBe("12,5 k MAD");
    expect(plain(formatCompactMAD(1_250_000))).toBe("1,25 M MAD");
    expect(plain(formatCompactMAD(2_100_000_000))).toBe("2,1 Md MAD");
    expect(plain(formatCompactMAD(-3000, { currency: false }))).toBe("-3 k");
  });
});

describe("formatPercent", () => {
  it("prend un ratio décimal : 0.0525 → 5,25 %", () => {
    expect(plain(formatPercent(0.0525))).toBe("5,25 %");
    expect(plain(formatPercent(0.34, { decimals: 0, signed: true }))).toBe("+34 %");
    expect(plain(formatPercent(-0.0196))).toBe("-1,96 %");
  });
});

describe("parseAmount", () => {
  it.each([
    ["12 500,50", 12500.5],
    ["12500.50", 12500.5],
    ["12.500,50", 12500.5],
    ["12,500.50", 12500.5],
    ["1.000.000", 1000000],
    ["1 000", 1000],
    ["250", 250],
    ["0,5", 0.5],
    ["  300 MAD ", 300],
    ["-20", -20],
  ])("%s → %d", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });
  it.each(["", "abc", "12a", "-", "1,2,3"])("rejette %j", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe("dates", () => {
  it("formatDate → lun. 14 déc. 2026", () => {
    expect(formatDate("2026-12-14")).toBe("lun. 14 déc. 2026");
    expect(formatDate(new Date(2026, 11, 14))).toBe("lun. 14 déc. 2026");
  });
  it("formats longs et mois", () => {
    expect(formatDateLong("2026-12-14")).toBe("lundi 14 décembre 2026");
    expect(formatMonthYear("2026-02-01")).toBe("Février 2026");
  });
  it("ISO local sans décalage de fuseau", () => {
    expect(toISODate(new Date(2026, 0, 1, 23, 59))).toBe("2026-01-01");
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(formatDate("pas une date")).toBe("—");
  });
});

describe("anglais (langue par défaut)", () => {
  it("nombres, montants, pourcentages", () => {
    expect(plain(formatNumber(1234567.5, { locale: "en" }))).toBe("1,234,567.50");
    expect(plain(formatMAD(12500, { locale: "en" }))).toBe("12,500.00 MAD");
    expect(formatPercent(0.0525, { locale: "en" })).toBe("5.25%");
    expect(plain(formatCompactMAD(12500, { locale: "en" }))).toBe("12.5k MAD");
    expect(plain(formatCompactMAD(2_100_000_000, { locale: "en" }))).toBe("2.1B MAD");
    expect(plain(formatNumber(-1500, { locale: "en" }))).toBe("-1,500.00");
  });
  it("dates", () => {
    expect(formatDate("2026-12-14", "en")).toBe("Mon, Dec 14, 2026");
    expect(formatMonthYear("2026-12-14", "en")).toBe("December 2026");
  });
  it("saisie : virgule de milliers en anglais, décimale sinon", () => {
    expect(parseAmount("1,500", "en")).toBe(1500);
    expect(parseAmount("1,250,000.50", "en")).toBe(1250000.5);
    expect(parseAmount("1,5", "en")).toBe(1.5);
    expect(parseAmount("1,500", "fr")).toBe(1.5);
  });
});
