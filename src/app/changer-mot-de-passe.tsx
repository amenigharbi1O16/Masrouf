/**
 * FICHIER : src/app/changer-mot-de-passe.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-017
 * ÉCRAN : ECRAN-AUTH-03 (Changement et Sécurisation de Mot de Passe)
 *
 * MISSION DU FICHIER :
 * Permettre à un utilisateur (Standard, Parent ou Enfant) de définir un nouveau mot de passe :
 * 1. Cas obligatoire : suite à la création ou réinitialisation du mot de passe d'un compte Enfant par le Parent
 *    (`mustChangePassword = 1`). Dans ce cas, la flèche de retour arrière est verrouillée pour obliger
 *    l'utilisateur à sécuriser son compte avant d'accéder à ses données financières.
 * 2. Cas volontaire : initié depuis les paramètres du compte (`/reglages`).
 * 3. Vérifie l'ancien mot de passe, applique les règles de sécurité en temps réel (8 caractères min, 1 chiffre, concordance),
 *    génère un nouveau sel cryptographique, met à jour le hash SHA-256 dans SQLite et remet `mustChangePassword` à 0.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est le garant de la sécurité des comptes dans Masrouf. Il empêche l'utilisation prolongée
 * d'un mot de passe provisoire initialisé par le Parent pour son enfant et garantit sa confidentialité.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre 'Sécuriser le compte' (si obligatoire) ou 'Changer le mot de passe' (si volontaire).
 * - Une bannière bleue d'information si le changement est imposé par le système.
 * - Trois champs de formulaire avec masquage de sécurité des caractères :
 *   1. 'Mot de passe actuel' (ou 'Mot de passe temporaire').
 *   2. 'Nouveau mot de passe'.
 *   3. 'Confirmer le nouveau mot de passe'.
 * - Trois indicateurs dynamiques de règles de sécurité avec coches vertes '✓' ou cercles gris '○' :
 *   'Au moins 8 caractères', 'Contient au moins un chiffre' et 'Mots de passe identiques'.
 * - Un grand bouton vert 'Enregistrer le nouveau mot de passe', désactivé tant que les 3 règles ne sont pas vertes.
 * - Un bouton secondaire 'Se déconnecter' si le changement est obligatoire.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useRouter`) : retour vers les réglages après un changement volontaire de mot de passe.
 * - `react` (`useState`) : gestion des 3 champs de mot de passe, du message d'erreur et de l'état d'envoi.
 * - `react-native` (`View`) : conteneur de mise en page React Native importé sur le socle de l'écran.
 * - `Screen` : conteneur principal affichant le titre adapté (`Sécuriser le compte` ou `Changer le mot de passe`) et verrouillant le bouton retour si `mandatory` est actif.
 * - `AlertBanner`, `Button`, `Eyebrow`, `Input` : bannière bleue d'information obligatoire, bannière rouge d'erreur, champs masqués et boutons d'action.
 * - `colors`, `useStore`, `useTranslation`, `@/utils/security` : palette, mise à jour SHA-256 du mot de passe dans SQLite, i18n RTL et règles de validation forte.
 */

// Hook de navigation Expo Router : permet de revenir à l'écran Réglages (`router.back()`) après un changement volontaire
import { useRouter } from 'expo-router';
// React core et hook `useState` : pilotent les 3 champs secrets, l'erreur affichée et l'animation de chargement du bouton
import React, { useState } from 'react';
// Composant de conteneur React Native de base disponible pour structurer la vue
import { View } from 'react-native';
// Conteneur d'écran avec défilement, gestion du clavier et verrouillage conditionnel du retour arrière quand `mandatory` vaut true
import { Screen } from '@/components/Screen';
// Composants atomiques affichés à l'écran : bannières bleue/rouge (`AlertBanner`), surtitre (`Eyebrow`), champs masqués (`Input`) et boutons (`Button`)
import { AlertBanner, Button, Eyebrow, Input } from '@/components/ui';
// Constantes de thème Masrouf (palette de couleurs de l'interface)
import { colors } from '@/constants/theme';
// Magasin d'état global connecté à SQLite (fournit le profil `me` avec `mustChangePassword` ainsi que `actions.changePassword` et `actions.logout`)
import { useStore } from '@/state/store';
// Système d'internationalisation (`t`) et détection RTL (`isRTL`) pour aligner le surtitre et traduire les messages
import { useTranslation } from '@/utils/i18n';
// Moteur de validation de mot de passe fort : vérifie la solidité (`passwordChecks`) et liste les critères manquants traduits (`getMissingPasswordRequirements`)
import { getMissingPasswordRequirements, passwordChecks } from '@/utils/security';

/**
 * MISSION DU COMPOSANT :
 * Gérer le formulaire de mise à jour du mot de passe avec validation dynamique.
 *
 * RÔLE DANS L'APPLICATION :
 * Contrôle la solidité du mot de passe et synchronise la nouvelle empreinte de sécurité avec SQLite.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue complète avec les 3 champs masqués, la liste de contrôle des règles de sécurité et les boutons d'action.
 */
