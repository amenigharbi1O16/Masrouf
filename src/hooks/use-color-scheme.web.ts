// ============================================================
// FICHIER : src/hooks/use-color-scheme.web.ts
// MISSION DU FICHIER :
//   Fournir l'implémentation Web spécifique du hook `useColorScheme` afin de garantir
//   un rendu initial cohérent entre serveur/statique et navigateur client lors de l'hydratation.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Sur le web (Server-Side Rendering / Static Rendering d'Expo), le rendu
//   initial côté serveur ne connaît pas les préférences du navigateur.
//   Ce fichier (résolu automatiquement par Metro/Expo uniquement sur Web grâce au suffixe `.web.ts`)
//   empêche les erreurs de désynchronisation d'hydratation React (hydration mismatch).
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme ouvrir les rideaux d'une chambre d'hôtel en arrivant : au tout
//   premier instant avant d'entrer, on allume la lumière standard (light), puis
//   une fois dans la pièce (hydratation terminée), on s'adapte à la météo extérieure.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   Évite les clignotements visuels désagréables (flash blanc/noir) et les décalages de styles
//   au rechargement d'une page Masrouf dans Chrome, Firefox ou Safari.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `react` (`useState`, `useEffect`) : suivi du cycle de montage client pour valider l'hydratation.
//   - `react-native` (`useColorScheme` aliasé `useRNColorScheme`) : lecture de `prefers-color-scheme` du navigateur.
// ============================================================

// `useState` : mémorise l'état d'hydratation client ; `useEffect` : passe cet état à `true` immédiatement après le montage dans le navigateur pour basculer vers le thème réel sans flash d'hydratation
import { useEffect, useState } from 'react';
// `useColorScheme` (`react-native`, renommé `useRNColorScheme`) : interroge la préférence média `prefers-color-scheme` du navigateur Web une fois le composant hydraté
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * MISSION DE LA FONCTION : useColorScheme
 *   Gère l'hydratation côté client pour le web en garantissant un thème initial stable
 *   ('light') avant de synchroniser avec les préférences du navigateur une fois monté.
 *
 * RÔLE DANS L'APPLICATION :
 *   Fournit au hook useTheme() la certitude qu'aucun bug de désynchronisation
 *   HTML/DOM ne survient lors de l'exécution web.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Fournit 'light' pendant le premier cycle de rendu web, puis la valeur réelle
 *   ('light' ou 'dark') du navigateur, permettant d'appliquer les couleurs de fond
 *   (#FBFAF6, colors.warm) et les contrastes de police convenables.
 */
export function useColorScheme(): 'light' | 'dark' | null | undefined {
  // Drapeau indiquant si le composant a terminé son premier montage côté navigateur
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    // Après le premier montage du composant dans le navigateur, on valide l'hydratation
    setHasHydrated(true);
  }, []);

  // Lit la préférence système/navigateur exposée par react-native-web
  const colorScheme = useRNColorScheme();

  // Si le composant est hydraté dans le navigateur, on lit la préférence réelle
  if (hasHydrated) {
    return colorScheme;
  }

  // Avant l'hydratation, on retourne 'light' par sécurité
  return 'light';
}
