/**
 * FICHIER : src/components/ChildrenBudgetAnalytics.tsx
 * COMPOSANT : Suivi Analytique & Comparaison Historique Multi-Mois du Budget des Enfants
 *
 * MISSION DU FICHIER / DU COMPOSANT :
 * Fournir au parent un tableau de bord analytique rigoureux pour chaque enfant :
 * 1. Progression budgétaire du mois en cours : Montant alloué, Montant consommé, Reste disponible, % consommé.
 * 2. Comparaison historique multi-mois (sur les 6 derniers mois) avec graphiques à barres comparatifs réactifs (`PillBarChart`).
 * 3. Respect absolu de la vie privée : Zéro détail des achats ou des dépenses personnels des enfants (aucun libellé ni produit).
 * 4. Synchronisation automatique en temps réel à partir des données réelles SQLite (budgets, allocations, dépenses, achats).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet à l'espace Parent de suivre facilement le niveau d'utilisation de l'argent de poche de chaque
 * enfant du foyer et d'observer son évolution sur 6 mois sans jamais rompre la confidentialité des achats
 * personnels de l'enfant.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Si aucun enfant n'est rattaché : une carte vide centrée avec icône grise `people-outline` et message FR/AR.
 * - Section 1 (« Progression du budget alloué aux enfants ») : titre de section, notice verte de
 *   confidentialité avec cadenas (`🔒`), et une liste de cartes blanches par enfant (fond `#FFF5F5` et
 *   bordure corail si `pct > 100 %`). Chaque carte affiche l'avatar circulaire (`person`), le nom et
 *   l'e-mail, un badge de pourcentage (rouge corail + mention « Dépassement » / « تجاوز » au-delà de 100 %),
 *   une barre de progression colorée (menthe < 80 %, doré 80-100 %, corail > 100 %) et 3 colonnes chiffrées
 *   en DT (`Alloué`, `Consommé`, `Restant`).
 * - Section 2 (« Comparaison historique de consommation entre les mois ») : si plusieurs enfants existent,
 *   des pilules/onglets cliquables pour sélectionner l'enfant (onglet actif en vert forêt et texte blanc),
 *   suivies du graphique comparatif `PillBarChart` sur 6 mois en DT (`د.ت` en arabe).
 * - Support complet du sens RTL (`isRTL`) pour l'arabe (inversion des lignes et alignement à droite).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes d'état vide (`people-outline`) et d'avatar (`person`).
 * - `react` (`useMemo`, `useState`, `useEffect`) : mémoïsation des calculs analytiques et sélection d'enfant.
 * - `react-native` (`StyleSheet`, `Text`, `TouchableOpacity`, `View`) : structure, cartes, textes et onglets tactiles.
 * - `@/components/ui` (`PillBarChart`, `SectionTitle`, `formatShortAmount`) : titres de sections et histogramme comparatif.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs sémantiques et arrondis de cartes.
 * - `@/state/types` (`DB`, `User`) : typage des données locales et des comptes enfants.
 * - `@/utils/analyticsHistory` (`getChildMonthlyHistory`) : agrégation sur 6 mois pour `PillBarChart`.
 * - `@/utils/format` (`formatTND`, `monthShort`, `monthShortLocale`) : formatage en DT et libellés de mois.
 * - `@/utils/i18n` (`useTranslation`) : langue courante (`fr`/`en`/`ar`), traductions et direction RTL.
 */

