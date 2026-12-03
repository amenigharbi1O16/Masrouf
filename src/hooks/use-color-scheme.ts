// ============================================================
// FICHIER : src/hooks/use-color-scheme.ts
// MISSION DU FICHIER :
//   Fournir le hook multiplateforme `useColorScheme` dédié aux environnements natifs
//   (Android et iOS) pour détecter en temps réel le thème système actif.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Sert de passerelle standard vers le capteur d'apparence de React Native afin que
//   `useTheme()` (et tout composant l'utilisant) connaisse le schéma `'light'` ou `'dark'`
//   préféré sur le téléphone sans gérer de cas particuliers Web (traités dans `.web.ts`).
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme un capteur de luminosité automatique sur les phares d'une
//   voiture : dès que la nuit tombe ou que le conducteur entre dans un tunnel,
//   la voiture s'adapte automatiquement sans intervention manuelle.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   Aucun rendu JSX direct : renvoie la chaîne `'light' | 'dark' | null | undefined`
//   qui permet à tous les écrans (accueil, budget, analyses, profil) de basculer
//   harmonieusement entre un fond crème chaud (#FBFAF6) et un fond sombre adapté (#112B28).
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `react-native` (`useColorScheme` aliasé `useRNColorScheme`) : abonnement natif au mode clair/sombre de l'OS.
// ============================================================

// `useColorScheme` (`react-native`, renommé `useRNColorScheme`) : hook natif écoutant en temps réel le mode clair/sombre réglé dans Android ou iOS pour déclencher la mise à jour des couleurs affichées à l'écran
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * MISSION DE LA FONCTION : useColorScheme
 *   Exporte directement le hook natif de React Native pour les plateformes mobiles
 *   (Android et iOS) afin de lire le thème système en temps réel.
 *
 * RÔLE DANS L'APPLICATION :
 *   Fournit la valeur 'light' ou 'dark' aux thèmes et composants visuels de Masrouf.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Aucun rendu visuel direct : renvoie une chaîne ('light' | 'dark' | null)
 *   utilisée par le système de styles pour colorer les fonds, cartes et textes.
 */
export function useColorScheme(): 'light' | 'dark' | null | undefined {
  // Délègue directement la lecture du schéma système au hook natif React Native
  return useRNColorScheme();
}
