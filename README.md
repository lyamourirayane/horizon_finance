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

## Synchronisation (Supabase + Google) — optionnelle

1. Créer un projet sur supabase.com.
2. SQL Editor : exécuter `supabase/migrations/0001_budget_items.sql` (table `budget_items`, RLS, fonction `replace_budget_items`).
3. Authentication → Providers → **Google** : activer, renseigner l'ID client / secret OAuth créés dans Google Cloud Console
   (URI de redirection autorisée côté Google : `https://<projet>.supabase.co/auth/v1/callback`).
4. Authentication → URL Configuration : `Site URL` = l'URL du site ; ajouter `http://localhost:3000/compte` et `https://<votre-site>/compte` aux Redirect URLs.
5. Copier `.env.example` en `.env.local` et renseigner `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé publique *anon*), puis relancer.

Ensuite : icône de compte en haut à droite → **Continuer avec Google**. Après connexion, la page Compte propose d'importer les données locales
dans le compte (ou de garder celles du compte en cas de conflit). Déconnecté, l'application revient aux données de l'appareil.

## Architecture

- `lib/finance/*` : calculs purs et testés (budget, intérêts composés, crédit / TAEG).
- `lib/storage/repository.ts` : contrat d'accès aux données ; `LocalRepository` (localStorage versionné) et `SupabaseRepository`.
- `lib/stores/*` : Zustand (budget, auth, thème). L'UI ne connaît que les stores.
- `config/presets.ts` : catégories, références de rendement et types de crédit (valeurs indicatives à vérifier).
