/**
 * FICHIER : src/app/points.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-030
 * ÉCRAN : ECRAN-USER-01 (Points, Niveaux et Gamification)
 *
 * MISSION DU FICHIER :
 * Présenter le tableau d'honneur et de progression de l'utilisateur :
 * 1. Niveau actuel (Apprenti, Économe, Expert).
 * 2. Solde cumulé de points et points manquants pour passer au niveau supérieur.
 * 3. Jauge de progression visuelle vert menthe proportionnelle au palier suivant.
 * 4. Séries de réussites consécutives (série en cours et record historique).
 * 5. Historique complet de toutes les périodes de budget passées avec le statut (réussi avec trophée ou dépassé avec croix).
 * 6. Bouton d'accès direct au trophée de la dernière période clôturée avec succès (`/felicitations`).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il valorise la fidélité et la discipline financière de l'utilisateur. En voyant sa jauge monter
 * et son rang s'élever, l'utilisateur prend plaisir à enregistrer ses dépenses avec rigueur.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre 'Points et progrès' et flèche de retour.
 * - Le surtitre 'VOS HABITUDES RÉCOMPENSÉES'.
 * - Un grand cartouche hero banner vert forêt (#112B28) affichant le rang (ex: Économe) en grands caractères blancs,
 *   le total de points et une barre de progression horizontale vert menthe (#D9EEDD).
 * - Deux lignes d'information : 'Série actuelle' (ex: 2 périodes) et 'Meilleure série' (ex: 4 périodes).
 * - Un texte explicatif rappelant les règles dynamiques d'attribution des points (`db.pointsRules` : récompense par période tenue, bonus de série et seuils Économe/Expert).
 * - La liste des périodes passées sous forme de cartes `TransactionRow` avec icône trophée (`trophy-outline`) si réussie ou croix (`close-circle-outline`) si dépassée.
 * - Un bouton vert 'Voir ma dernière récompense' (affiché dès qu'au moins une période est réussie).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useRouter`) : navigation vers l'écran de trophée `/felicitations` pour la dernière période réussie.
 * - `react` : moteur JSX du composant fonctionnel.
 * - `react-native` (`Text`, `View`) : mise en page du hero banner vert forêt, textes de rang/points et jauge de progression horizontale.
 * - `@/components/Screen`, `@/components/Cards` (`InfoRow`, `TransactionRow`), `@/components/ui` (`Body`, `Button`, `EmptyState`, `Eyebrow`, `SectionTitle`).
 * - `@/constants/theme` (`colors`, `radius`), `@/state/store`, `@/state/selectors` (`pointsFor`), `@/utils/format` (`fmtRange`), `@/utils/i18n`.
 */

// Hook `useRouter` d'Expo Router : ouvre l'écran de célébration `/felicitations` avec l'ID de la dernière période réussie
import { useRouter } from 'expo-router';
// Bibliothèque React pour définir le composant d'écran et son arbre JSX
import React from 'react';
// Primitives React Native : `View` construit la carte hero banner vert forêt et les deux couches de la jauge de progression ; `Text` affiche le niveau (30px) et le solde de points
import { Text, View } from 'react-native';
// Composants de cartes : `InfoRow` affiche les compteurs de série (actuelle/meilleure) et `TransactionRow` affiche chaque période clôturée avec trophée/croix et gain
import { InfoRow, TransactionRow } from '@/components/Cards';
// Conteneur d'écran `Screen` : affiche l'en-tête avec titre 'Points et progrès' + flèche retour sur fond crème #FBFAF6 défilable
import { Screen } from '@/components/Screen';
// Composants UI : `Eyebrow` (surtitre), `Body` (règles de points), `SectionTitle` (titre historique), `EmptyState` (carte vide si aucune période finie) et `Button` (bouton récompense)
import {
  Body,
  Button,
  EmptyState,
  Eyebrow,
  SectionTitle,
} from '@/components/ui';
// Constantes de thème : fournit `colors.forest` (fond hero), `colors.mint` (jauge et sous-titres), `colors.track` (piste jauge), `colors.white` et `radius.hero` (24px)
import { colors, radius } from '@/constants/theme';
// Sélecteur `pointsFor` : évalue toutes les périodes clôturées dans SQLite pour calculer le total, le rang, les séries et le prochain palier
import { pointsFor } from '@/state/selectors';
// Magasin d'état global connecté à SQLite : fournit l'instantané `db` (dont `db.pointsRules`) et l'utilisateur connecté `me`
import { useStore } from '@/state/store';
// Fonction utilitaire `fmtRange` : formate les dates début/fin de chaque période clôturée selon la langue active
import { fmtRange } from '@/utils/format';
// Système d'internationalisation : fournit `t`, `isRTL`, `langue` et `traduireNiveau` pour traduire les rangs (Beginner/Saver/Expert)
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran de progression de gamification de l'utilisateur.
 *
 * RÔLE DANS L'APPLICATION :
 * Exécute l'algorithme d'évaluation des points depuis les tables `budgets` et `purchases`
 * et structure la progression en paliers dynamiques.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue complète avec le hero banner de niveau, les compteurs de série et l'historique des trophées.
 */
