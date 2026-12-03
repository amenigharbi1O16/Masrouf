/**
 * FICHIER : src/app/(tabs)/calendrier.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-012
 * ÉCRAN : ECRAN-TAB-03 (Calendrier Financier et Historique Annuel)
 *
 * MISSION DU FICHIER :
 *   Offrir à l'utilisateur connecté une vue annuelle des 12 mois permettant d'explorer ses
 *   dépenses passées, présentes et futures, de repérer d'un coup d'œil les mois en dépassement
 *   et de choisir la période budgétaire qui sert de référence centrale à toute l'application.
 *
 * RÔLE DU COMPOSANT :
 *   Présente une vue matricielle des 12 mois de l'année sélectionnée, avec pour chaque mois :
 *   - Le total des dépenses réelles calculé
 *   - Une jauge de consommation budgétaire proportionnelle au total des budgets du mois
 *   - La liste détaillée des périodes budgétaires actives pour le mois sélectionné
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Permet de naviguer entre les années, de consulter les périodes budgétaires rattachées à
 *   chaque mois, de basculer la période de référence globale (`setSelectedBudgetId`) utilisée
 *   par Accueil, Produits et Analyses, ou de créer/modifier un budget pour un mois non révolu.
 *
 * ACTIONS ASSOCIÉES :
 *   - ACTION-USER-08 : Naviguer d'une année à l'autre (boutons ‹ et ›)
 *   - ACTION-USER-09 : Sélectionner un mois pour déplier ses périodes de budget
 *   - ACTION-USER-10 : Cliquer sur une période pour la définir comme référence ou l'ouvrir dans l'éditeur de budget
 *   - Navigation vers la création d'une nouvelle période de budget (`/budget-mois`)
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 *   - Sélecteur d'année centré avec flèches latérales ‹ et › inversées en RTL.
 *   - Grille 2 colonnes des 12 mois : la carte sélectionnée est sur fond vert forêt (`forest`)
 *     avec jauge menthe, les autres sont sur fond blanc avec jauge verte (ou corail si >= 100%).
 *   - Section détaillée sous la grille listant les périodes budgétaires du mois choisi (cartes
 *     blanches avec pastille `✓ Active`, bouton « Sélectionner comme référence », badge grisé
 *     si mois révolu ou bouton « Modifier »), ou un `EmptyState` pour créer un budget.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 *   - `expo-router` (`useRouter`) : redirection vers `/(tabs)` après choix de référence ou vers `/budget-mois`.
 *   - `react` (`useState`) & `react-native` (`Pressable`, `Text`, `View`).
 *   - Composants Masrouf : `Screen`, `InfoRow` (importé du module `Cards`), `Body`, `Button`, `EmptyState`, `Eyebrow`, `SectionTitle`.
 *   - Store, sélecteurs (`budgetsOverlapping`, `monthlySpend`, `summarize`), thème, formatage et i18n RTL.
 */

