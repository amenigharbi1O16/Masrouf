/**
 * FICHIER : src/components/DrawerHost.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-045-HOST
 * COMPOSANT : DrawerHost (Hôte de Montage du Tiroir Latéral)
 *
 * MISSION DU FICHIER / DU COMPOSANT :
 * Monter au sommet de l'arbre visuel le tiroir latéral adapté au profil de l'utilisateur connecté :
 * - Si `me.role === 'parent'` (ou `'admin'` hérité) -> affiche `<AdminDrawer />` (tiroir Parent / Famille).
 * - Si `me.role === 'user'` ou `'child'` -> affiche `<AppDrawer />` (tiroir Utilisateur standard ou Enfant).
 * - Si aucun utilisateur n'est connecté (`!me`) -> ne rend rien (`null`).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Isole le rendu du tiroir de la définition du contexte (`DrawerContext`) pour briser tout cycle de
 * dépendance circulaire (Require cycle) entre `DrawerContext`, `AdminDrawer` et `SideDrawer`, tout en
 * garantissant que le menu correspondant au rôle actif est monté une seule fois à la racine.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Lorsqu'un utilisateur est connecté et que `DrawerContext.visible` vaut `true`, affiche au-dessus
 * de l'écran actif le tiroir coulissant vert forêt (venant de gauche en FR/EN, ou de droite en AR)
 * correspondant au rôle (`AdminDrawer` pour Parent/Admin ou `AppDrawer` pour Utilisateur/Enfant).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : moteur de rendu JSX conditionnel.
 * - `@/state/store` (`useStore`) : lecture de l'utilisateur connecté (`me`) et de son rôle (`me.role`).
 * - `./AdminDrawer` (`AdminDrawer`) : menu tiroir dédié aux parents / administrateurs de foyer.
 * - `./AppDrawer` (`AppDrawer`) : menu tiroir dédié aux utilisateurs standards et aux comptes enfants.
 */

// Importation de React : indispensable pour retourner du JSX (`<AdminDrawer />`, `<AppDrawer />`) ou `null`
import React from 'react';
// Accès au profil de l'utilisateur connecté (`me`) depuis le store global pour connaître son rôle (`parent`, `admin`, `user`, `child`)
import { useStore } from '@/state/store';
// Tiroir affiché à l'écran pour le profil Parent (compte famille) ou Admin : menu latéral de pilotage familial
import { AdminDrawer } from './AdminDrawer';
// Tiroir affiché à l'écran pour les utilisateurs réguliers (`user`) et les enfants (`child`) : menu latéral personnel
import { AppDrawer } from './AppDrawer';

/**
 * Composant hôte montant le tiroir latéral approprié selon le rôle de l'utilisateur connecté.
 */
export function DrawerHost() {
  // Récupération de l'utilisateur connecté depuis l'état global
  const { me } = useStore();

  // Si aucun utilisateur n'est connecté (ex. écrans de connexion/inscription), aucun tiroir n'est affiché à l'écran
  if (!me) return null;

  // Rendu conditionnel selon le rôle :
  // - `'parent'` ou `'admin'` -> affiche `<AdminDrawer />` (navigation parentale et suivi familial)
  // - `'user'` ou `'child'` -> affiche `<AppDrawer />` (navigation personnelle ou espace enfant)
  return (me.role === 'parent' || me.role === 'admin') ? <AdminDrawer /> : <AppDrawer />;
}
