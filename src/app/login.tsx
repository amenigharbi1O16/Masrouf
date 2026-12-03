/**
 * FICHIER : src/app/login.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-022
 * ÉCRAN : ECRAN-AUTH-01 (Écran de Connexion à Masrouf)
 *
 * MISSION DU FICHIER :
 * Permettre à tous les profils (Utilisateur standard, Parent, Enfant) de s'authentifier de façon sécurisée :
 * 1. Propose le sélecteur de langue interactif trilingue (`عربي / FR / ANG`) au sommet.
 * 2. Vérifie la présence des identifiants (email et mot de passe).
 * 3. Hache le mot de passe saisi avec le sel stocké et compare au hachage de la table `users` dans SQLite.
 * 4. Authentifie localement via hash SHA-256 (tous les comptes actifs de Masrouf accèdent directement).
 * 5. Si les identifiants sont valides : initialise la session locale et déclenche la redirection automatique
 *    (vers `/changer-mot-de-passe`, `/onboarding` ou `/(tabs)` selon l'état du compte).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est la porte d'entrée sécurisée de Masrouf. Il garantit la protection stricte des données personnelles
 * sans faire appel à un serveur cloud, assurant un fonctionnement 100% hors-ligne.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Le sélecteur de langue trilingue (`LanguageSelector`) au sommet.
 * - Le surtitre 'MASROUF · GESTION DU BUDGET FAMILIAL'.
 * - Un grand cartouche hero banner vert forêt (#112B28) de 176px avec une feuille vert menthe (#D9EEDD) et un mot d'accueil.
 * - Le titre de section 'Se connecter' avec une phrase explicative.
 * - Une bannière d'alerte rouge en cas d'identifiants erronés ou de compte suspendu.
 * - Le champ 'Email' (clavier email optimisé) et le champ 'Mot de passe' (avec masquage des caractères).
 * - Le grand bouton vert 'Se connecter' avec indicateur de chargement (spinner).
 * - Le bouton secondaire clair 'Créer un compte' redirigeant vers `/inscription`.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : bibliothèque d'icônes vectorielles du socle d'authentification.
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : récupération de l'email/statut après inscription et navigation vers `/inscription` ou l'accueil cible.
 * - `react` (`useState`) : gestion réactive des champs email/mot de passe, de l'erreur et du chargement.
 * - `react-native` (`Text`, `View`) : mise en forme du hero banner vert forêt `#112B28` et du texte d'accueil blanc.
 * - `MasroufLogo` & `LanguageSelector` : logo vectoriel menthe dans le bandeau vert et sélecteur trilingue en haut de l'écran.
 * - `Screen` & UI (`AlertBanner`, `Body`, `Button`, `Eyebrow`, `Input`, `SectionTitle`) : conteneur défilable, bannières vertes/rouges, champs et boutons.
 * - `colors`, `useAuth`, `homeRouteFor`, `useTranslation`, `isValidLoginEmail` : charte, authentification SHA-256 locale, routage par rôle, i18n RTL et contrôle du format email.
 */

