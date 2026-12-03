/**
 * FICHIER : src/app/_layout.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-001
 * COMPOSANT : RootLayout & Gate (Structure Racine et Gardien de Navigation)
 *
 * MISSION DU FICHIER :
 * Être le chef d'orchestre de l'application Masrouf :
 * 1. Initialise les 3 contextes racine indispensables :
 *    - `SafeAreaProvider` : calcule en temps réel les marges de l'encoche (Notch), Dynamic Island et barre d'accueil.
 *    - `StoreProvider` : ouvre la base SQLite `masrouf.db`, exécute les migrations et hydrate l'état réactif en mémoire.
 *    - `DrawerProvider` : gère l'état ouvert/fermé du menu tiroir latéral sans barre d'onglets inférieure.
 * 2. Implémente le gardien de navigation `Gate` qui contrôle l'accès aux routes selon l'état de session :
 *    - Non connecté -> redirection vers `/welcome` (hors routes publiques `/welcome`, `/login`, `/inscription`, `/manuel-utilisation`).
 *    - Réinitialisation requise (`mustChangePassword === true`) -> forçage vers `/changer-mot-de-passe`.
 *    - Utilisateur non encore initié (`onboarded === false`) -> redirection vers `/onboarding`.
 *    - Accès à `/(admin)` par un profil non-Parent (ni `parent`, ni `'admin'` hérité) -> blocage et retour vers `/(tabs)`.
 *    - Utilisateur déjà connecté sur écrans auth/onboarding -> redirection vers `/(tabs)`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est le garant de la sécurité absolue (RBAC) et de l'expérience utilisateur sans saccade.
 * Il élimine tout écran blanc au démarrage en maintenant l'écran de chargement tant que SQLite n'est pas prêt.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Pendant l'initialisation de la base SQLite : l'écran de chargement `LoadingScreen` avec logo et spinner.
 * - En permanence : barre de statut Android/iOS foncée (`dark`) sur fond crème `#FBFAF6` (`Screen`) / `#F5F3ED` (`Stack`),
 *   suppression des en-têtes natifs (`headerShown: false`) et transitions animées fluides (`fade_from_bottom`).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`Stack`, `useRouter`, `useSegments`) : pile d'écrans animée sans en-tête natif et lecture/redirection d'URL.
 * - `expo-status-bar` (`StatusBar`) : affichage des icônes système sombres (heure, batterie, réseau) sur fond clair.
 * - `react` (`useEffect`) : déclenchement réactif du contrôle d'accès à chaque changement de session ou d'URL.
 * - `react-native-safe-area-context` (`SafeAreaProvider`) : gestion des zones sûres (encoche, Dynamic Island, barre système).
 * - `DrawerProvider` & `DrawerHost` : état et rendu visuel du tiroir latéral de navigation.
 * - `LoadingScreen` : écran d'attente animé pendant l'ouverture de SQLite.
 * - `StoreProvider` / `useStore` : base de données SQLite locale et session utilisateur réactive.
 * - `LanguageProvider` : traduction trilingue (FR / AR / EN) et bascule automatique droite-à-gauche (RTL).
 * - `homeRouteFor` : calcul de la route d'accueil adaptée au rôle connecté (`user`, `parent`, `child`).
 */

// Pile de navigation Expo Router (affiche la pile d'écrans animée), hook de redirection et lecture des segments d'URL actifs
import { Stack, useRouter, useSegments } from 'expo-router';
// Barre de statut système : affiche les icônes d'état du téléphone (heure, batterie, signal) en foncé sur fond clair
import { StatusBar } from 'expo-status-bar';
// React core et hook useEffect pour surveiller en continu les changements de session et d'écran
import React, { useEffect } from 'react';
// Conteneur natif verrouillant le sens de mise en page à LTR côté Yoga pour éviter la double inversion RTL
import { View } from 'react-native';
// Fournisseur SafeArea : mesure et propage les marges matérielles (encoche, barre d'accueil) à toute l'application
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Fournisseur de contexte contrôlant l'ouverture/fermeture du menu tiroir latéral affiché par-dessus les écrans
import { DrawerProvider } from '@/components/DrawerContext';
// Hôte visuel qui affiche le tiroir latéral adapté au rôle (Parent ou Utilisateur standard / Enfant) lors du glissement/clic
import { DrawerHost } from '@/components/DrawerHost';
// Écran de chargement plein écran (logo Masrouf + indicateur d'activité) affiché pendant l'ouverture de SQLite
import { LoadingScreen } from '@/components/ui';
// Fournisseur du magasin d'état global connecté à SQLite (donne accès à `ready`, `me` et aux actions métier)
import { StoreProvider, useStore } from '@/state/store';
// Fournisseur global d'internationalisation réactive (gère les textes FR / AR / EN et l'inversion RTL à l'écran)
import { LanguageProvider } from '@/utils/i18n';
// Utilitaire de session calculant la route d'accueil prioritaire selon le profil connecté
import { homeRouteFor } from '@/utils/session';

/**
 * MISSION DU COMPOSANT :
 * Intercepter chaque tentative de navigation et appliquer les règles d'étanchéité et de sécurité.
 *
 * RÔLE DANS L'APPLICATION :
 * Empêche tout utilisateur normal d'accéder aux routes d'administration, force les nouveaux utilisateurs
 * à passer par l'onboarding, et oblige les utilisateurs réinitialisés à changer leur mot de passe.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Rendu transparent qui redirige instantanément l'utilisateur vers la bonne page sans aucun clignotement.
 */