export default function PointsScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Extraction des données de la base et du profil utilisateur connecté
  const { db, me } = useStore();
  // Fonctions de traduction, sens de lecture et traduction des niveaux de gamification
  const { t, isRTL, langue, traduireNiveau } = useTranslation();

  // Sécurité : si la session est expirée
  if (!me) return null;

  // Calcul instantané du bilan de gamification complet de l'utilisateur
  const p = pointsFor(db, me);
  // Lecture des règles en vigueur dans les paramètres système
  const r = db.pointsRules;

  // Calcul du ratio de remplissage de la jauge (entre 0 et 1) vers le palier supérieur
  const progress = p.next ? Math.min(1, p.total / p.next.at) : 1;
  // Recherche chronologique de la dernière période réussie
  const latest = [...p.periods].reverse().find((x) => x.success);

  return (
    // Screen : conteneur assurant les marges physiques et le défilement fluide
    <Screen title={t('points_et_progres')} back>
      {/* Surtitre explicatif en lettres capitales */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('vos_habitudes_recompensees')}
      </Eyebrow>

      {/* Hero banner vert forêt (#112B28, coins arrondis 24px) affichant le badge de rang, le total de points et la jauge de progression */}
      <View
        style={{
          backgroundColor: colors.forest,
          borderRadius: radius.hero,
          padding: 24,
          gap: 6,
          // Aligne les textes du badge à droite en arabe RTL, à gauche en français/anglais
          alignItems: isRTL ? 'flex-end' : 'flex-start',
        }}
      >
        {/* Surtitre discret 'Niveau actuel' en vert menthe (12px) */}
        <Text style={{ color: colors.mint, fontSize: 12, fontWeight: '500' }}>
          {t('niveau_actuel')}
        </Text>
        {/* Nom du rang actuel traduit (Apprenti/Débutant, Économe ou Expert) en grands caractères blancs (30px gras) */}
        <Text style={{ color: colors.white, fontSize: 30, fontWeight: '700' }}>
          {traduireNiveau(p.level)}
        </Text>
        {/* Compteur de points cumulés suivi soit des points manquants vers le prochain rang, soit de la mention niveau maximal */}
        <Text style={{ color: colors.mint, fontSize: 14 }}>
          {p.total} {t('points').toLowerCase()}
          {p.next
            ? `  ·  ${p.next.at - p.total} ${t('pour_atteindre_niveau')} ${traduireNiveau(p.next.name)}`
            : `  ·  ${t('niveau_maximal_atteint')}`}
        </Text>

        {/* Piste de la jauge horizontale (vert foncé `colors.track`, hauteur 7px, largeur 100%) */}
        <View
          style={{
            width: '100%',
            height: 7,
            borderRadius: 4,
            backgroundColor: colors.track,
            marginTop: 10,
          }}
        >
          {/* Barre de remplissage vert menthe (`colors.mint`) dont la largeur reflète le ratio `progress` (alignée à droite en RTL) */}
          <View
            style={{
              height: 7,
              borderRadius: 4,
              width: `${progress * 100}%`,
              backgroundColor: colors.mint,
              alignSelf: isRTL ? 'flex-end' : 'flex-start',
            }}
          />
        </View>
      </View>

      {/* Ligne 1 : Série en cours de périodes tenues consécutivement */}
      <InfoRow
        label={t('serie_actuelle')}
        value={`${p.streak} ${
          p.streak === 1 ? t('periode') : t('stat_periodes_budget').toLowerCase()
        }`}
      />

      {/* Ligne 2 : Meilleur record historique de série atteint */}
      <InfoRow
        label={t('meilleure_serie')}
        value={`${p.best} ${
          p.best === 1 ? t('periode') : t('stat_periodes_budget').toLowerCase()
        }`}
      />

      {/* Texte explicatif détaillant les barèmes de points et bonus de série */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('explication_regles_points', {
          reward: r.periodReward,
          bonus: r.streakBonus,
          streak: r.streakLength,
          saver: r.saverAt,
          expert: r.expertAt,
        })}
      </Body>

      {/* Titre de la section historique des périodes passées */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('periodes_terminees')}
      </SectionTitle>

      {/* Historique des périodes clôturées : affiche une carte EmptyState (icône trophée) si vide, sinon chaque période avec trophée/croix et gain en points */}
      {p.periods.length === 0 ? (
        // Illustration pédagogique affichée tant qu'aucune période budgétaire n'est arrivée à échéance
        <EmptyState
          icon="trophy-outline"
          title={t('aucune_periode_terminee')}
          detail={t('premiere_recompense_info')}
        />
      ) : (
        // Parcours inversé pour placer les périodes les plus récentes en haut : icône trophée si réussie (+points), croix sinon (0)
        [...p.periods].reverse().map((x) => (
          <TransactionRow
            key={x.budget.id}
            icon={x.success ? 'trophy-outline' : 'close-circle-outline'}
            title={fmtRange(x.budget.start, x.budget.end, langue)}
            detail={
              x.success
                ? x.bonus
                  ? t('dans_budget_bonus_serie')
                  : t('dans_le_budget')
                : t('budget_depasse')
            }
            amount={x.success ? `+${x.points + x.bonus}` : '0'}
          />
        ))
      )}

      {/* Bouton principal vert : affiché uniquement s'il existe au moins une période réussie, ouvre `/felicitations` avec son ID */}
      {latest ? (
        <Button
          label={t('voir_derniere_recompense')}
          onPress={() =>
            router.push({
              pathname: '/felicitations',
              params: { id: latest.budget.id },
            } as never)
          }
        />
      ) : null}
    </Screen>
  );
}
