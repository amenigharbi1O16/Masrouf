// ============================================================
// FICHIER : src/hooks/use-theme.ts
// MISSION DU FICHIER :
//   Exposer le hook React `useTheme` retournant dynamiquement la palette de couleurs
//   complète de Masrouf correspondant au thème actif (clair ou sombre).
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Évite à chaque écran et composant UI de dupliquer la logique de détection `light`/`dark`
//   et garantit un accès typé et centralisé aux couleurs sémantiques (`text`, `background`, `tint`, etc.).
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est la boîte de peinture de l'architecte : selon que l'on construit pour
//   le jour ou pour la nuit, la boîte sélectionne automatiquement le bon nuancier
//   (vert forêt, crème, menthe, or, corail) pour peindre l'ensemble des pièces.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   Définit toutes les teintes visibles à l'écran :
//   - Vert forêt profond (#112B28) pour les titres, tiroirs et contrastes sombres (accentuation #2E7D43).
//   - Crème chaleureux (#FBFAF6) pour l'arrière-plan de l'écran en mode clair.
//   - Blanc pur (#FFFFFF) pour les cartes et conteneurs d'informations.
//   - Menthe fraîche (#D9EEDD) pour les badges positifs et dépenses sous contrôle.
//   - Or chaleureux (#E9B66B) pour les alertes modérées (80 %).
//   - Corail alerte (#DC7770) pour les dépassements de budget (100 %+).
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `@/constants/theme` (`Colors`) : dictionnaire officiel des palettes `light` et `dark`.
//   - `@/hooks/use-color-scheme` (`useColorScheme`) : détection réactive du schéma clair/sombre (mobile et web).
// ============================================================

// `Colors` : apporte les deux palettes complètes `light` et `dark` (couleurs de texte, fond, icônes et charte botanique) appliquées aux vues
import { Colors } from '@/constants/theme';
// `useColorScheme` : détecte automatiquement le mode `'light'` ou `'dark'` sur iOS/Android et côté navigateur hydraté sur Web
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * MISSION DE LA FONCTION : useTheme
 *   Lit le schéma actuel (clair/sombre) et extrait l'objet de couleurs
 *   correspondant depuis le référentiel central des couleurs de l'application.
 *
 * RÔLE DANS L'APPLICATION :
 *   Consommé par tous les composants React (Screen, Card, Button, Input, Header)
 *   pour styliser instantanément les vues selon la charte graphique.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Renvoie l'objet contenant toutes les couleurs de thème (text, background, tint,
 *   primary, secondary, accent, card, border, etc.) qui colorent immédiatement
 *   les cartes, textes, icônes et boutons de l'écran.
 */
export function useTheme() {
  // Récupère la préférence système courante ('light' | 'dark' | null | undefined)
  const scheme = useColorScheme();
  // Normalise toute valeur non sombre vers le thème clair par défaut
  const theme = scheme === 'dark' ? 'dark' : 'light';

  // Renvoie le dictionnaire de couleurs pour le thème sélectionné
  return Colors[theme];
}