function Gate({ children }: { children: React.ReactNode }) {
  // Récupération de l'état de préparation de SQLite (`ready`), du profil connecté (`me`) et des actions du store
  const { ready, me, actions } = useStore();
  // Outil de navigation impérative permettant de rediriger sans empiler l'écran interdit dans l'historique
  const router = useRouter();
  // Premier segment de l'URL courante (ex: 'welcome', 'login', 'onboarding', '(tabs)', '(admin)')
  const first = (useSegments() as string[])[0];

  // Effet gardien exécuté à chaque changement de disponibilité SQLite, d'état du compte ou de segment de route
  useEffect(() => {
    // Si la base SQLite n'est pas encore prête, attendre la fin de l'initialisation (LoadingScreen reste affiché)
    if (!ready) return;

    // Définition des routes publiques d'authentification et de bienvenue (accessibles sans session active)
    const isAuthRoute =
      first === 'login' || first === 'inscription' || first === 'welcome';

    // CAS 1 : Aucun utilisateur connecté -> redirection vers l'accueil/découverte `/welcome` (sauf pages publiques et manuel)
    if (!me) {
      if (!isAuthRoute && first !== 'manuel-utilisation') {
        router.replace('/welcome');
      }
      return;
    }

    // CAS 2 : Règle Masrouf - Aucun compte n'est jamais suspendu ou bloqué

    // CAS 3 : Mot de passe temporaire (ex: compte Enfant créé/réinitialisé) nécessitant un changement immédiat
    if (me.mustChangePassword) {
      if (first !== 'changer-mot-de-passe') {
        router.replace('/changer-mot-de-passe');
      }
      return;
    }

    // CAS 4 : Utilisateur standard, Parent ou Enfant qui n'a pas encore validé l'onboarding post-inscription
    if (!me.onboarded) {
      if (first !== 'onboarding') {
        router.replace('/onboarding');
      }
      return;
    }

    // Détection du rôle Parent (ou ancien libellé 'admin' conservé pour rétrocompatibilité)
    const isParent = me.role === 'parent' || me.role === 'admin';

    // CAS 5 : Rôle Parent connecté et initié -> redirige vers les onglets principaux s'il se trouve sur auth/onboarding
    if (isParent) {
      if (isAuthRoute || first === 'onboarding') {
        router.replace('/(tabs)');
        return;
      }
      return;
    }

    // CAS 6 : Utilisateur standard (`user`) ou Enfant (`child`) tentant d'accéder aux routes familiales `(admin)` -> blocage vers `/(tabs)`
    if (first === '(admin)') {
      router.replace('/(tabs)');
      return;
    }

    // CAS 7 : Utilisateur standard ou Enfant connecté tentant de revenir vers auth ou onboarding déjà terminé -> retour accueil
    if (isAuthRoute || first === 'onboarding') {
      router.replace(homeRouteFor(me) as never);
    }
  }, [
    ready,
    me?.id,
    me?.active,
    me?.mustChangePassword,
    me?.onboarded,
    me?.role,
    first,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pendant le chargement initial de SQLite, affiche l'écran d'attente complet (`LoadingScreen`) avec logo et spinner
  if (!ready) return <LoadingScreen />;

  // Rendu transparent des routes enfants dès que le contrôle d'accès est validé
  return <>{children}</>;
}

/**
 * MISSION DU COMPOSANT :
 * Envelopper l'application mobile complète avec tous ses fournisseurs de contexte natifs.
 *
 * RÔLE DANS L'APPLICATION :
 * Point d'entrée racine monté par Expo Router au lancement de l'application.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * L'application mobile complète avec fond de thème unifié sable clair (#F5F3ED) et barre de statut sombre.
 */
export default function RootLayout() {
  return (
    // Gestionnaire des marges de sécurité système (Safe Area : encoche, Dynamic Island, barre de gestes)
    <SafeAreaProvider>
      {/* Configuration de la barre de statut système sombre (icônes noires lisibles sur le fond clair #F5F3ED / #FBFAF6) */}
      <StatusBar style="dark" />

      {/* Fournisseur de persistance SQLite (`masrouf.db`) et état global de l'application */}
      <StoreProvider>
        {/* Fournisseur global d'internationalisation réactive (FR / AR / EN + bascule de direction RTL) */}
        <LanguageProvider>
          {/* Fournisseur d'état du menu tiroir latéral accessible depuis l'icône hamburger */}
          <DrawerProvider>
            {/* Gardien de navigation : affiche `LoadingScreen` ou redirige selon le rôle et le statut de session */}
            <View style={{ flex: 1, direction: 'ltr' }}>
              <Gate>
                {/* Pile de navigation Expo Router : masque l'en-tête natif, anime les transitions par fondu montant et applique le fond sable #F5F3ED */}
                <Stack
                  screenOptions={{
                    headerShown: false,
                    animation: 'fade_from_bottom',
                    contentStyle: { backgroundColor: '#F5F3ED' },
                  }}
                />
                {/* Tiroir latéral glissant superposé aux écrans (menu personnalisé Parent ou Utilisateur / Enfant) */}
                <DrawerHost />
              </Gate>
            </View>
          </DrawerProvider>
        </LanguageProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