export default function ChangePasswordScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Extraction du profil utilisateur connecté (`me`) et des actions de sécurité (`changePassword`, `logout`)
  const { me, actions } = useStore();
  // Fonctions de traduction et sens de lecture (LTR / RTL)
  const { t, isRTL } = useTranslation();

  // Détermine si le changement est imposé (ex: compte Enfant créé ou réinitialisé avec mot de passe temporaire)
  const mandatory = !!me?.mustChangePassword;

  // États locaux des 3 champs du formulaire (mot de passe actuel/temporaire, nouveau mot de passe, confirmation)
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  // État du message d'erreur affiché dans la bannière rouge `AlertBanner`
  const [error, setError] = useState('');
  // État indiquant que le hachage et l'écriture SQLite sont en cours (active le spinner du bouton vert)
  const [busy, setBusy] = useState(false);

  // Évaluation en temps réel de la conformité des critères de sécurité et de la concordance des saisies
  const c = passwordChecks(next, confirm);

  /**
   * MISSION DE LA FONCTION :
   * Valider l'ancien mot de passe et persister la nouvelle empreinte cryptographique dans SQLite.
   *
   * RÔLE DANS L'APPLICATION :
   * Appelle `actions.changePassword(current, next)` qui vérifie le mot de passe actuel contre SQLite,
   * calcule le nouveau hachage salé et repasse `mustChangePassword` à 0.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * En cas d'ancien mot de passe erroné : affiche la bannière rouge d'erreur.
   * En cas de succès : redirige automatiquement vers le tableau de bord sans écran blanc.
   */
  const submit = async () => {
    // Vérification des critères de sécurité du mot de passe
    if (!c.allValid) {
      const missing = getMissingPasswordRequirements(next, t);
      setError(
        missing.length > 0
          ? `${t('erreur_mot_de_passe_exigences')} : ${missing.join(', ')}`
          : t('erreur_mot_de_passe_exigences')
      );
      return;
    }

    // Vérification de la concordance avec la confirmation
    if (!c.match) {
      setError(t('regle_identiques'));
      return;
    }

    // Début de l'animation de chargement
    setBusy(true);
    const res = await actions.changePassword(current, next);
    setBusy(false);

    // Si l'ancien mot de passe ne correspond pas au hash SQLite
    if (!res.ok) {
      setError(res.error ?? t('mdp_non_modifie'));
      return;
    }

    // Si le changement était imposé : le gardien Gate détecte la fin de mustChangePassword et redirige
    if (mandatory) return;
    // Si c'était un changement volontaire : on revient à l'écran précédent des réglages
    router.back();
  };

  return (
    // Conteneur plein écran : masque le bouton retour (`back={!mandatory}`) et passe en mode `plain` si changement imposé
    <Screen
      title={mandatory ? t('securiser_compte') : t('changer_mot_de_passe')}
      back={!mandatory}
      plain={mandatory}
    >
      {/* Surtitre majuscule expliquant le contexte (mise à jour obligatoire vs sécurité volontaire) */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {mandatory
          ? t('mise_a_jour_mdp_requise')
          : t('securite_compte')}
      </Eyebrow>

      {/* Bannière d'information bleue affichée uniquement lorsque le changement est obligatoire (mot de passe temporaire Enfant) */}
      {mandatory ? (
        <AlertBanner
          tone="info"
          title={t('remplacer_mdp_temporaire')}
          detail={t('choisir_nouveau_mdp_continuer')}
        />
      ) : null}

      {/* Bannière rouge d'alerte affichée si l'ancien mot de passe est incorrect ou les critères non respectés */}
      {error ? (
        <AlertBanner
          tone="danger"
          title={t('mdp_non_modifie')}
          detail={error}
        />
      ) : null}

      {/* Champ 1 : Mot de passe actuel (ou code temporaire donné par le Parent) avec saisie masquée */}
      <Input
        label={
          mandatory
            ? t('mot_de_passe_temporaire_titre')
            : t('mot_de_passe_actuel')
        }
        value={current}
        onChangeText={setCurrent}
        secure
      />

      {/* Champ 2 : Nouveau mot de passe secret masqué avec indice de format attendu */}
      <Input
        label={t('nouveau_mot_de_passe')}
        value={next}
        onChangeText={setNext}
        secure
        placeholder={t('placeholder_mdp')}
      />

      {/* Champ 3 : Confirmation masquée du nouveau mot de passe */}
      <Input
        label={t('confirmer_nouveau_mdp')}
        value={confirm}
        onChangeText={setConfirm}
        secure
        placeholder={t('placeholder_confirmer_mdp')}
      />

      {/* Bouton vert forêt : enregistre le nouveau mot de passe (désactivé tant que l'un des 3 champs est vide) */}
      <Button
        label={t('enregistrer_nouveau_mdp')}
        onPress={submit}
        loading={busy}
        disabled={!current || !next || !confirm}
      />

      {/* Bouton secondaire clair affiché uniquement en mode obligatoire pour permettre de se déconnecter */}
      {mandatory ? (
        <Button
          label={t('se_deconnecter')}
          variant="secondary"
          onPress={actions.logout}
        />
      ) : null}
    </Screen>
  );
}