// Affiche à l'écran les icônes Ionicons : `people-outline` dans l'état vide et `person` dans l'avatar de chaque carte enfant.
import { Ionicons } from '@expo/vector-icons';
// Fournit React, `useMemo` (mémorisation des calculs mensuels et historiques) et `useState` (enfant et mois sélectionnés).
import React, { useMemo, useState } from 'react';
// Composants natifs affichés à l'écran : cartes/conteneurs (`View`), libellés/montants (`Text`), pilules de sélection (`TouchableOpacity`) et styles (`StyleSheet`).
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
// Composants UI partagés : `SectionTitle` affiche les titres des deux sections et `PillBarChart` affiche l'histogramme comparatif 6 mois (`formatShortAmount` importé du même module UI).
import { formatShortAmount, PillBarChart, SectionTitle } from '@/components/ui';
// Palette officielle et rayons d'arrondi utilisés pour colorer les cartes, badges, onglets et barres de progression (`mint`, `gold`, `coral`, `forest`).
import { colors, radius } from '@/constants/theme';
// Types TypeScript décrivant la base locale SQLite (`DB`) et le profil d'un compte enfant (`User`).
import type { DB, User } from '@/state/types';
// Aide à calculer la série historique sur 6 mois formatée pour le composant `PillBarChart` d'un enfant donné.
import { getChildMonthlyHistory } from '@/utils/analyticsHistory';
// Aide à formater les montants en Dinars Tunisiens dans les 3 colonnes (`formatTND`) et à générer les noms courts de mois (`monthShort`, `monthShortLocale`).
import { formatTND, monthShort, monthShortLocale } from '@/utils/format';
// Hook d'internationalisation fournissant `isRTL` (inversion visuelle arabe) et `langue` (`fr`, `en`, `ar`) pour localiser tous les textes et graphiques.
import { useTranslation } from '@/utils/i18n';

/**
 * Élément mensuel synthétique calculé pour le graphique analytique d'un enfant.
 */
interface MonthData {
  /** Clé du mois au format `AAAA-MM` */
  monthKey: string;
  /** Libellé localisé complet (ex. « nov. 2025 ») */
  monthLabel: string;
  /** Montant total alloué sur ce mois */
  allocated: number;
  /** Montant total consommé (dépenses + achats, sans détail d'articles) */
  spent: number;
  /** Montant restant disponible (>= 0) */
  remaining: number;
  /** Pourcentage de consommation arrondi (`spent / allocated * 100`) */
  pct: number;
}

/**
 * Propriétés du widget `ChildrenBudgetAnalytics` destiné au profil Parent.
 */
interface ChildrenBudgetAnalyticsProps {
  /** Liste des comptes enfants rattachés au Parent */
  childrenList: User[];
  /** État complet de la base locale (budgets, allocations, achats, dépenses) */
  db: DB;
  /** Mois cible optionnel au format `AAAA-MM` (par défaut le mois civil courant) */
  currentMonthKey?: string;
}

/**
 * MISSION DU COMPOSANT : ChildrenBudgetAnalytics
 *   Affiche pour le Parent l'avancement budgétaire mensuel de chacun de ses enfants ainsi
 *   qu'un histogramme comparatif `PillBarChart` sur 6 mois pour l'enfant sélectionné.
 *
 * RÈGLE DE CONFIDENTIALITÉ :
 *   Calcule uniquement les totaux agrégés (alloué, dépensé, restant, %) sans jamais exposer
 *   le détail des articles achetés ni des notes de dépenses personnelles de l'enfant.
 */