// Hook Expo Router permettant de rediriger vers l'Accueil après sélection d'une période ou vers `/budget-mois` pour créer/modifier un budget
import { useRouter } from 'expo-router';
// Hook React d'état local gérant l'année affichée et l'index du mois sélectionné (0..11)
import React, { useState } from 'react';
// Primitives React Native affichant les tuiles mensuelles cliquables, les boutons d'action, les textes et les barres de jauge (styles définis en ligne)
import { Pressable, Text, View } from 'react-native';
// Composant de ligne clé/valeur issu des cartes métier (disponible dans l'import standard du module Cards)
import { InfoRow } from '@/components/Cards';
// Conteneur d'écran Masrouf avec barre d'en-tête « Calendrier », menu tiroir et ScrollView sécurisé
import { Screen } from '@/components/Screen';
// Composants atomiques UI : texte explicatif (`Body`), état vide (`EmptyState`), surtitre (`Eyebrow`), titre de section (`SectionTitle`) et `Button`
import { Body, Button, EmptyState, Eyebrow, SectionTitle } from '@/components/ui';
// Constantes de thème (couleurs `forest`, `green`, `coral`, `mint`, `muted`, `border`, `track` et arrondis de cartes)
import { colors, radius } from '@/constants/theme';
// Sélecteurs de calcul financier SQLite (dépenses réelles sur 12 mois, budgets chevauchant un mois et synthèse consommé/statut)
import { budgetsOverlapping, monthlySpend, summarize } from '@/state/selectors';
// Magasin d'état global SQLite donnant accès à `db`, à l'utilisateur connecté `me`, à `selectedBudgetId` et à `actions.setSelectedBudgetId`
import { useStore } from '@/state/store';
// Fonctions utilitaires de date et montant : intervalle localisé (`fmtRange`), affichage DT (`money`), remplissage zéro (`pad`) et `addDays`
import { addDays, fmtRange, money, pad } from '@/utils/format';
// Système d'internationalisation (FR, EN, AR) et détection RTL pour inverser flèches, grilles et alignements
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DE LA FONCTION : CalendarScreen
 *   Composant principal de l'écran Calendrier Financier (`/(tabs)/calendrier`).
 *   Calcule la ventilation annuelle des dépenses mois par mois, gère la navigation
 *   entre les années, et affiche les périodes budgétaires rattachées à chaque mois.
 *
 * RÔLE DANS L'APPLICATION :
 *   Offre à l'utilisateur une vision macroscopique et rétrospective de sa gestion financière
 *   sur l'ensemble des 12 mois de l'année.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   - En-tête avec navigation d'année (flèches ‹ et › entourant l'année en grand).
 *   - Grille 2 colonnes des 12 mois avec jauges de consommation colorées et montants en DT.
 *   - Section détaillée du mois sélectionné avec cartes `InfoRow` pour chaque budget actif.
 *   - Bouton d'action vert forêt "＋ Définir un budget" pour planifier une nouvelle période.
 */
