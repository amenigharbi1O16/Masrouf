/**
 * FICHIER : src/components/AppDrawer.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-040 (Variante Utilisateur)
 * COMPOSANT : AppDrawer (Menu Tiroir Latéral Utilisateur)
 *
 * MISSION DU FICHIER :
 * Préparer la configuration spécifique des liens et du sous-titre de rôle pour les comptes
 * non-parents (Utilisateur personnel et Enfant), puis déléguer l'affichage animé au composant
 * générique `SideDrawer`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Monté dans la navigation principale pour tout compte standard ou enfant, il permet d'accéder
 * d'un geste à toutes les sections clés (y compris les écrans hors barre d'onglets comme `/points`
 * et `/notifications`).
 *
 * RÔLE DU COMPOSANT :
 * Configure et alimente le menu tiroir latéral pour les profils Utilisateur standard et Enfant (7 rubriques) :
 * - Accueil (`/(tabs)`)
 * - Produits (`/(tabs)/produits`)
 * - Calendrier (`/(tabs)/calendrier`)
 * - Analyses (`/(tabs)/analyses`)
 * - Points et niveaux (`/points`)
 * - Notifications (`/notifications`, avec compteur de non-lus)
 * - Réglages (`/(tabs)/reglages`)
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Affiche via `SideDrawer` un panneau coulissant vert forêt contenant :
 * - L'en-tête utilisateur avec le sous-titre de rôle « Compte Personnel » ou « Compte Enfant ».
 * - Les 7 rubriques cliquables avec icônes `Ionicons` et pastille numérique sur « Notifications »
 *   lorsque `unreadNotificationsCount > 0`.
 * - En bas du tiroir, le sélecteur de langue et le bouton de déconnexion gérés par `SideDrawer`.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : support de définition du composant fonctionnel JSX.
 * - `@/state/store` (`useStore`) : lecture du profil connecté (`me`) et du nombre de notifications non lues.
 * - `@/utils/i18n` (`useTranslation`) : traduction des 7 libellés de navigation et du badge de type de compte.
 * - `./SideDrawer` (`SideDrawer`, `DrawerItem`) : composant visuel qui dessine réellement le tiroir animé à l'écran.
 */

// Support React pour le rendu déclaratif JSX du composant
import React from 'react';
// Magasin global : fournit `me` (détection compte enfant vs personnel) et `unreadNotificationsCount` (badge affiché sur Notifications)
import { useStore } from '@/state/store';
// Système d'internationalisation : traduit le sous-titre de compte et les 7 libellés affichés dans le tiroir
import { useTranslation } from '@/utils/i18n';
// Composant générique de tiroir latéral (`SideDrawer` affiche le panneau vert forêt complet à l'écran ; `DrawerItem` type chaque ligne)
import { DrawerItem, SideDrawer } from './SideDrawer';

/**
 * Tiroir de navigation pour l'utilisateur régulier et l'enfant.
 * Construit dynamiquement le sous-titre de rôle et les 7 entrées puis rend `SideDrawer`.
 */
export function AppDrawer() {
  // Outil de traduction multilingue des libellés du menu
  const { t } = useTranslation();
  // Récupération de l'utilisateur courant et du nombre de notifications non lues pour alimenter la pastille
  const { me, unreadNotificationsCount } = useStore();

  // Détection du type de compte : si c'est un compte enfant, badge "Compte Enfant", sinon "Compte Personnel"
  const isChild = me?.role === 'child' || me?.accountType === 'child';
  // Sous-titre affiché sous le nom d'utilisateur dans l'en-tête du tiroir
  const subtitle = isChild
    ? (t('compte_enfant') || 'Compte Enfant')
    : (t('compte_personnel') || 'Compte Personnel');

  // Liste des 7 destinations utilisateur avec libellés traduits, icônes Ionicons et routes Expo Router
  const items: DrawerItem[] = [
    {
      // 1. Écran d'accueil (tableau de bord du budget) avec icône maison
      label: t('accueil'),
      icon: 'home-outline',
      href: '/(tabs)',
    },
    {
      // 2. Catalogue des produits et prix unitaires avec icône sac de courses
      label: t('produits'),
      icon: 'bag-outline',
      href: '/(tabs)/produits',
    },
    {
      // 3. Vue calendrier et historique des dépenses avec icône calendrier
      label: t('calendrier'),
      icon: 'calendar-outline',
      href: '/(tabs)/calendrier',
    },
    {
      // 4. Graphiques et répartition des dépenses avec icône histogramme
      label: t('analyses'),
      icon: 'stats-chart-outline',
      href: '/(tabs)/analyses',
    },
    {
      // 5. Destination vers la page des points et récompenses avec icône trophée
      label: t('points'),
      icon: 'trophy-outline',
      href: '/points',
    },
    {
      // 6. Centre de notifications budgétaires et alertes avec icône cloche et pastille de non-lus
      label: t('notifications'),
      icon: 'notifications-outline',
      href: '/notifications',
      badge: unreadNotificationsCount,
    },
    {
      // 7. Destination vers la page des réglages avec icône engrenage
      label: t('reglages'),
      icon: 'settings-outline',
      href: '/(tabs)/reglages',
    },
  ];

  // Délègue tout l'affichage visuel (voile, panneau vert forêt, liste, langue, déconnexion) au composant SideDrawer
  return <SideDrawer items={items} subtitle={subtitle} />;
}
