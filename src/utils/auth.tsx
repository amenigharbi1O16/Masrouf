// ============================================================
// FICHIER : src/utils/auth.tsx
// RÔLE DANS L'APPLICATION :
//   Façade d'authentification légère et ergonomique au-dessus du store global React Native.
//   Expose l'état `user`, le booléen `isAdmin` (rôle 'admin') et les méthodes courantes :
//   `login`, `register`, `logout`, `changePassword`, `setLanguage`.
//
// MISSION DU FICHIER :
//   Simplifier l'accès à l'utilisateur connecté, à son rôle (Parent, Enfant, Utilisateur)
//   et aux actions de session via un hook unique `useAuth()`.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Découple les écrans et layouts de l'organisation interne du store global tout en
//   calculant les drapeaux de permission (`isAdmin`, `isParent`, `isChild`).
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est le badge d'accès de sécurité du bâtiment : il indique qui vous êtes,
//   si vous avez le profil Parent (`parent`), Enfant (`child`) ou Utilisateur standard (`user`),
//   et vous permet de vous identifier auprès de n'importe quel guichet de l'application.
//
// IMPACT SUR L'INTERFACE / IMPACT DANS L'INTERFACE UTILISATEUR :
//   Détermine quels écrans sont accessibles (navigation protégée), affiche le bon tiroir
//   (AdminDrawer ou AppDrawer) et personnalise le prénom sur le tableau de bord.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `@/state/store` : hook `useStore` donnant accès à la session `me`, à `ready` et aux `actions`.
// ============================================================

// Hook du store global Masrouf exposant l'utilisateur actif (`me`), l'état de préparation (`ready`) et les actions
// Aide à synchroniser l'affichage des écrans protégés, le nom affiché dans l'en-tête et la navigation selon le rôle
import { useStore } from '@/state/store';

/**
 * MISSION DE LA FONCTION : useAuth
 *   Hook personnalisé donnant un accès direct et réactif à l'utilisateur actuellement connecté,
 *   à son statut de rôle (`isAdmin`), et aux fonctions d'authentification.
 *
 * RÔLE DANS L'APPLICATION :
 *   Consommé par les layouts (`_layout.tsx`), les formulaires de connexion et les en-têtes
 *   pour adapter instantanément l'affichage selon les privilèges du compte.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Alimente le nom de l'utilisateur sur la page d'accueil, affiche l'icône de profil
 *   et pilote la redirection selon le profil (Parent / Utilisateur / Enfant) vers `/(tabs)` ou `/(admin)`.
 */
export function useAuth() {
  const { me, ready, actions } = useStore();
  return {
    // Profil complet de l'utilisateur connecté (null si déconnecté), affiché dans le profil et le tableau de bord
    user: me,
    // Indique si l'initialisation SQLite/session est terminée (évite d'afficher la page login pendant le chargement)
    ready,
    // Le rôle Parent ('parent' ou alias historique 'admin') a accès aux fonctionnalités familiales
    isAdmin: me?.role === 'parent' || me?.role === 'admin',
    // Booléens pratiques pour distinguer les rôles et adapter les menus/écrans visibles
    isParent: me?.role === 'parent' || me?.role === 'admin' || me?.accountType === 'family',
    isChild: me?.role === 'child' || me?.accountType === 'child',
    // Action de connexion déclenchée depuis l'écran de login
    login: actions.login,
    // Action d'inscription créant un compte utilisateur ou familial
    register: actions.register,
    // Action de déconnexion réinitialisant la session et redirigeant vers l'accueil d'authentification
    logout: actions.logout,
    // Action de modification du mot de passe depuis les paramètres de sécurité
    changePassword: actions.changePassword,
    // Action de mise à jour de la langue associée au profil utilisateur
    setLanguage: actions.setLanguage,
    // Point d'extension asynchrone conservé pour compatibilité d'appel lors d'un rafraîchissement manuel
    refreshUser: async () => { },
  };
}
