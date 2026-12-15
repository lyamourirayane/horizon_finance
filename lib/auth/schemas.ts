/**
 * Validation des formulaires de compte. Messages en français (clé source) : traduits à l'affichage.
 */
import { z } from "zod";

export const PASSWORD_MIN = 8;

const name = (label: "Prénom" | "Nom") =>
  z
    .string()
    .trim()
    .min(1, label === "Prénom" ? "Indiquez votre prénom" : "Indiquez votre nom")
    .max(50, "50 caractères maximum");

export const emailSchema = z.string().trim().min(1, "Indiquez votre e-mail").pipe(z.email("Adresse e-mail invalide"));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, "8 caractères minimum")
  .max(72, "72 caractères maximum")
  .refine((p) => /\p{L}/u.test(p) && /\d/.test(p), "Au moins une lettre et un chiffre");

export const signUpSchema = z.object({
  firstName: name("Prénom"),
  lastName: name("Nom"),
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Indiquez votre mot de passe"),
});

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Première erreur par champ (pour l'affichage sous chaque champ). */
export function fieldErrors<K extends string>(error: z.ZodError): FieldErrors<K> {
  const out: FieldErrors<K> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as K | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
