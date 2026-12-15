import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES, INVESTMENT_REFERENCES, LOAN_PRESETS, categoryName } from "@/config/presets";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { STRENGTH_LABELS } from "@/lib/auth/password";
import { setCurrentLocale, t, tn } from "@/lib/i18n";
import { EN } from "@/lib/i18n/en";
import { PAYMENT_LABELS, TYPE_LABELS } from "@/lib/schemas/budget";
import { WEEKDAY_LABELS } from "@/lib/finance/budget";

const ROOT = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !path.endsWith(join("i18n", "en.ts")) ? [path] : [];
  });
}

/** Toutes les clés littérales passées à t(), tn() et tRich() dans le code. */
function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of ["app", "components", "lib", "config"].flatMap((d) => sourceFiles(join(ROOT, d)))) {
    const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const literal = (n: ts.Node | undefined) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);
    const add = (n: ts.Node | undefined) => {
      const v = literal(n);
      if (v !== null) keys.set(v, file.slice(ROOT.length + 1));
      else if (n && ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(add);
    };
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression.getText(sf);
        if (callee === "t" || callee === "tRich") add(node.arguments[0]);
        if (callee === "tn") [node.arguments[1], node.arguments[2]].forEach(add);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return keys;
}

/** Libellés traduits à l'affichage (constantes, schémas) plutôt qu'à la source. */
function indirectKeys(): string[] {
  const zodMessages = ["lib/schemas/budget.ts", "lib/simulators/loan-params.ts", "lib/auth/schemas.ts"].flatMap((f) =>
    [...readFileSync(join(ROOT, f), "utf8").matchAll(/(?:message:\s*|\.(?:min|max|refine|regex|pipe|email)\([^"]*?)"([^"]+)"/g)].map((m) => m[1]),
  );
  return [
    ...Object.values(TYPE_LABELS),
    ...Object.values(PAYMENT_LABELS),
    ...NAV_ITEMS.flatMap((i) => [i.label, i.shortLabel]),
    ...DEFAULT_CATEGORIES.map((c) => c.name),
    ...INVESTMENT_REFERENCES.flatMap((r) => [r.label, r.description, r.source]),
    ...Object.values(LOAN_PRESETS).map((p) => p.label),
    ...Object.values(STRENGTH_LABELS).filter(Boolean),
    ...WEEKDAY_LABELS,
    ...zodMessages.filter((m) => /\s/.test(m) || /^[A-ZÀ-Ý]/.test(m)),
  ];
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n — couverture anglaise", () => {
  it("chaque clé t() / tn() / tRich() du code a une traduction anglaise", () => {
    const missing = [...usedKeys()].filter(([key]) => !(key in EN)).map(([key, file]) => `${file}: ${key}`);
    expect(missing).toEqual([]);
  });

  it("les libellés traduits à l'affichage sont couverts", () => {
    expect(indirectKeys().filter((k) => !(k in EN))).toEqual([]);
  });

  it("les traductions gardent les mêmes variables", () => {
    const broken = Object.entries(EN).filter(([fr, en]) => placeholders(fr).join() !== placeholders(en).join());
    expect(broken).toEqual([]);
  });

  it("aucune traduction vide", () => {
    expect(Object.entries(EN).filter(([, en]) => !en.trim())).toEqual([]);
  });
});

describe("i18n — t()", () => {
  afterEach(() => setCurrentLocale("en"));

  it("anglais par défaut, français sur demande", () => {
    expect(t("Enregistrer")).toBe("Save");
    setCurrentLocale("fr");
    expect(t("Enregistrer")).toBe("Enregistrer");
  });

  it("interpole les variables dans les deux langues", () => {
    expect(t("Budget dépassé de {amount}", { amount: "120 MAD" })).toBe("Budget exceeded by 120 MAD");
    setCurrentLocale("fr");
    expect(t("Budget dépassé de {amount}", { amount: "120 MAD" })).toBe("Budget dépassé de 120 MAD");
  });

  it("clé inconnue : texte source (jamais de chaîne vide)", () => {
    expect(t("Clé absente {x}", { x: 1 })).toBe("Clé absente 1");
  });

  it("tn : singulier jusqu'à 1, pluriel à partir de 2", () => {
    expect(tn(1, "{n} an", "{n} ans")).toBe("1 year");
    expect(tn(2, "{n} an", "{n} ans")).toBe("2 years");
    setCurrentLocale("fr");
    expect(tn(0, "{n} an", "{n} ans")).toBe("0 an");
  });

  it("noms de catégories par défaut traduits, noms personnalisés intacts", () => {
    const logement = DEFAULT_CATEGORIES.find((c) => c.id === "cat-logement")!;
    expect(categoryName(logement)).toBe("Housing");
    expect(categoryName({ ...logement, name: "Appart Casa" })).toBe("Appart Casa");
  });
});
