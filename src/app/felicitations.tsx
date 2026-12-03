/**
 * FICHIER : src/app/felicitations.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-020
 * ÉCRAN : ECRAN-NOTIF-01 (Célébration et Félicitations de Clôture de Période)
 *
 * MISSION DU FICHIER :
 * Récompenser et motiver l'utilisateur lorsqu'une période budgétaire s'achève sans aucun déficit :
 * 1. Marque immédiatement le budget comme 'célébré' dans la base SQLite locale via `actions.markCelebrated`
 *    pour garantir une stricte idempotence (règle anti-triche : une même période ne peut jamais être récompensée deux fois).
 * 2. Calcule dynamiquement via `pointsFor` (selon `db.pointsRules`) les points de base obtenus et l'éventuel bonus de série consécutive.
 * 3. Affiche le niveau de maîtrise atteint (Apprenti/Débutant, Économe, Expert).
 * 4. Offre un bouton pour consulter son tableau de chasse des succès (`/points`) ou revenir à l'accueil.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est le pivot de la gamification positive de Masrouf. Transformer la rigueur budgétaire
 * en un moment de fierté partagée encourage la persévérance des familles dans la durée.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un grand médaillon circulaire doré or (`colors.gold` #E9B66B) de 96px orné d'un trophée vert forêt (`colors.forest` #112B28) au centre.
 * - Le grand titre 'Bravo !' avec les dates de la période brillamment maîtrisée (ex: 25/10 au 24/11).
 * - Une ligne d'information verte 'Points gagnés' (points de période + bonus éventuel).
 * - Une ligne de cumul 'Total des points' accompagnée du rang traduit (ex: Économe).
 * - Une ligne de bonus de série le cas échéant ('Bonus de série').
 * - Un bouton vert 'Voir mes succès' et un bouton secondaire menthe 'Retour à l'accueil'.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icône trophée (`trophy`, 52px) au centre du médaillon doré.
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : lecture du paramètre `id` de la période célébrée et redirections vers `/points` ou `/(tabs)`.
 * - `react` (`useEffect`) : marquage automatique de la période comme célébrée dès l'ouverture de l'écran.
 * - `react-native` (`Text`, `View`) : mise en page centrée du médaillon 96x96 et du grand titre 26px.
 * - `@/components/Screen`, `@/components/Cards` (`InfoRow`), `@/components/ui` (`Body`, `Button`), `@/constants/theme` (`colors`).
 * - `@/state/store`, `@/state/selectors` (`pointsFor`), `@/utils/format` (`fmtRange`), `@/utils/i18n` (`useTranslation`).
 */

// Icône vectorielle `Ionicons` : affiche le trophée `trophy` (52px) vert forêt à l'intérieur du médaillon circulaire doré
import { Ionicons } from '@expo/vector-icons';
// Hooks Expo Router : `useLocalSearchParams` récupère l'ID optionnel du budget fêté et `useRouter` redirige vers `/points` ou l'accueil
import { useLocalSearchParams, useRouter } from 'expo-router';
// React et hook `useEffect` : déclenche l'appel idempotent `markCelebrated` une fois la période identifiée à l'affichage
import React, { useEffect } from 'react';
// Primitives React Native : `View` dessine le conteneur centré et le médaillon doré 96x96, `Text` affiche le titre 'Bravo !' en 26px
import { Text, View } from 'react-native';
// Composant `InfoRow` : affiche les cartes blanches clé/valeur des points gagnés, du total + rang et du bonus de série
import { InfoRow } from '@/components/Cards';
// Conteneur d'écran Masrouf en mode immersif `plain` (sans barre menu/retour superflue sur fond crème #FBFAF6)
import { Screen } from '@/components/Screen';
// Composants UI : `Body` affiche le texte descriptif de la période réussie et `Button` affiche les boutons d'action vert et menthe
import { Body, Button } from '@/components/ui';
// Palette officielle Masrouf : fournit `colors.gold` (#E9B66B) pour le médaillon et `colors.forest` (#112B28) pour le trophée et les titres
import { colors } from '@/constants/theme';
// Sélecteur `pointsFor` : calcule le total de points, le niveau actuel et le détail de toutes les périodes clôturées depuis SQLite
import { pointsFor } from '@/state/selectors';
// Magasin d'état global connecté à SQLite : fournit `db`, l'utilisateur `me` et l'action `markCelebrated`
import { useStore } from '@/state/store';
// Fonction utilitaire `fmtRange` : formate proprement les dates de début et de fin de la période maîtrisée selon la langue active
import { fmtRange } from '@/utils/format';
// Système d'internationalisation : fournit `t`, `isRTL`, la `langue` active et `traduireNiveau` pour traduire le badge de rang
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran de célébration et d'attribution des récompenses de clôture budgétaire.
 *
 * RÔLE DANS L'APPLICATION :
 * Récupère le budget réussi, enregistre son état célébré dans SQLite et affiche le trophée.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue festive avec le médaillon doré, les points attribués et les options de navigation.
 */