// Icônes vectorielles Ionicons disponibles pour les composants d'authentification
import { Ionicons } from '@expo/vector-icons';
// Hooks Expo Router : `useLocalSearchParams` lit `?registered=1&email=...` après inscription, `useRouter` navigue vers `/inscription` ou remplace la route après connexion
import { useLocalSearchParams, useRouter } from 'expo-router';
// React core et hook `useState` pour piloter les saisies, l'alerte rouge et l'indicateur de chargement du bouton
import React, { useState } from 'react';
// Composants de base React Native : `View` dessine le cartouche hero vert forêt (#112B28) et `Text` affiche le titre blanc de bienvenue
import { Text, View } from 'react-native';
// Logo officiel Masrouf vectoriel botanique (affiché en variante claire `mint` à l'intérieur du cartouche sombre)
import { MasroufLogo } from '@/components/MasroufLogo';
// Sélecteur de langue interactif supérieur (affiche les boutons `عربي / FR / EN` tout en haut de l'écran)
import { LanguageSelector } from '@/components/LanguageSelector';
// Conteneur d'écran défilable sans barre supérieure native (`plain`), avec gestion du clavier et fond chaud `#FBFAF6`
import { Screen } from '@/components/Screen';
// Composants atomiques affichés à l'écran : bannières succès/erreur (`AlertBanner`), surtitre (`Eyebrow`), titre (`SectionTitle`), texte (`Body`), champs (`Input`) et boutons (`Button`)
import {
  AlertBanner,
  Body,
  Button,
  Eyebrow,
  Input,
  SectionTitle,
} from '@/components/ui';
// Constantes de thème (couleurs vert forêt `#112B28` pour le hero banner et blanc `#FFFFFF` pour le texte)
import { colors } from '@/constants/theme';
// Hook d'authentification sécurisée connecté à SQLite (vérifie email + hash SHA-256 localement hors-ligne)
import { useAuth } from '@/utils/auth';
// Détermination de la route d'accueil prioritaire selon le rôle (`user`, `parent`, `child`) et le statut (`mustChangePassword`, `onboarded`)
import { homeRouteFor } from '@/utils/session';
// Système d'internationalisation (`t`), détection RTL (`isRTL`) et `changerLangue` pour appliquer la langue enregistrée du compte
import { Langue, useTranslation } from '@/utils/i18n';
// Validation du format d'email autorisé à la connexion (adresse Gmail ou compte local existant)
import { isValidLoginEmail } from '@/utils/security';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'état et l'affichage du formulaire de connexion utilisateur.
 *
 * RÔLE DANS L'APPLICATION :
 * Valide les saisies, déclenche la vérification du hachage de mot de passe dans SQLite et initialise la session.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue complète avec le hero banner vert, les champs de connexion et les boutons d'action.
 */
