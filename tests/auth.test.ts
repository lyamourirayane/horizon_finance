import { describe, expect, it } from "vitest";
import { passwordStrength } from "@/lib/auth/password";
import { signInSchema, signUpSchema } from "@/lib/auth/schemas";
import { authErrorMessage } from "@/lib/stores/auth-store";

describe("mot de passe : robustesse", () => {
  it("vide → 0, court → au plus 1", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("Ab1!")).toBeLessThanOrEqual(1);
  });
  it("motifs évidents plafonnés à 1", () => {
    expect(passwordStrength("password123456")).toBe(1);
    expect(passwordStrength("aaaaaaaaaaaa")).toBe(1);
  });
  it("progresse avec la longueur et la variété", () => {
    expect(passwordStrength("casablanca")).toBe(1);
    expect(passwordStrength("casablanca7")).toBe(2);
    expect(passwordStrength("Casablanca-2026")).toBe(4);
  });
});

describe("formulaire d'inscription", () => {
  const valid = { firstName: " Rayane ", lastName: "Lyamouri", email: "user@example.com", password: "dirham2026" };

  it("accepte une saisie valide et nettoie les espaces", () => {
    const r = signUpSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.firstName).toBe("Rayane");
  });

  it("refuse les champs vides, un e-mail invalide, un mot de passe faible", () => {
    const r = signUpSchema.safeParse({ firstName: "", lastName: "  ", email: "pas-un-email", password: "abcdefgh" });
    expect(r.success).toBe(false);
    const byField = Object.fromEntries(r.error!.issues.map((i) => [i.path[0], i.message]));
    expect(byField).toMatchObject({
      firstName: "Indiquez votre prénom",
      lastName: "Indiquez votre nom",
      email: "Adresse e-mail invalide",
      password: "Au moins une lettre et un chiffre",
    });
  });

  it("mot de passe : 8 caractères minimum", () => {
    const r = signUpSchema.safeParse({ ...valid, password: "ab12" });
    expect(r.error?.issues[0]?.message).toBe("8 caractères minimum");
  });

  it("connexion : mot de passe requis", () => {
    expect(signInSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(false);
  });
});

describe("messages d'erreur Supabase", () => {
  it("traduit les codes connus, message générique sinon", () => {
    expect(authErrorMessage({ code: "invalid_credentials", status: 400, message: "Invalid login credentials" })).toBe("Incorrect email or password.");
    expect(authErrorMessage({ code: undefined, status: 429, message: "" })).toBe("Too many attempts. Try again in a few minutes.");
    expect(authErrorMessage({ code: "unexpected", status: 500, message: "boom" })).toBe("Something went wrong. Please try again in a moment.");
  });
});