export function ChildrenBudgetAnalytics({
  childrenList,
  db,
  currentMonthKey: propMonthKey,
}: ChildrenBudgetAnalyticsProps) {
  // Extraction de la langue active (`fr`/`en`/`ar`) et du sens d'écriture (`isRTL`) pour adapter textes, dates et dispositions
  const { t, isRTL, langue } = useTranslation();

  // Détermination du mois cible `AAAA-MM` (prop fournie ou mois civil courant)
  const now = new Date();
  const currentMonthKey =
    propMonthKey ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Génération des 6 derniers mois civils (bornes début/fin + libellés localisés) puis inversion en ordre chronologique
  const pastMonths = useMemo(() => {
    const list: {
      key: string;
      label: string;
      shortLabel: string;
      start: string;
      end: string;
    }[] = [];
    const [curYear, curMonth] = currentMonthKey.split('-').map(Number);

    for (let i = 0; i < 6; i++) {
      const d = new Date(curYear, curMonth - 1 - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const key = `${y}-${String(m).padStart(2, '0')}`;
      const lastDay = new Date(y, m, 0).getDate();
      const start = `${key}-01`;
      const end = `${key}-${String(lastDay).padStart(2, '0')}`;

      // Libellé court pour l'axe X (ex: Jun, Jul, Aug, Sep, Oct, Nov)
      const monthIdx = d.getMonth();
      let shortLabel = '';
      if (langue === 'en') {
        shortLabel = monthShort(monthIdx);
      } else if (langue === 'ar') {
        shortLabel = monthShortLocale(monthIdx, 'ar');
      } else {
        const frShort = monthShortLocale(monthIdx, 'fr').replace('.', '');
        shortLabel = frShort.charAt(0).toUpperCase() + frShort.slice(1);
      }

      // Libellé du mois localisé complet via `Intl.DateTimeFormat` (avec repli sur `AAAA-MM`)
      let label = `${key}`;
      try {
        const monthFormatter = new Intl.DateTimeFormat(
          langue === 'ar' ? 'ar-TN' : langue === 'en' ? 'en-US' : 'fr-FR',
          { month: 'short', year: 'numeric' }
        );
        label = monthFormatter.format(d);
      } catch {
        label = key;
      }

      list.push({ key, label, shortLabel, start, end });
    }
    // Ordre chronologique pour les graphiques (du plus ancien au plus récent)
    return list.reverse();
  }, [currentMonthKey, langue]);

  // Identifiant de l'enfant sélectionné dans les onglets de comparaison historique
  const [selectedChildId, setSelectedChildId] = useState<string>(
    childrenList[0]?.id || ''
  );
  // Mois sélectionné pour le détail interactif éventuel
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  // Synchronisation automatique si la liste des enfants change (ex. ajout/suppression) : resélectionne le premier enfant
  React.useEffect(() => {
    if (childrenList.length > 0 && !childrenList.some((c) => c.id === selectedChildId)) {
      setSelectedChildId(childrenList[0].id);
      setSelectedMonthKey(null);
    }
  }, [childrenList, selectedChildId]);

  // Calcul des indicateurs du mois courant pour chaque enfant (alimentant les cartes et barres de progression)
  const currentMonthProgress = useMemo(() => {
    const startOfMonth = `${currentMonthKey}-01`;
    const curYear = parseInt(currentMonthKey.split('-')[0], 10);
    const curMonth = parseInt(currentMonthKey.split('-')[1], 10);
    const lastDay = new Date(curYear, curMonth, 0).getDate();
    const endOfMonth = `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`;

    return childrenList.map((ch) => {
      // 1. Budget alloué : priorité au budget mensuel explicite, sinon cumul des allocations du mois, sinon `allocatedTotal`
      const chBudget = db.budgets.find(
        (b) => b.userId === ch.id && b.start.slice(0, 7) === currentMonthKey
      );
      const allocSum = db.allocations
        .filter(
          (a) =>
            a.childId === ch.id &&
            a.date >= startOfMonth &&
            a.date <= endOfMonth
        )
        .reduce((s, a) => s + a.amount, 0);

      const allocated =
        chBudget?.total || (allocSum > 0 ? allocSum : ch.allocatedTotal || 0);

      // 2. Dépenses et achats réels de l'enfant (somme globale agrégée sans aucun libellé d'article)
      const chExp = db.expenses
        .filter(
          (e) =>
            e.userId === ch.id &&
            e.date >= startOfMonth &&
            e.date <= endOfMonth
        )
        .reduce((s, e) => s + e.amount, 0);
      const chPur = db.purchases
        .filter(
          (p) =>
            p.userId === ch.id &&
            p.date >= startOfMonth &&
            p.date <= endOfMonth
        )
        .reduce((s, p) => s + p.price, 0);

      // Total consommé, reste borné à 0 minimum, et pourcentage d'avancement arrondi
      const spent = chExp + chPur;
      const remaining = Math.max(0, allocated - spent);
      const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

      return {
        child: ch,
        allocated,
        spent,
        remaining,
        pct,
      };
    });
  }, [childrenList, db.budgets, db.allocations, db.expenses, db.purchases, currentMonthKey]);

  // Données historiques multi-mois précalculées par identifiant d'enfant sur la fenêtre des 6 mois
  const historicalDataByChild = useMemo(() => {
    const map: Record<string, MonthData[]> = {};

    for (const ch of childrenList) {
      map[ch.id] = pastMonths.map((m) => {
        // Budget mensuel pour ce mois (ou somme des allocations de la période)
        const b = db.budgets.find(
          (bg) => bg.userId === ch.id && bg.start.slice(0, 7) === m.key
        );
        const allocs = db.allocations
          .filter(
            (a) => a.childId === ch.id && a.date >= m.start && a.date <= m.end
          )
          .reduce((s, a) => s + a.amount, 0);

        let allocated = b?.total || allocs;
        if (allocated === 0 && m.key === currentMonthKey) {
          allocated = ch.allocatedTotal || ch.balance || 0;
        }

        // Cumul des dépenses directes et achats sur le mois `m` (strictement agrégé)
        const expTot = db.expenses
          .filter(
            (e) => e.userId === ch.id && e.date >= m.start && e.date <= m.end
          )
          .reduce((s, e) => s + e.amount, 0);
        const purTot = db.purchases
          .filter(
            (p) => p.userId === ch.id && p.date >= m.start && p.date <= m.end
          )
          .reduce((s, p) => s + p.price, 0);

        const spent = expTot + purTot;
        const remaining = Math.max(0, allocated - spent);
        const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

        return {
          monthKey: m.key,
          monthLabel: m.label,
          shortLabel: m.shortLabel,
          allocated,
          spent,
          remaining,
          pct,
        };
      });
    }

    return map;
  }, [childrenList, pastMonths, db.budgets, db.allocations, db.expenses, db.purchases, currentMonthKey]);

  // État vide affiché à l'écran lorsque le parent n'a aucun compte enfant rattaché :
  // carte blanche centrée avec icône grise `people-outline` et message FR/AR
  if (childrenList.length === 0) {
    return (
      <View style={styles.emptyCard}>
        {/* Icône grise illustrant l'absence de membres enfants */}
        <Ionicons name="people-outline" size={32} color={colors.muted} />
        {/* Message informatif localisé */}
        <Text style={styles.emptyText}>
          {isRTL
            ? 'لا يوجد أبناء مرتبطون بهذا الحساب.'
            : 'Aucun compte enfant rattaché à ce foyer.'}
        </Text>
      </View>
    );
  }

  // Enfant actuellement sélectionné pour l'affichage de l'histogramme comparatif (repli sur le 1er enfant)
  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) || childrenList[0];

  // Série mensuelle normalisée via `getChildMonthlyHistory` pour alimenter `PillBarChart`
  const activeHistory = useMemo(() => {
    if (!activeChild) return [];
    return getChildMonthlyHistory(
      db,
      activeChild.id,
      currentMonthKey,
      langue === 'ar' ? 'ar' : langue === 'en' ? 'en' : 'fr'
    );
  }, [db, activeChild, currentMonthKey, langue]);

  return (
    <View style={styles.container}>
      {/* 1. SECTION : PROGRESSION DU MOIS EN COURS — Titre + notice de confidentialité verte avec cadenas */}
      <View style={styles.sectionHeader}>
        <SectionTitle>
          {isRTL ? 'متابعة ميزانية الأبناء' : 'Progression du budget alloué aux enfants'}
        </SectionTitle>
        {/* Notice rappelant qu'aucun détail d'achat personnel de l'enfant n'est exposé au parent */}
        <Text style={styles.privacyNotice}>
          🔒 {isRTL ? 'حماية الخصوصية : تُعرض مؤشرات الاستهلاك الإجمالية فقط دون تفاصيل المشتريات الشخصية' : 'Confidentialité préservée : Seule la progression globale est affichée, sans détails des achats personnels.'}
        </Text>
      </View>

      {/* Liste verticale des cartes individuelles de progression budgétaire (1 carte par enfant) */}
      <View style={styles.cardsList}>
        {currentMonthProgress.map(({ child, allocated, spent, remaining, pct }) => (
          /* Carte enfant : fond blanc par défaut, passe au rose pâle (#FFF5F5) avec bordure corail en cas de dépassement (> 100 %) */
          <View
            key={child.id}
            style={[
              styles.childCard,
              pct > 100 && { borderColor: colors.coral, backgroundColor: '#FFF5F5' },
            ]}
          >
            {/* En-tête de la carte enfant (inversé en arabe RTL) : avatar, nom/email et badge de pourcentage */}
            <View
              style={[
                styles.childCardHeader,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {/* Pastille avatar circulaire vert forêt translucide avec icône personne */}
              <View style={styles.avatarBox}>
                <Ionicons name="person" size={20} color={colors.forest} />
              </View>
              {/* Identité de l'enfant (nom en gras + e-mail), alignée selon le sens RTL */}
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[styles.childName, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {child.name}
                </Text>
                <Text style={[styles.childEmail, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {child.email}
                </Text>
              </View>
              {/* Badge de pourcentage consommé : gris neutre par défaut, fond rouge pâle (#FEE2E2) + mention Dépassement/تجاوز si > 100 % */}
              <View
                style={[
                  styles.pctBadge,
                  pct > 100 && { backgroundColor: '#FEE2E2', borderColor: colors.coral },
                ]}
              >
                <Text style={[styles.pctBadgeText, pct > 100 && { color: colors.coral, fontWeight: '800' }]}>
                  {pct > 100 ? `${pct}% · ${isRTL ? 'تجاوز' : 'Dépassement'}` : `${pct}%`}
                </Text>
              </View>
            </View>

            {/* Barre de progression horizontale de l'enfant :
                - Piste grise (`gaugeTrack`)
                - Remplissage borné visuellement à 100 % (`Math.min(pct, 100)%`)
                - Couleur dynamique : vert menthe (`colors.mint`) < 80 %, doré (`colors.gold`) entre 80 % et 100 %, rouge corail (`colors.coral`) si > 100 % */}
            <View style={styles.gaugeTrack}>
              <View
                style={[
                  styles.gaugeFill,
                  {
                    width: `${Math.min(pct, 100)}%`,
                    backgroundColor: pct > 100 ? colors.coral : pct >= 80 ? colors.gold : colors.mint,
                  },
                ]}
              />
            </View>

            {/* Grille à 3 colonnes affichant les totaux agrégés en DT (ordre inversé en RTL) */}
            <View
              style={[
                styles.metricsGrid,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {/* Colonne 1 : Montant total alloué pour le mois */}
              <View style={styles.metricCol}>
                <Text style={styles.metricLabel}>
                  {isRTL ? 'المخصص' : 'Alloué'}
                </Text>
                <Text style={styles.metricVal}>{formatTND(allocated)}</Text>
              </View>
              {/* Colonne 2 : Montant total consommé (passe en rouge corail si > 100 %) */}
              <View style={styles.metricCol}>
                <Text style={styles.metricLabel}>
                  {isRTL ? 'المستهلك' : 'Consommé'}
                </Text>
                <Text
                  style={[
                    styles.metricVal,
                    pct > 100 && { color: colors.coral },
                  ]}
                >
                  {formatTND(spent)}
                </Text>
              </View>
              {/* Colonne 3 : Reste disponible (passe en rouge corail si épuisé à 0 avec allocation > 0, vert forêt sinon) */}
              <View style={styles.metricCol}>
                <Text style={styles.metricLabel}>
                  {isRTL ? 'المتبقي' : 'Restant'}
                </Text>
                <Text
                  style={[
                    styles.metricVal,
                    { color: remaining === 0 && allocated > 0 ? colors.coral : colors.forest },
                  ]}
                >
                  {formatTND(remaining)}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* 2. SECTION : HISTORIQUE COMPARATIF MULTI-MOIS — Titre et sous-titre explicatif */}
      <View style={[styles.sectionHeader, { marginTop: 24 }]}>
        <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
          {isRTL
            ? 'مقارنة تاريخية لاستهلاك الأبناء عبر الأشهر'
            : langue === 'en'
            ? 'Historical monthly child spending comparison'
            : 'Comparaison historique de consommation entre les mois'}
        </SectionTitle>
        <Text style={[styles.sectionSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
          {isRTL
            ? 'رسم بياني يعتمد على البيانات الحقيقية المحفوظة في قاعدة البيانات لمقارنة استهلاك الميزانية من شهر لآخر.'
            : langue === 'en'
            ? 'Comparison charts built from real recorded data across recent months.'
            : 'Graphiques comparatifs construits à partir des données réelles enregistrées dans la base de données.'}
        </Text>
      </View>

      {/* Sélecteur par onglets/pilules de l'enfant actif (affiché uniquement si le foyer compte plusieurs enfants) */}
      {childrenList.length > 1 && (
        <View style={[styles.childTabs, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {childrenList.map((ch) => {
            const isSelected = ch.id === activeChild?.id;
            return (
              /* Pilule tactile : fond blanc/bordure par défaut, fond vert forêt et texte blanc quand sélectionnée */
              <TouchableOpacity
                key={ch.id}
                style={[styles.childTab, isSelected && styles.childTabActive]}
                onPress={() => setSelectedChildId(ch.id)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.childTabText,
                    isSelected && styles.childTabTextActive,
                  ]}
                >
                  {ch.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* GRAPHIQUE COMPARATIF DU BUDGET PAR MOIS (PILL BAR CHART STANDARDISÉ) :
          affiche les barres verticales sur 6 mois en DT (ou د.ت en arabe) pour l'enfant actif */}
      <PillBarChart
        title={
          childrenList.length > 1 && activeChild
            ? `${activeChild.name} · ${
                isRTL
                  ? 'مصاريف الطفل الشهرية · د.ت'
                  : langue === 'en'
                  ? 'Monthly child expenses · DT'
                  : 'Dépenses mensuelles · DT'
              }`
            : isRTL
            ? 'مصاريف الطفل الشهرية · د.ت'
            : langue === 'en'
            ? 'Monthly child expenses · DT'
            : "Dépenses mensuelles de l'enfant · DT"
        }
        subtitle={
          isRTL
            ? 'تطور نسبة استهلاك الميزانية الشهرية'
            : 'Évolution du taux de consommation du budget alloué'
        }
        items={activeHistory}
        unit={isRTL ? 'د.ت' : 'DT'}
        toDateLabel={
          isRTL ? 'الشهر الحالي' : langue === 'en' ? 'to date' : 'en cours'
        }
        isRTL={isRTL}
      />
    </View>
  );
}

// Feuille de styles du tableau de bord analytique des enfants
const styles = StyleSheet.create({
  // Conteneur racine des deux sections
  container: {
    marginVertical: 12,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  privacyNotice: {
    fontSize: 11,
    color: colors.forest,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 16,
  },
  // Carte d'état vide (aucun enfant rattaché)
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: 10,
  },
  emptyText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  // Liste et carte individuelle de progression d'un enfant
  cardsList: {
    gap: 12,
  },
  childCard: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  childCardHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(27, 67, 50, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forest,
  },
  childEmail: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  pctBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  pctBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
  // Piste et remplissage de la barre de progression budgétaire
  gaugeTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.track || '#EAEAEA',
    overflow: 'hidden',
    marginVertical: 8,
  },
  gaugeFill: {
    height: '100%',
    borderRadius: 4,
  },
  // Grille 3 colonnes (Alloué / Consommé / Restant)
  metricsGrid: {
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: colors.muted,
    marginBottom: 2,
  },
  metricVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
  },
  // Pilules de sélection de l'enfant actif pour le graphique comparatif
  childTabs: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 10,
    flexWrap: 'wrap',
  },
  childTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  childTabActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  childTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.forest,
  },
  childTabTextActive: {
    color: colors.white,
  },
});