export default function LoginScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Paramètres passés lors d'une redirection (ex: après inscription réussie)
  const params = useLocalSearchParams<{ registered?: string; email?: string }>();
  // Méthode de connexion fournie par le contexte d'authentification
  const { login } = useAuth();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL, changerLangue } = useTranslation();

  // États locaux des champs de saisie (email pré-rempli automatiquement si redirection depuis `/inscription`)
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  // État local du message d'erreur affiché dans la bannière rouge `AlertBanner`
  const [error, setError] = useState('');
  // État local indiquant si la vérification cryptographique est en cours (affiche le spinner dans le bouton vert)
  const [busy, setBusy] = useState(false);

  /**
   * MISSION DE LA FONCTION :
   * Authentifier l'utilisateur auprès du moteur de persistance SQLite et naviguer instantanément.
   *
   * RÔLE DANS L'APPLICATION :
   * Appelle `login(email, password)` qui compare les empreintes cryptographiques dans SQLite,
   * déverrouille la session en mémoire et redirige directement l'utilisateur vers son tableau de bord.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * En cas d'erreur : affiche la bannière rouge (ex: 'Email ou mot de passe incorrect' ou 'Compte suspendu').
   * En cas de succès : transition immédiate et fluide vers `/(admin)/dashboard` ou `/(tabs)`.
   */
  const submit = async () => {
    // Vérification que les champs ne sont pas vides
    if (!email.trim() || !password) {
      // Affichage du message d'erreur si l'un des champs est manquant
      setError(`${t('erreur')} : ${t('connexion_sous_titre')}`);
      // Arrêt prématuré de la soumission
      return;
    }

    // Validation du format d'email (doit être un Gmail valide ou un compte existant du système)
    if (!isValidLoginEmail(email)) {
      setError(t('erreur_email_gmail_requis'));
      return;
    }

    // Effacement de l'éventuelle erreur précédente
    setError('');
    // Début de l'animation de chargement sur le bouton
    setBusy(true);
    // Exécution de l'authentification dans SQLite
    const res = await login(email, password);
    // Fin de l'animation de chargement
    setBusy(false);

    // Si les identifiants sont invalides ou si le compte est suspendu
    if (!res.ok) {
      // Affichage du message d'erreur retourné par le store
      setError(res.error ?? t('erreur'));
      // Arrêt de la procédure de connexion
      return;
    }

    // En cas de succès, redirection explicite et immédiate vers l'espace cible
    if (res.user) {
      // Synchronisation immédiate de la langue sélectionnée pour toutes les pages de l'application
      if (res.user.langue && (res.user.langue === 'fr' || res.user.langue === 'ar' || res.user.langue === 'en')) {
        await changerLangue(res.user.langue as Langue);
      }
      // Calcul de la destination selon le profil (admin -> /(admin)/dashboard, user -> /(tabs))
      const destination = homeRouteFor(res.user);
      // Remplacement de la route actuelle sans retour possible en arrière vers login
      router.replace(destination as never);
    }
  };

  return (
    // Screen : conteneur plein écran sans en-tête parasite
    <Screen title={t('nom_app')} plain>
      {/* Sélecteur de langue supérieur : permet de basculer en arabe RTL, français ou anglais à tout moment */}
      <LanguageSelector />

      {/* Surtitre avec slogan de l'application en lettres capitales */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('slogan').toUpperCase()}
      </Eyebrow>

      {/* Grand cartouche hero banner vert forêt avec icône de feuille menthe */}
      <View
        style={{
          backgroundColor: colors.forest,
          borderRadius: 24,
          height: 176,
          padding: 24,
          justifyContent: 'space-between',
          alignItems: isRTL ? 'flex-end' : 'flex-start',
        }}
      >
        {/* Logo officiel Masrouf vectoriel en variante menthe pour fond sombre */}
        <MasroufLogo size={46} variant="mint" />
        {/* Message d'accueil en lettres blanches */}
        <Text
          style={{
            color: colors.white,
            fontSize: 27,
            lineHeight: 39,
            fontWeight: '600',
            textAlign: isRTL ? 'right' : 'left',
          }}
        >
          {t('connexion_bienvenue')}
        </Text>
      </View>

      {/* Titre de section principal */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('se_connecter')}
      </SectionTitle>

      {/* Sous-titre descriptif */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('connexion_sous_titre')}
      </Body>

      {/* Bannière de confirmation verte après inscription réussie */}
      {params.registered === '1' && !error ? (
        <AlertBanner
          tone="success"
          title={t('compte_cree_succes_titre')}
          detail={t('compte_cree_succes')}
        />
      ) : null}

      {/* Bannière d'alerte rouge affichée en cas d'erreur d'identifiants */}
      {error ? (
        <AlertBanner tone="danger" title={t('erreur')} detail={error} />
      ) : null}

      {/* Champ de saisie pour l'adresse email avec format d'exemple clair (efface l'erreur dès la frappe) */}
      <Input
        label={t('email')}
        value={email}
        onChangeText={(tVal) => {
          setEmail(tVal);
          setError('');
        }}
        keyboardType="email-address"
        placeholder="name@gmail.com"
      />

      {/* Champ de saisie masqué pour le mot de passe secret (efface l'erreur dès la frappe) */}
      <Input
        label={t('mot_de_passe')}
        value={password}
        onChangeText={(tVal) => {
          setPassword(tVal);
          setError('');
        }}
        secure
        placeholder={t('placeholder_mdp')}
      />

      {/* Bouton vert forêt : déclenche la tentative de connexion et affiche un spinner tant que `busy` est vrai */}
      <Button label={t('se_connecter')} onPress={submit} loading={busy} />

      {/* Bouton secondaire clair : permet aux nouveaux membres d'ouvrir la page d'inscription `/inscription` */}
      <Button
        label={t('creer_compte')}
        variant="secondary"
        onPress={() => router.push('/inscription')}
      />
    </Screen>
  );
}
