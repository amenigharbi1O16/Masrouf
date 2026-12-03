/**
 * FICHIER : src/app/index.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-022
 * ÉCRAN : AIGUILLAGE RACINE (Root Navigation Gatekeeper)
 *
 * MISSION DU FICHIER :
 * Être le gardien d'aiguillage absolu à l'ouverture de l'application Masrouf :
 * 1. Attend l'initialisation complète de la base SQLite et le chargement de la session (`ready`).
 * 2. Si aucun utilisateur n'est connecté -> Redirige immédiatement vers l'écran d'accueil (`/welcome`).
 * 3. Si un changement de mot de passe est exigé (`mustChangePassword`, ex: premier accès Enfant) -> `/changer-mot-de-passe`.
 * 4. Si l'utilisateur n'a pas encore choisi ses catégories (`!onboarded`) -> `/onboarding`.
 * 5. Sinon (Utilisateur standard, Parent ou Enfant) -> Redirige vers l'accueil principal (`/(tabs)`).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il garantit qu'aucun utilisateur n'arrive jamais sur un écran blanc ou non autorisé.
 * La sécurité par rôle et la fluidité de reprise de session sont assurées dès la première milliseconde.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Pendant la fraction de seconde où SQLite charge les données : un écran d'attente soigné avec indicateur de chargement (`LoadingScreen`).
 * - Immédiatement après : transition fluide et invisible vers le bon écran selon le rôle et le statut de la session.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`Redirect`) : composant déclaratif qui redirige sans rien dessiner à l'écran dès que la cible est connue.
 * - `react` (`React`) : moteur de rendu JSX pour retourner soit `LoadingScreen`, soit `Redirect`.
 * - `LoadingScreen` : écran de démarrage affiché le temps d'ouvrir la base SQLite locale.
 * - `useStore` : accès à `ready` (SQLite initialisé) et `me` (session utilisateur courante).
 */

// Composant de redirection déclarative Expo Router (redirige immédiatement vers la route cible sans rendu visuel intermédiaire)
import { Redirect } from 'expo-router';
// Bibliothèque React nécessaire pour retourner les éléments JSX (`LoadingScreen` ou `Redirect`)
import React from 'react';
// Écran d'attente avec logo Masrouf et spinner natif affiché pendant l'initialisation de SQLite
import { LoadingScreen } from '@/components/ui';
// Hook d'accès au magasin d'état global connecté à SQLite (fournit `ready` et `me`)
import { useStore } from '@/state/store';

/**
 * MISSION DU COMPOSANT :
 * Déterminer dynamiquement la destination de navigation initiale de l'utilisateur.
 *
 * RÔLE DANS L'APPLICATION :
 * Lit l'état d'authentification en mémoire et applique les règles de sécurité RBAC (Role-Based Access Control).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * L'écran de chargement temporaire, suivi d'une redirection automatique sans intervention manuelle.
 */
export default function RootIndex() {
  // Extraction de l'état de préparation de SQLite (`ready`) et du profil utilisateur connecté (`me`)
  const { ready, me } = useStore();

  // Étape 1 : Tant que la base SQLite est en cours d'ouverture ou de migration, affiche l'écran d'attente `LoadingScreen`
  if (!ready) {
    return <LoadingScreen />;
  }

  // Étape 2 : Si aucun compte n'est connecté en session, redirige vers l'accueil botanique `/welcome`
  if (!me) {
    return <Redirect href="/welcome" />;
  }

  // Étape 3 : Si un mot de passe provisoire doit être remplacé (ex: premier accès d'un compte Enfant), redirige vers `/changer-mot-de-passe`
  if (me.mustChangePassword) {
    return <Redirect href="/changer-mot-de-passe" />;
  }

  // Étape 4 : Si le compte (`user`, `parent` ou `child`) n'a pas encore validé l'assistant d'onboarding, redirige vers `/onboarding`
  if (!me.onboarded) {
    return <Redirect href="/onboarding" />;
  }

  // Étape 5 : Pour tout utilisateur authentifié et initié (`parent`, `child` ou `user`), redirection vers l'espace principal `/(tabs)`
  return <Redirect href="/(tabs)" />;
}
