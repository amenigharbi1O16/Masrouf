/**
 * FICHIER : src/components/ui/PillBarChart.tsx
 * COMPOSANT : Graphique de comparaison mensuelle "Pill Bar Chart"
 *
 * MISSION DU FICHIER :
 * Afficher un histogramme comparatif mensuel en capsules verticales arrondies (sans librairie SVG),
 * accompagné d'une légende récapitulative condensée sur 2 lignes et d'un volet d'inspection
 * détaillé au toucher de chaque barre.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet aux trois profils de Masrouf (`user`, `parent`, `child`) de visualiser en un coup d'œil
 * l'évolution de leurs dépenses mensuelles sur les derniers mois (notamment dans les analyses)
 * et d'inspecter le détail Consommé / Alloué / Restant d'un mois donné, en mode LTR et RTL.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Une carte blanche bordée contenant le titre, un sous-titre optionnel et une rangée de barres
 *   verticales en gélule (vert forêt pour les dépenses normales, vert profond si sélectionnée,
 *   gris-vert clair si dépense nulle) surmontées des libellés courts des mois.
 * - Une bulle flottante sombre (`tooltipBubble`) au-dessus de la barre sélectionnée indiquant le montant exact en DT.
 * - Deux lignes de synthèse textuelle sous la carte résumant les montants de tous les mois.
 * - Une fiche détaillée blanche en dessous lorsqu'un mois est touché (mois complet, % consommé,
 *   montants Consommé, Alloué et Restant, avec mise en alerte corail en cas de dépassement).
 *
 * DESIGN SYSTEM :
 * - Barres verticales arrondies en gélule (pill/capsule)
 * - Proportions fidèles à la maquette de référence
 * - Alignement rigoureux sur la ligne de base
 * - Légende récapitulative condensée sur 2 lignes sous la carte
 * - Volet d'inspection interactif affiché au toucher d'une barre
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useMemo`, `useState`) : mémorisation de la barre sélectionnée (`selectedKey`) et calcul optimisé du maximum et des lignes de résumé.
 * - `react-native` (`View`, `Text`, `TouchableOpacity`, `StyleSheet`, `StyleProp`, `ViewStyle`) : cartes, capsules de barres, zones cliquables avec retour tactile, textes et styles externes/natifs.
 * - `@/constants/theme` (`colors`, `radius`) : palette de couleurs (`white`, `border`, `forest`, `muted`, `deepGreen`, `coral`) et arrondi `radius.card`.
 * - `@/utils/analyticsHistory` (`PillBarChartItem`) : type métier de chaque mois affiché (clé, libellés, dépensé, alloué, restant, pourcentage, mois en cours).
 * - `@/utils/format` (`formatTND`) : formatage monétaire complet en dinars tunisiens (`DT`) dans le tooltip et la carte de détails.
 */

// Noyau React et hooks : useState suit la barre mensuelle sélectionnée ; useMemo évite de recalculer maxSpent, selectedItem et les lignes de synthèse à chaque rendu
import React, { useMemo, useState } from 'react';
// Primitives React Native : View trace cartes/capsules/tooltips, Text affiche titres/labels/montants, TouchableOpacity rend chaque barre tactile, StyleSheet compile les styles, StyleProp/ViewStyle typent containerStyle
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
// Constantes de thème : fournit les couleurs des cartes, barres, textes et alertes (white, border, forest, muted, deepGreen, coral) ainsi que radius.card
import { colors, radius } from '@/constants/theme';
// Type métier d'une entrée mensuelle du graphique : structure les données de chaque barre, tooltip et fiche de détail
import type { PillBarChartItem } from '@/utils/analyticsHistory';
// Utilitaire de formatage monétaire : affiche les montants exacts en DT dans la bulle flottante et les colonnes de détail
import { formatTND } from '@/utils/format';

/**
 * Propriétés attendues par le composant `PillBarChart`.
 * Permet de personnaliser l'intitulé, la série de 6 mois et l'interaction au clic sur une capsule.
 */
