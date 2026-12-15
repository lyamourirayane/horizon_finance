# Horizon

Application de finances personnelles (MAD, francophone) : budget, simulateur d'investissement, simulateur de crédit.

Stack : Next.js (App Router) · TypeScript strict · Tailwind · composants Radix (style shadcn/ui) · Recharts · Zustand · date-fns · Zod · Vitest · Supabase (optionnel).

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests Vitest (lib/finance, stockage, store)
npm run typecheck && npm run lint && npm run build
```

Sans configuration, tout fonctionne **en local** (localStorage de l'appareil).

## Comptes et synchronisation (Supabase : e-mail + mot de passe, Google) — optionnels

1. Créer un projet sur supabase.com.
2. SQL Editor : exécuter `supabase/migrations/0001_budget_items.sql` (table `budget_items`, RLS, fonction `replace_budget_items`).
3. Authentication → Providers → **Google** : activer, renseigner l'ID client / secret OAuth créés dans Google Cloud Console
   (URI de redirection autorisée côté Google : `https://<projet>.supabase.co/auth/v1/callback`).
4. Authentication → URL Configuration : `Site URL` = l'URL du site ; ajouter `/compte` et `/reset-password` (en local et en production) aux Redirect URLs.
5. Authentication → Providers → **Email** : activé par défaut. « Confirm email » activé = l'utilisateur doit cliquer le lien reçu avant sa première connexion (recommandé). Le SMTP intégré de Supabase est limité à quelques e-mails par heure : brancher un SMTP (Resend, Postmark…) avant d'ouvrir au public.
5. Copier `.env.example` en `.env.local` et renseigner `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé publique *anon*), puis relancer.

Ensuite : **Créer un compte** (`/signup` : prénom, nom, e-mail, mot de passe) ou **Se connecter** (`/login`, mot de passe oublié inclus). Après connexion, la page Compte propose d'importer les données locales
dans le compte (ou de garder celles du compte en cas de conflit). Déconnecté, l'application revient aux données de l'appareil.

## Architecture

- `lib/finance/*` : calculs purs et testés (budget, intérêts composés, crédit / TAEG).
- `lib/storage/repository.ts` : contrat d'accès aux données ; `LocalRepository` (localStorage versionné) et `SupabaseRepository`.
- `lib/stores/*` : Zustand (budget, auth, thème). L'UI ne connaît que les stores.
- `config/presets.ts` : catégories, références de rendement et types de crédit (valeurs indicatives à vérifier).

## Langues

Anglais par défaut, français via le sélecteur EN / FR de l'en-tête (choix mémorisé sur l'appareil).
Les textes sont écrits en français dans le code (`t("…")`) ; les traductions anglaises sont dans `lib/i18n/en.ts`.
`tests/i18n.test.ts` échoue si une clé utilisée n'a pas de traduction.
