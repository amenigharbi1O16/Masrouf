// ============================================================
// FICHIER : src/utils/session.ts
// MISSION DU FICHIER :
//   Déterminer la route d'atterrissage exacte d'un utilisateur authentifié en fonction
//   de ses indicateurs de sécurité (`mustChangePassword`) et de parcours (`onboarded`).
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Sert d'aiguilleur de navigation (Route Guard) et contrôleur d'accès après authentification :
//   1. Non connecté (`!user`) -> `/welcome` (ou `/login`, géré par les écrans appelants).
//   2. Renouvellement forcé (`mustChangePassword`) -> `/changer-mot-de-passe`.
//   3. Nouvel inscrit / Enfant sans catégories (`!onboarded`) -> `/onboarding`.
//   4. Profil opérationnel (`user`, `parent` avec compatibilité historique `'admin'`, ou `child`) -> `/(tabs)`.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est l'agent d'accueil à l'entrée d'un aéroport :
//   - Si votre passeport est expiré, il vous oriente immédiatement vers le guichet de renouvellement.
//   - Si vous êtes Parent (`parent`/`admin`), il autorise en plus l'accès aux routes `/(admin)/*` familiales.
//   - Si vous n'avez pas encore fait enregistrer vos bagages (onboarding), il vous envoie aux comptoirs.
//   - Si tout est en règle, il vous ouvre l'accès direct à la porte d'embarquement (tableau de bord).
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   Empêche tout accès prématuré au tableau de bord, garantit la sécurité des mots de passe temporaires
//   et guide sans friction (sans écran blanc) vers le bon écran de démarrage.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `@/state/types` (`User`) : structure du profil utilisateur connecté contenant `mustChangePassword` et `onboarded`.
// ============================================================

// Type TypeScript `User` fournissant les drapeaux de session (`mustChangePassword`, `onboarded`) inspectés pour rediriger vers le bon écran
import type { User } from '@/state/types';

/**
 * MISSION DE LA FONCTION : homeRouteFor
 *   Analyse l'état du profil utilisateur et renvoie la chaîne de la route Expo Router
 *   prioritaire vers laquelle l'application doit basculer.
 *
 * RÔLE DANS L'APPLICATION :
 *   Appelée à la racine (`src/app/index.tsx`) et à la fin de la connexion (`login.tsx`).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Provoque la transition fluide vers `/changer-mot-de-passe`, `/onboarding` ou `/(tabs)`
 *   sans jamais afficher d'écran blanc.
 *
 * @param user Profil de l'utilisateur authentifié.
 */
export function homeRouteFor(user: User): string {
  // Priorité 1 : force le changement d'un mot de passe temporaire avant tout accès
  if (user.mustChangePassword) return '/changer-mot-de-passe';
  // Priorité 2 : dirige un nouveau compte vers la configuration initiale guidée
  if (!user.onboarded) return '/onboarding';
  // Priorité 3 : ouvre directement le tableau de bord principal à onglets
  return '/(tabs)';
}