export default function CalendarScreen() {
  // Routeur impératif pour naviguer vers `/budget-mois` ou revenir à l'onglet Accueil `/(tabs)`
  const router = useRouter();
  // Données globales SQLite, profil connecté, ID du budget actif global et actions (notamment `setSelectedBudgetId`)
  const { db, me, selectedBudgetId, actions } = useStore();
  // Traductions multilingues, drapeau RTL et code langue pour formater les plages de dates
  const { t, isRTL, langue } = useTranslation();

  // Date actuelle du système servant de point d'ancrage pour l'année et le mois
  const now = new Date();
  // État local : année courante sélectionnée (par défaut l'année actuelle)
  const [year, setYear] = useState(now.getFullYear());
  // État local : index du mois sélectionné (0 pour Janvier, 11 pour Décembre)
  const [month, setMonth] = useState<number | null>(now.getMonth());

  // Sécurité : si aucun utilisateur n'est connecté, ne rien afficher
  if (!me) return null;

  // Calcul du tableau des dépenses réelles pour les 12 mois de l'année
  const spend = monthlySpend(db, me.id, year);

  /**
   * Calcule avec exactitude les dates de début et de fin d'un mois civil donné,
   * gérant rigoureusement février (années bissextiles à 29 jours), les mois de 30/31 jours et les transitions d'années.
   */
  const getMonthExactRange = (y: number, m: number) => {
    const start = `${y}-${pad(m + 1)}-01`;
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const end = `${y}-${pad(m + 1)}-${pad(lastDay)}`;
    return { start, end, lastDay };
  };

  /**
   * Détermine si un mois donné est déjà passé par rapport à la date réelle courante (mois clos / consultation seule).
   */
  const isPastMonth = (y: number, m: number) => {
    const currentY = now.getFullYear();
    const currentM = now.getMonth();
    return y < currentY || (y === currentY && m < currentM);
  };

  /**
   * Calcule les périodes de budget de l'utilisateur qui chevauchent le mois donné.
   */
  const monthBudgets = (m: number) => {
    const { start, end } = getMonthExactRange(year, m);
    return budgetsOverlapping(db, me.id, start, end);
  };

  /**
   * Calcule le ratio de consommation budgétaire pour un mois (dépensé / total alloué).
   */
  const ratio = (m: number) => {
    const total = monthBudgets(m).reduce((a, b) => a + b.total, 0);
    return total > 0 ? Math.min(1, spend[m] / total) : 0;
  };

  // Liste des périodes budgétaires rattachées au mois sélectionné dans la grille
  const selected = month === null ? [] : monthBudgets(month);
  // Indique si le mois cliqué est antérieur au mois réel courant (mode consultation / badge clôturé)
  const isSelectedPast = month !== null && isPastMonth(year, month);
  // Bornes exactes (YYYY-MM-DD) du mois sélectionné transmises lors de la création d'un nouveau budget
  const selectedRange = month !== null ? getMonthExactRange(year, month) : { start: '', end: '', lastDay: 30 };

  /**
   * Retourne le nom traduit du mois (janvier à décembre).
   */
  const getMonthName = (m: number) => {
    return t(`mois_${m + 1}`);
  };

  return (
    // ECRAN-TAB-03-01 : Conteneur principal avec titre traduit
    <Screen title={t('calendrier')}>
      {/* ECRAN-TAB-03-02 : En-tête surtitre */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('votre_annee_financiere')}
      </Eyebrow>

      {/* ECRAN-TAB-03-03 : Sélecteur d'année avec navigation interactive */}
      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {/* ACTION-USER-08 : Année précédente */}
        <Pressable
          onPress={() => setYear((y) => y - 1)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('annee_precedente')}
        >
          <Text style={{ fontSize: 28, color: colors.forest }}>
            {isRTL ? '›' : '‹'}
          </Text>
        </Pressable>

        {/* Année affichée */}
        <Text style={{ fontSize: 22, fontWeight: '600', color: colors.forest }}>
          {year}
        </Text>

        {/* ACTION-USER-08 : Année suivante */}
        <Pressable
          onPress={() => setYear((y) => y + 1)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('annee_suivante')}
        >
          <Text style={{ fontSize: 28, color: colors.forest }}>
            {isRTL ? '‹' : '›'}
          </Text>
        </Pressable>
      </View>

      {/* ECRAN-TAB-03-04 : Sous-titre descriptif */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('choisir_mois_explorer')}
      </Body>

      {/* ECRAN-TAB-03-05 : Grille des 12 mois de l'année */}
      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        {Array.from({ length: 12 }, (_, m) => {
          const on = month === m;
          const currentRatio = ratio(m);
          return (
            // ACTION-USER-09 : Sélection d'un mois au toucher
            <Pressable
              key={m}
              onPress={() => setMonth(m)}
              accessibilityRole="button"
              style={{
                flexBasis: '47%',
                flexGrow: 1,
                backgroundColor: on ? colors.forest : colors.white,
                borderRadius: radius.card,
                padding: 14,
                gap: 6,
                alignItems: isRTL ? 'flex-end' : 'flex-start',
              }}
            >
              {/* Nom du mois traduit */}
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color: on ? colors.white : colors.forest,
                  textAlign: isRTL ? 'right' : 'left',
                }}
              >
                {getMonthName(m)}
              </Text>

              {/* Total des dépenses du mois */}
              <Text
                style={{
                  fontSize: 12,
                  color: on ? colors.mint : colors.muted,
                  textAlign: isRTL ? 'right' : 'left',
                }}
              >
                {Math.round(spend[m])} DT
              </Text>

              {/* Jauge de progression du budget */}
              <View
                style={{
                  width: '100%',
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: on ? colors.track : colors.border,
                }}
              >
                <View
                  style={{
                    height: 5,
                    borderRadius: 3,
                    width: `${currentRatio * 100}%`,
                    backgroundColor: on
                      ? colors.mint
                      : currentRatio >= 1
                      ? colors.coral
                      : colors.green,
                    alignSelf: isRTL ? 'flex-end' : 'flex-start',
                  }}
                />
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* ECRAN-TAB-03-06 : Détail des périodes du mois sélectionné */}
      {month !== null && (
        <>
          <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {getMonthName(month)} {year}
          </SectionTitle>

          {selected.length === 0 ? (
            // État vide si aucune période définie pour ce mois
            <EmptyState
              icon="calendar-outline"
              title={t('aucun_budget_periode')}
              detail={isSelectedPast ? t('periode_cloturee_detail') : t('aucune_periode_ce_mois')}
              actionLabel={isSelectedPast ? undefined : t('creer_periode_budget')}
              onAction={
                isSelectedPast
                  ? undefined
                  : () =>
                      router.push({
                        pathname: '/budget-mois',
                        params: {
                          defaultStart: selectedRange.start,
                          defaultEnd: selectedRange.end,
                        },
                      } as never)
              }
            />
          ) : (
            // Carte blanche individuelle d'une période budgétaire du mois (bordure verte si c'est la période de référence active)
            selected.map((b) => {
              // Calcul du total dépensé et du statut ('exceeded' | 'warning' | 'healthy') sur cette période
              const s = summarize(db, me.id, b);
              // Vrai si cette période correspond au `selectedBudgetId` global de l'application
              const isActive = selectedBudgetId === b.id;
              return (
                <View
                  key={b.id}
                  style={{
                    backgroundColor: colors.white,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: isActive ? colors.green : colors.border,
                    padding: 14,
                    gap: 10,
                  }}
                >
                  {/* En-tête de la carte : intervalle de dates, ratio dépensé/budget et badge vert « ✓ Active » si sélectionnée */}
                  <View
                    style={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    {/* Plage de dates formatée et montant dépensé / plafond total (en corail si dépassé) */}
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '700',
                          color: colors.forest,
                          textAlign: isRTL ? 'right' : 'left',
                        }}
                      >
                        {fmtRange(b.start, b.end, langue)}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          color: s.status === 'exceeded' ? colors.coral : colors.muted,
                          fontWeight: '600',
                          marginTop: 2,
                          textAlign: isRTL ? 'right' : 'left',
                        }}
                      >
                        {money(s.spent, 0)} / {money(b.total, 0)}
                      </Text>
                    </View>

                    {/* Pastille verte indiquant visuellement la période actuellement active dans toute l'application */}
                    {isActive && (
                      <View
                        style={{
                          backgroundColor: '#E8F5E9',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: colors.green,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.green }}>
                          ✓ Active
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Rangée de boutons d'action : définir comme référence centrale + modifier (ou badge clôturé si mois passé) */}
                  <View
                    style={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      gap: 8,
                      alignItems: 'center',
                    }}
                  >
                    {/* Bouton vert forêt permettant de basculer cette période comme référence active et revenir à l'Accueil */}
                    {!isActive && (
                      <Pressable
                        onPress={() => {
                          actions.setSelectedBudgetId(b.id);
                          router.push('/(tabs)');
                        }}
                        style={{
                          flex: 1,
                          backgroundColor: colors.forest,
                          paddingVertical: 8,
                          borderRadius: 8,
                          alignItems: 'center',
                        }}
                        accessibilityRole="button"
                      >
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>
                          Sélectionner comme référence
                        </Text>
                      </Pressable>
                    )}

                    {/* Badge grisé pour les mois révolus où la période budgétaire est désormais clôturée */}
                    {isSelectedPast ? (
                      <View
                        style={{
                          paddingVertical: 7,
                          paddingHorizontal: 12,
                          backgroundColor: '#F5F5F5',
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: '#E0E0E0',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '600' }}>
                          {t('periode_cloturee_badge')}
                        </Text>
                      </View>
                    ) : (
                      // Bouton d'édition ouvrant l'éditeur de budget pour réajuster les montants de la période
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/budget-mois',
                            params: { mode: 'edit', id: b.id },
                          } as never)
                        }
                        style={{
                          paddingVertical: 8,
                          paddingHorizontal: 12,
                          backgroundColor: '#EFEFEF',
                          borderRadius: 8,
                          alignItems: 'center',
                        }}
                        accessibilityRole="button"
                      >
                        <Text style={{ color: colors.forest, fontSize: 12, fontWeight: '600' }}>
                          {t('modifier')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </>
      )}

      {/* Marge inférieure de sécurité */}
      <View style={{ height: 16 }} />
    </Screen>
  );
}