export interface PillBarChartProps {
  /** Titre principal affiché en haut de la carte blanche du graphique */
  title: string;
  /** Sous-titre optionnel précisant le périmètre analysé (ex: profil ou enfant sélectionné) */
  subtitle?: string;
  /** Liste chronologique des mois à représenter (générée par `analyticsHistory.ts`) */
  items: PillBarChartItem[];
  /** Symbole monétaire affiché dans la légende récapitulative (par défaut "DT") */
  unit?: string;
  /** Mention traduite pour la période en cours (ex: "en cours" / "to date") */
  toDateLabel?: string;
  /** Active la mise en miroir horizontale (droite -> gauche) pour l'arabe */
  isRTL?: boolean;
  /** Affiche la fiche détaillée de consommation lorsqu'une barre mensuelle est touchée */
  showBudgetDetailsOnTap?: boolean;
  /** Style externe optionnel appliqué au conteneur global */
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * MISSION DE LA FONCTION : formatShortAmount
 *   Formate de façon compacte un montant monétaire pour la légende condensée sous le graphique
 *   (ex: 120 au lieu de 120.000, ou jusqu'à 3 décimales sans zéros superflus).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Les montants abrégés dans les deux lignes de synthèse sous `PillBarChart` (ex: `Nov 150 · Déc 200 DT`).
 */
export function formatShortAmount(amount: number): string {
  // Retourne '0' pour toute valeur nulle, négative ou absente
  if (!amount || amount <= 0) return '0';
  // Supprime les décimales inutiles si le montant est un entier exact (ex: 150 -> "150")
  if (amount % 1 === 0) return String(Math.round(amount));
  // Conserve jusqu'à 3 décimales utiles tout en retirant les zéros de fin superflus (ex: 12.500 -> "12.5")
  return parseFloat(amount.toFixed(3)).toString();
}

/**
 * MISSION DU COMPOSANT : PillBarChart
 *   Affiche un histogramme vertical à capsules arrondies sur 6 mois sans dépendance SVG externe,
 *   uniquement composé de vues React Native (`View`, `TouchableOpacity`, `Text`).
 *
 * RÔLE DANS L'APPLICATION :
 *   Offre aux 3 profils (`Normal User`, `Parent`, `Child`) une lecture comparative immédiate
 *   de l'évolution de leurs dépenses mensuelles, avec inspection interactive au toucher.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Une carte blanche contenant le graphique en barres capsules, une légende condensée
 *   sur 2 lignes en dessous, un tooltip sur la barre touchée et une carte de détails mensuels.
 */
export function PillBarChart({
  title,
  subtitle,
  items,
  unit = 'DT',
  toDateLabel = 'en cours',
  isRTL = false,
  showBudgetDetailsOnTap = true,
  containerStyle,
}: PillBarChartProps) {
  // Clé du mois actuellement sélectionné au toucher (null lorsqu'aucune barre n'est inspectée)
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Dépense maximale de la série : sert d'échelle de référence pour calculer la hauteur proportionnelle de chaque barre
  const maxSpent = useMemo(() => {
    const vals = items.map((i) => i.spent);
    return Math.max(...vals, 0);
  }, [items]);

  // Élément mensuel complet correspondant à la barre touchée, utilisé pour alimenter la fiche de détails
  const selectedItem = useMemo(
    () => items.find((i) => i.key === selectedKey),
    [items, selectedKey]
  );

  // Première ligne de synthèse sous la carte : regroupe les 4 premiers mois (si au moins 4 éléments sont fournis)
  const summaryLine1 = useMemo(() => {
    if (items.length < 4) return '';
    return items
      .slice(0, 4)
      .map((i) => `${i.shortLabel} ${formatShortAmount(i.spent)}`)
      .join(' · ');
  }, [items]);

  // Deuxième ligne de synthèse sous la carte : regroupe les mois restants suivis de l'unité et de la mention de période en cours
  const summaryLine2 = useMemo(() => {
    if (items.length < 4) return '';
    const lastItems = items.slice(4);
    const formatted = lastItems
      .map((i) => `${i.shortLabel} ${formatShortAmount(i.spent)}`)
      .join(' · ');
    return `${formatted} ${unit} (${toDateLabel})`;
  }, [items, unit, toDateLabel]);

  return (
    // Enveloppe globale du graphique acceptant un style externe optionnel (`containerStyle`)
    <View style={[styles.wrapper, containerStyle]}>
      {/* 1. CARTE PRINCIPALE BLANCHE AVEC LE GRAPHIQUE VERTICAL */}
      <View style={styles.chartCard}>
        {/* En-tête : Titre principal et sous-titre optionnel alignés selon le sens RTL/LTR */}
        <View style={styles.headerBox}>
          {/* Titre de la carte du graphique */}
          <Text style={[styles.chartTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
            {title}
          </Text>
          {/* Sous-titre affiché uniquement s'il est fourni par l'écran parent */}
          {subtitle ? (
            <Text
              style={[
                styles.chartSubtitle,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {/* Zone des barres verticales en capsules (ordre inversé en RTL pour respecter la lecture droite -> gauche) */}
        <View
          style={[
            styles.verticalChartArea,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {items.map((item) => {
            // Indique si cette colonne est actuellement sélectionnée par l'utilisateur
            const isSelected = selectedKey === item.key;
            // Ratio de dépense normalisé entre 0 et 1 par rapport au mois le plus élevé
            const ratio = maxSpent > 0 ? item.spent / maxSpent : 0;
            // Hauteur visuelle en pixels : entre 14px et 135px si dépense > 0, sinon capsule minimale de 8px
            const barHeight =
              item.spent > 0 ? Math.max(Math.round(ratio * 135), 14) : 8;
            // Rayon d'arrondi adapté pour conserver l'aspect gélule (moitié de la hauteur, plafonné à 13px)
            const barRadius = Math.min(13, Math.round(barHeight / 2));

            return (
              /* Colonne tactile d'un mois : bascule la sélection de la barre si l'inspection au toucher est activée */
              <TouchableOpacity
                key={item.key}
                style={styles.barColumn}
                activeOpacity={0.75}
                onPress={() => {
                  if (showBudgetDetailsOnTap) {
                    setSelectedKey(isSelected ? null : item.key);
                  }
                }}
              >
                {/* Tooltip flottant au-dessus de la barre sélectionnée affichant le montant exact formaté en DT */}
                {isSelected && (
                  <View style={styles.tooltipBubble}>
                    <Text style={styles.tooltipText}>
                      {formatTND(item.spent)}
                    </Text>
                  </View>
                )}

                {/* Piste verticale de 145px qui ancre chaque capsule sur la ligne de base commune */}
                <View style={styles.barTrackArea}>
                  {/* Capsule colorée : gris-vert clair (#C8D6CF) à 0 DT, vert profond si sélectionnée, vert forêt par défaut */}
                  <View
                    style={[
                      styles.verticalBar,
                      {
                        height: barHeight,
                        borderRadius: barRadius,
                        backgroundColor:
                          item.spent === 0
                            ? '#C8D6CF'
                            : isSelected
                            ? colors.deepGreen || '#2E7D43'
                            : colors.forest,
                      },
                    ]}
                  />
                </View>

                {/* Libellé court du mois sous la barre (mis en gras pour le mois courant ou sélectionné) */}
                <Text
                  style={[
                    styles.barMonthLabel,
                    item.isCurrent && styles.barMonthLabelCurrent,
                    isSelected && styles.barMonthLabelSelected,
                  ]}
                >
                  {item.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 2. LÉGENDE RÉCAPITULATIVE SOUS LA CARTE (2 lignes de synthèse alignées selon RTL/LTR) */}
      <View style={styles.chartFooterSummary}>
        {/* Ligne 1 : synthèse des 4 premiers mois */}
        <Text
          style={[
            styles.chartSummaryText,
            { textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {summaryLine1}
        </Text>
        {/* Ligne 2 : synthèse des derniers mois avec unité monétaire et mention de période */}
        <Text
          style={[
            styles.chartSummaryText,
            { textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {summaryLine2}
        </Text>
      </View>

      {/* 3. DÉTAILS DU MOIS SÉLECTIONNÉ (carte blanche affichée sous la légende au toucher d'une barre) */}
      {showBudgetDetailsOnTap && selectedItem && (
        <View style={styles.selectedDetailCard}>
          {/* En-tête de la fiche détaillée : nom complet du mois et pourcentage consommé (en corail si > 100%) */}
          <View
            style={[
              styles.selectedDetailHeader,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {/* Nom complet du mois sélectionné */}
            <Text style={styles.selectedMonthTitle}>
              {selectedItem.label}
            </Text>
            {/* Pourcentage du budget consommé, affiché uniquement si un budget mensuel était alloué */}
            {selectedItem.allocated > 0 ? (
              <Text
                style={[
                  styles.selectedMonthPct,
                  selectedItem.pct > 100 && { color: colors.coral },
                ]}
              >
                {selectedItem.pct}% {isRTL ? 'مستهلك' : 'consommé'}
              </Text>
            ) : null}
          </View>

          {/* Rangée de chiffres clés du mois : Consommé (toujours visible), Alloué et Restant (si budget > 0) */}
          <View
            style={[
              styles.selectedDetailRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {/* Colonne 1 : montant total consommé sur le mois */}
            <View style={styles.detailCol}>
              <Text style={styles.selectedDetailLabel}>
                {isRTL ? 'المستهلك' : 'Consommé'}
              </Text>
              <Text style={styles.selectedDetailVal}>
                {formatTND(selectedItem.spent)}
              </Text>
            </View>

            {/* Colonnes 2 et 3 : enveloppe allouée et solde restant, affichées seulement si un budget a été alloué */}
            {selectedItem.allocated > 0 && (
              <>
                {/* Colonne 2 : montant budgétaire alloué pour ce mois */}
                <View style={styles.detailCol}>
                  <Text style={styles.selectedDetailLabel}>
                    {isRTL ? 'المخصص' : 'Alloué'}
                  </Text>
                  <Text style={styles.selectedDetailVal}>
                    {formatTND(selectedItem.allocated)}
                  </Text>
                </View>

                {/* Colonne 3 : montant restant (coloré en rouge corail s'il est tombé à 0) */}
                <View style={styles.detailCol}>
                  <Text style={styles.selectedDetailLabel}>
                    {isRTL ? 'المتبقي' : 'Restant'}
                  </Text>
                  <Text
                    style={[
                      styles.selectedDetailVal,
                      {
                        color:
                          selectedItem.remaining === 0
                            ? colors.coral
                            : colors.forest,
                      },
                    ]}
                  >
                    {formatTND(selectedItem.remaining)}
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

/** Feuille de styles native du graphique PillBarChart et de sa fiche d'inspection */
const styles = StyleSheet.create({
  // Espacement vertical externe du bloc graphique complet
  wrapper: {
    marginVertical: 8,
  },
  // Carte blanche principale aux coins arrondis (18px) avec bordure fine et ombre légère
  chartCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  // Bloc supérieur contenant le titre et le sous-titre du graphique
  headerBox: {
    marginBottom: 16,
  },
  // Typographie du titre principal (15px gras vert forêt)
  chartTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forest,
  },
  // Typographie du sous-titre descriptif optionnel (11px gris ardoise)
  chartSubtitle: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },
  // Conteneur horizontal alignant toutes les colonnes de barres sur leur base (`flex-end`)
  verticalChartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 4,
  },
  // Colonne individuelle d'un mois centrée et bornée à 64px de large
  barColumn: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
    maxWidth: 64,
  },
  // Bulle flottante sombre positionnée au-dessus de la barre touchée
  tooltipBubble: {
    position: 'absolute',
    top: -24,
    backgroundColor: colors.forest,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  // Texte blanc compact (10px gras) affiché à l'intérieur du tooltip
  tooltipText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.white,
  },
  // Piste verticale fixe de 145px garantissant l'alignement de toutes les capsules sur la ligne de base
  barTrackArea: {
    height: 145,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  // Capsule verticale de 26px de large dont la hauteur et le borderRadius sont calculés dynamiquement
  verticalBar: {
    width: 26,
    borderRadius: 13,
    backgroundColor: colors.forest,
  },
  // Libellé abrégé du mois affiché sous chaque barre (12px gris ardoise)
  barMonthLabel: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: colors.muted,
    textAlign: 'center',
  },
  // Mise en valeur en gras vert forêt pour le mois courant
  barMonthLabelCurrent: {
    fontWeight: '700',
    color: colors.forest,
  },
  // Mise en valeur extra-grasse (800) pour le mois actuellement sélectionné au toucher
  barMonthLabelSelected: {
    fontWeight: '800',
    color: colors.forest,
  },
  // Zone des deux lignes de légende récapitulative sous la carte blanche
  chartFooterSummary: {
    marginTop: 14,
    paddingHorizontal: 4,
    gap: 4,
  },
  // Typographie des lignes de synthèse mensuelle (13px vert-gris soutenu)
  chartSummaryText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4E655D',
    lineHeight: 20,
  },
  // Carte blanche de détails affichée en dessous lorsqu'une barre mensuelle est sélectionnée
  selectedDetailCard: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  // Ligne supérieure de la carte de détails séparant le nom du mois et le pourcentage consommé
  selectedDetailHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  // Nom complet du mois inspecté (13px gras vert forêt)
  selectedMonthTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
  },
  // Pourcentage consommé affiché à l'opposé du titre (coloré en corail si > 100%)
  selectedMonthPct: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forest,
  },
  // Ligne des colonnes chiffrées (Consommé, Alloué, Restant) séparée par un filet supérieur discret
  selectedDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F3F1',
  },
  // Colonne centrée pour un couple libellé / valeur dans la fiche de détails
  detailCol: {
    alignItems: 'center',
  },
  // Petit intitulé gris (10px) au-dessus de chaque montant détaillé
  selectedDetailLabel: {
    fontSize: 10,
    color: colors.muted,
    marginBottom: 2,
  },
  // Montant détaillé en dinars tunisiens (12px gras vert forêt)
  selectedDetailVal: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forest,
  },
});
