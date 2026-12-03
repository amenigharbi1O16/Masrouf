/**
 * FICHIER : src/app/(admin)/_layout.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-002 (Groupe Parent / Famille `(admin)`)
 * COMPOSANT : AdminLayout (Structure du Groupe d'Écrans Familiaux du Parent)
 *
 * MISSION DU FICHIER :
 * Configurer et encapsuler la pile de navigation pour les écrans réservés au profil Parent.
 * Note : Le nom du dossier `(admin)` est conservé pour la compatibilité des routes Expo Router,
 * mais aucun rôle Administrateur n'existe dans Masrouf : seul le profil Parent y accède.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il gère la pile de navigation (Stack) du sous-dossier `(admin)` comprenant : `enfants`,
 * `budget-analyses`, ainsi que les écrans secondaires `dashboard`, `historique` et `confidentialite`.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Masque la barre d'en-tête système par défaut (`headerShown: false`) pour afficher `AppHeader`.
 * - Applique un fond `#F5F3ED` au conteneur `Stack` (avant le rendu de `Screen` en `colors.warm` `#FBFAF6`).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`Stack`) : pile de navigation pour les écrans familiaux du Parent (`enfants`, `budget-analyses`, `dashboard`, `historique`, `confidentialite`).
 * - `react` (`React`) : moteur de rendu JSX du navigateur en pile.
 */

// Pile de navigation Expo Router : affiche et empile les écrans de l'espace Parent sans barre de titre système
import { Stack } from 'expo-router';
// Bibliothèque React nécessaire pour rendre le composant JSX `<Stack>`
import React from 'react';

/**
 * MISSION DE LA FONCTION :
 * Initialiser la pile de navigation des écrans réservés au profil Parent.
 *
 * RÔLE DANS L'APPLICATION :
 * Configure les options communes à toutes les routes familiales du groupe `(admin)`.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un conteneur plein écran fluide sans bordures parasites avec fond #F5F3ED (avant rendu de `Screen`).
 */
export default function AdminLayout() {
  return (
    // Stack : composant de navigation en pile fourni par Expo Router
    <Stack
      screenOptions={{
        // Désactive la barre de titre native grise du système d'exploitation
        headerShown: false,
        // Définit la couleur de fond sable (#F5F3ED) commune à toute la zone administration
        contentStyle: { backgroundColor: '#F5F3ED' },
      }}
    />
  );
}