export default function CongratulationsScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Identifiant optionnel du budget célébré transmis dans l'URL
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Extraction des données de la base, de l'utilisateur connecté et des actions
  const { db, me, actions } = useStore();
  // Fonctions de traduction, sens de lecture et traduction des niveaux
  const { t, isRTL, langue, traduireNiveau } = useTranslation();

  // Calcul du solde de points et de l'historique des périodes réussies depuis SQLite
  const pts = me ? pointsFor(db, me) : null;
  // Recherche la période exacte ciblée par le paramètre `id`, sinon la dernière période réussie de l'historique
  const period =
    pts?.periods.find((x) => x.budget.id === id) ??
    [...(pts?.periods ?? [])].reverse().find((x) => x.success);

  /**
   * EFFET DE SÉCURITÉ ANTI-TRICHE (IDEMPOTENCE) :
   * Dès que l'écran s'affiche, on marque immédiatement le budget comme 'célébré' dans la base SQLite.
   * Ainsi, même si l'utilisateur quitte l'application ou recharge la page, les points ne seront plus jamais réattribués.
   */
  useEffect(() => {
    if (period) {
      actions.markCelebrated(period.budget.id);
    }
  }, [period?.budget.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // Screen : conteneur plein écran sans en-tête parasite
    <Screen title={t('felicitations_titre')} plain>
      {/* Bloc centré avec le grand trophée doré */}
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
        {/* Médaillon circulaire doré or (#E9B66B, 96x96, rayon 48) mettant en valeur le trophée */}
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: colors.gold,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Icône trophée vert forêt (`trophy`, 52px) au centre du médaillon */}
          <Ionicons name="trophy" size={52} color={colors.forest} />
        </View>

        {/* Grand titre Bravo en vert forêt (26px) */}
        <Text
          style={{
            fontSize: 26,
            fontWeight: '600',
            color: colors.forest,
            textAlign: 'center',
          }}
        >
          {t('bravo_titre')}
        </Text>

        {/* Message de félicitations : affiche la plage de dates de la période réussie si disponible, sinon un message générique d'encouragement */}
        {period ? (
          <Body style={{ textAlign: 'center' }}>
            {t('terminee_dans_le_budget')} (
            {fmtRange(period.budget.start, period.budget.end, langue)})
          </Body>
        ) : (
          <Body style={{ textAlign: 'center' }}>
            {t('continuer_effort_recompense')}
          </Body>
        )}
      </View>

      {/* Ligne 1 : Points remportés (base + bonus éventuel) pour cette période en vert émeraude ('good') */}
      {period ? (
        <InfoRow
          label={t('points_gagnes_label')}
          value={`+${period.points + period.bonus}`}
          tone="good"
        />
      ) : null}

      {/* Ligne 2 : Cumul global des points et badge textuel du niveau actuel traduit (Apprenti / Économe / Expert) */}
      {pts ? (
        <InfoRow
          label={t('total_points_label')}
          value={`${pts.total}  ·  ${traduireNiveau(pts.level)}`}
        />
      ) : null}

      {/* Ligne 3 : Bonus de fidélité en vert émeraude affiché uniquement si cette période a déclenché un bonus de série */}
      {period && period.bonus > 0 ? (
        <InfoRow
          label={t('bonus_serie_label')}
          value={`+${period.bonus}`}
          tone="good"
        />
      ) : null}

      {/* Bouton principal vert : ouvre le tableau complet des badges, jauges de rang et historiques (`/points`) */}
      <Button
        label={t('voir_mes_succes')}
        onPress={() => router.replace('/points')}
      />

      {/* Bouton secondaire menthe : retour direct vers le tableau de bord d'accueil */}
      <Button
        label={t('retour_a_accueil')}
        variant="secondary"
        onPress={() => router.replace('/(tabs)')}
      />
    </Screen>
  );
}
