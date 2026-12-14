/**
 * Identifiant unique. `crypto.randomUUID` n'existe qu'en contexte sécurisé (https / localhost) :
 * on prévoit un repli pour un test en LAN (http://192.168.x.x) sur mobile.
 */
export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand()}-${rand()}`;
}
