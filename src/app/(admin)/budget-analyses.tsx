/**
 * FICHIER : src/app/(admin)/budget-analyses.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-008-BUDGET-ANALYSES
 * ÉCRAN : BUDGETS ET ANALYSES FINANCIÈRES DU FOYER (Family Budgets & Analytics)
 *
 * MISSION DU FICHIER :
 * Fournir au parent une vision analytique et consolidée des dépenses familiales :
 * 1. Définition et suivi du budget global mensuel du foyer (plafond unique synchronisé).
 * 2. Répartition par catégorie de dépenses (Alimentation, Éducation, Enfant, Transport...).
 * 3. Historique comparatif sur 6 mois des dépenses globales du Parent (achats + dépenses + allocations).
 * 4. Suivi individuel et multi-mois de chaque enfant via `ChildrenBudgetAnalytics`.
 * 5. Indicateurs de santé budgétaire et alertes de dépassement (global et par catégorie).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet au Parent de piloter le plafond budgétaire mensuel du foyer, de détecter
 * immédiatement les enveloppes dépassées en rouge corail, et d'analyser les tendances
 * sur 6 mois tout en respectant la confidentialité des achats personnels des enfants.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Carte héro vert forêt affichant le « BUDGET DU MOIS », un bouton « Ajuster », la jauge
 *   de progression (menthe ou rouge corail en cas de dépassement), le total dépensé, le reste
 *   et un badge d'état (« Budget sous contrôle » ou « Attention : dépassement »).
 * - Carte blanche d'incitation avec icône portefeuille si aucun budget n'est défini (`0`).
 * - Liste des cartes de catégories avec barre colorée (`forest` < 80 %, `gold` 80-100 %,
 *   `coral` > 100 %), pastille « Dépassement » et détail Consommé / Reste / Prévu.
 * - Graphique `PillBarChart` d'évolution sur 6 mois du parent et du foyer.
 * - Section `ChildrenBudgetAnalytics` comparant les allocations et consommations des enfants.
 * - Fenêtre modale (bottom sheet) pour saisir et enregistrer le nouveau Budget du mois.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes crayon, alerte, coche, portefeuille et fermeture.
 * - `expo-router` (`useRouter`) : retour vers les onglets principaux (`/(tabs)`).
 * - `react` (`useMemo`, `useState`) : agrégations SQLite mémorisées et états de la modale budget.
 * - `react-native` (`Alert`, `Modal`, `ScrollView`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : UI et modale.
 * - `@/components/Screen`, `@/components/ui`, `@/components/ChildrenBudgetAnalytics` : gabarit, graphiques et widgets.
 * - `@/utils/analyticsHistory`, `@/utils/categoryMatching`, `@/utils/format`, `@/utils/i18n`, `@/state/store`, `@/constants/theme`.
 */

// Icônes vectorielles Ionicons (crayon d'édition, triangle d'alerte, coche validation, portefeuille vide, croix)
import { Ionicons } from '@expo/vector-icons';
// Hook de navigation Expo Router permettant le retour vers `/(tabs)`
import { useRouter } from 'expo-router';
// Hooks React : `useMemo` mémorise les agrégations financières ; `useState` pilote la modale de budget
import React, { useMemo, useState } from 'react';
// Primitives React Native : alerte de confirmation, modale d'édition du budget, défilement, styles et éléments visuels
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
// Conteneur clavier sécurisé multi-plateforme (Android / iOS / Web) + verrou directionnel LTR pour modales
import { KeyboardModalContainer } from '@/components/KeyboardModalContainer';
// Gabarit de page standard Masrouf avec barre d'en-tête traduite et bouton retour
import { Screen } from '@/components/Screen';
// Composants UI atomiques : bannière erreur (`AlertBanner`), boutons (`Button`), surtitre (`Eyebrow`), champ (`Input`), graphique 6 mois (`PillBarChart`), titres (`SectionTitle`) et `Body`
import { AlertBanner, Body, Button, Eyebrow, Input, PillBarChart, SectionTitle } from '@/components/ui';
// Widget dédié affichant l'avancement budgétaire mensuel et l'historique comparatif de chaque enfant sans exposer ses achats
import { ChildrenBudgetAnalytics } from '@/components/ChildrenBudgetAnalytics';
// Utilitaire calculant les 6 derniers mois de dépenses consolidées du Parent (dépenses + achats + allocations)
import { getParentTotalMonthlyHistory } from '@/utils/analyticsHistory';
// Palette officielle (`forest`, `mint`, `coral`, `gold`, `warm`, `white`, `muted`, `border`, `gray`) et rayons (`radius`)
import { colors, radius } from '@/constants/theme';
// Store global fournissant `db`, l'utilisateur connecté `me`, `selectedBudget` et les actions `saveBudget` / `saveFamilyBudget`
import { useStore } from '@/state/store';
// Formateur monétaire officiel en Dinar Tunisien à 3 décimales (ex. `1,200.000 DT`)
import { formatTND } from '@/utils/format';
// Hook d'internationalisation fournissant `t()`, le booléen RTL `isRTL` et la langue active `langue` (`fr`/`ar`/`en`)
import { useTranslation } from '@/utils/i18n';
// Utilitaires fusionnant toutes les variantes de la catégorie « Enfant » sous le libellé canonique unique `CANONICAL_ENFANT_NAME`
import {
  isChildrenCategory,
  findEnfantCategory,
  CANONICAL_ENFANT_ID,
  CANONICAL_ENFANT_NAME,
} from '@/utils/categoryMatching';

/**
 * MISSION DE L'ÉCRAN : FamilyBudgetAnalysesScreen
 *   Centralise la configuration du Budget mensuel du foyer, la ventilation par catégorie
 *   avec jauges de dépassement, la courbe historique du Parent et l'analyse budgétaire des Enfants.
 */
export default function FamilyBudgetAnalysesScreen() {
  // Routeur Expo utilisé pour revenir vers l'écran principal `(tabs)`
  const router = useRouter();
  // Base locale SQLite, profil Parent (`me`), budget sélectionné et actions de sauvegarde budgétaire
  const { db, me, selectedBudget, actions } = useStore();
  // Outils de traduction, sens droite-à-gauche et langue active (FR / AR / EN)
  const { t, isRTL, langue } = useTranslation();

  // Helper trilingue garantissant un affichage complet en FR, AR et EN
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // Bornes calendaires du mois civil courant (`AAAA-MM-01` à `AAAA-MM-dernierJour`)
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const y = now.getFullYear();
  const m = now.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const startOfMonth = `${currentMonthKey}-01`;
  const endOfMonth = `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`;

  // États de la fenêtre modale d'édition du Budget mensuel du foyer
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetBusy, setBudgetBusy] = useState(false);
  const [budgetError, setBudgetError] = useState('');

  // Enfants rattachés au Parent connecté (par `parentId` ou même `familyId`)
  const childrenList = db.users.filter(
    (u) => u.role === 'child' && (u.parentId === me?.id || u.familyId === me?.familyId)
  );

  // Budget mensuel unique de référence centrale (synchronisé entre l'accueil, budgets et analyses)
  const activeUserBudget =
    selectedBudget ||
    db.budgets.find((b) => b.userId === me?.id && b.start.slice(0, 7) === currentMonthKey) ||
    db.budgets.find((b) => b.userId === me?.id);

  // Budget familial du mois courant (table `family_budgets`)
  const familyBudget = db.familyBudgets.find(
    (b) => b.parentId === me?.id && (b.month === currentMonthKey || b.start === startOfMonth)
  );
  // Montant du Budget du mois : garanti unique et identique sur toutes les pages
  const totalBudgeted = activeUserBudget?.total ?? familyBudget?.totalBudget ?? familyBudget?.total ?? 0;

  // Dépenses du parent (achats + dépenses directes + argent donné aux enfants dans la catégorie Enfant)
  const parentSpent = useMemo(() => {
    if (!me) return 0;
    // Somme des dépenses directes du parent (incluant les allocations aux enfants)
    const eTot = db.expenses
      .filter((e) => e.userId === me.id && e.date >= startOfMonth && e.date <= endOfMonth)
      .reduce((s, e) => s + e.amount, 0);
    // Somme des achats de produits du parent
    const pTot = db.purchases
      .filter((p) => p.userId === me.id && p.date >= startOfMonth && p.date <= endOfMonth)
      .reduce((s, p) => s + p.price, 0);
    // Total dépensé par le parent
    return eTot + pTot;
  }, [db.expenses, db.purchases, me, startOfMonth, endOfMonth]);

  // Historique 6 mois pour profil PARENT (Achats + Dépenses directes + Allocations aux enfants)
  const parentTotalHistory = useMemo(() => {
    if (!me) return [];
    return getParentTotalMonthlyHistory(
      db,
      me.id,
      currentMonthKey,
      langue === 'ar' ? 'ar' : langue === 'en' ? 'en' : 'fr'
    );
  }, [db, me, currentMonthKey, langue]);

  // Total dépensé unique (sans double comptage de l'argent donné aux enfants)
  const totalSpent = parentSpent;
  // Pourcentage consommé plafonné à 100 % pour la largeur visuelle de la jauge (0 si aucun budget)
  const percentUsed = totalBudgeted > 0 ? Math.min(Math.round((totalSpent / totalBudgeted) * 100), 100) : 0;
  // Reste du Budget du mois (borné à 0 minimum)
  const remaining = totalBudgeted > 0 ? Math.max(totalBudgeted - totalSpent, 0) : 0;
  // Drapeau de dépassement budgétaire : déclenche l'affichage en rouge corail et l'alerte
  const isOverBudget = totalBudgeted > 0 && totalSpent > totalBudgeted;

  // Répartition par catégorie des dépenses du Budget du mois avec consommation exacte de chaque enveloppe
  const categoryStats = useMemo(() => {
    const map: Record<string, number> = {};
    // Cumul des dépenses directes du mois regroupées par catégorie (fusion canonique pour « Enfant »)
    for (const exp of db.expenses.filter((e) => e.userId === me?.id && e.date >= startOfMonth && e.date <= endOfMonth)) {
      const cat = db.categories.find((c) => c.id === exp.categoryId);
      const isEnf = isChildrenCategory(cat) || isChildrenCategory(exp.categoryId);
      const name = isEnf ? CANONICAL_ENFANT_NAME : (cat?.name || 'Autres');
      map[name] = (map[name] || 0) + exp.amount;
    }
    // Cumul des achats de produits du mois regroupés via la catégorie de leur produit
    for (const pur of db.purchases.filter((p) => p.userId === me?.id && p.date >= startOfMonth && p.date <= endOfMonth)) {
      const prod = db.products.find((pr) => pr.id === pur.productId);
      const cat = db.categories.find((c) => c.id === prod?.categoryId);
      const isEnf = isChildrenCategory(cat) || isChildrenCategory(prod?.categoryId);
      const name = isEnf ? CANONICAL_ENFANT_NAME : (cat?.name || 'Autres');
      map[name] = (map[name] || 0) + pur.price;
    }

    // Récupérer toutes les allocations d'enveloppes de la période active
    const allocs = activeUserBudget?.allocations || familyBudget?.allocations || {};

    // Inclure aussi toutes les catégories ayant une enveloppe allouée dans le budget actif même à 0 DT dépensé
    for (const [catId, allocVal] of Object.entries(allocs)) {
      if ((allocVal ?? 0) > 0) {
        const cat = db.categories.find((c) => c.id === catId);
        const isEnf = isChildrenCategory(catId) || isChildrenCategory(cat);
        const name = isEnf ? CANONICAL_ENFANT_NAME : (cat?.name || catId);
        if (map[name] === undefined) {
          map[name] = 0;
        }
      }
    }

    // Transformation de la table agrégée en liste triée avec calculs prévu / consommé / reliquat / part
    return Object.entries(map).map(([name, amount]) => {
      const isThisEnfant = isChildrenCategory(name);
      let plannedAmount = 0;
      if (isThisEnfant) {
        for (const [k, v] of Object.entries(allocs)) {
          if (isChildrenCategory(k) || isChildrenCategory(db.categories.find((c) => c.id === k))) {
            plannedAmount += Number(v) || 0;
          }
        }
      } else {
        const catObj = db.categories.find(
          (c) => c.name === name || c.id === name
        );
        plannedAmount = catObj
          ? (allocs[catObj.id] ?? 0)
          : 0;
      }

      // Pourcentage planifié dans le budget total du mois
      const plannedPct = totalBudgeted > 0 ? Math.round((plannedAmount / totalBudgeted) * 100) : 0;

      // Pourcentage exact consommé de l'enveloppe allouée (arrondi à 1 décimale)
      const consumedPct = plannedAmount > 0
        ? Math.round((amount / plannedAmount) * 1000) / 10
        : 0;

      // Reliquat restant de l'enveloppe
      const remaining = Math.max(0, plannedAmount - amount);

      // Part dans l'ensemble des dépenses du mois
      const shareOfTotal = totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;

      return {
        name,
        amount,
        plannedAmount,
        plannedPct,
        consumedPct,
        remaining,
        shareOfTotal,
      };
    }).sort((a, b) => {
      // Tri décroissant par montant dépensé, puis par enveloppe planifiée
      if (b.amount !== a.amount) return b.amount - a.amount;
      return b.plannedAmount - a.plannedAmount;
    });
  }, [db.expenses, db.purchases, db.categories, db.products, me, totalSpent, totalBudgeted, activeUserBudget, familyBudget, startOfMonth, endOfMonth]);

  // Progression budgétaire individuelle mémorisée de chaque enfant (alloué, dépensé, restant, %)
  const childrenBudgetProgress = useMemo(() => {
    return childrenList.map((ch) => {
      const chBudget = db.budgets.find((b) => b.userId === ch.id && b.start === startOfMonth);
      const allocated = chBudget?.total || ch.allocatedTotal || 0;
      const chExp = db.expenses
        .filter((e) => e.userId === ch.id && e.date >= startOfMonth && e.date <= endOfMonth)
        .reduce((s, e) => s + e.amount, 0);
      const chPur = db.purchases
        .filter((p) => p.userId === ch.id && p.date >= startOfMonth && p.date <= endOfMonth)
        .reduce((s, p) => s + p.price, 0);
      const spent = chExp + chPur;
      const chRemaining = Math.max(0, allocated - spent);
      const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;
      return {
        child: ch,
        allocated,
        spent,
        remaining: chRemaining,
        pct,
      };
    });
  }, [childrenList, db.budgets, db.expenses, db.purchases, startOfMonth, endOfMonth]);

  /**
   * MISSION DE LA FONCTION : handleOpenBudgetModal
   *   Ouvre la fenêtre modale d'ajustement du plafond budgétaire mensuel du Parent
   *   pré-remplie avec le montant actuel (`totalBudgeted`).
   */
  const handleOpenBudgetModal = () => {
    // Pré-remplissage du champ TND si un budget existe déjà (> 0)
    setBudgetAmount(totalBudgeted > 0 ? String(totalBudgeted) : '');
    // Nettoyage d'éventuelles erreurs précédentes
    setBudgetError('');
    // Affichage de la modale bottom sheet
    setBudgetModal(true);
  };

  /**
   * MISSION DE LA FONCTION : handleSaveBudget
   *   Valide le montant saisi (> 0) puis synchronise simultanément le budget personnel du Parent
   *   (`actions.saveBudget`) et l'enregistrement familial mensuel (`actions.saveFamilyBudget`)
   *   afin que l'Accueil, le Calendrier et les Analyses affichent tous le même plafond.
   */
  const handleSaveBudget = async () => {
    // Normalisation virgule -> point et vérification numérique stricte (> 0)
    const numGlobal = parseFloat(budgetAmount.replace(',', '.'));
    if (isNaN(numGlobal) || numGlobal <= 0) {
      setBudgetError('Veuillez entrer un montant valide supérieur à 0.');
      return;
    }

    setBudgetBusy(true);
    setBudgetError('');

    // 1. Sauvegarde dans les budgets centraux de l'utilisateur (utilisé par Accueil et Analyses)
    actions.saveBudget({
      id: activeUserBudget?.id,
      start: startOfMonth,
      end: endOfMonth,
      total: numGlobal,
      allocations: activeUserBudget?.allocations || familyBudget?.allocations || {},
    });

    // 2. Synchronisation dans le budget familial du foyer
    actions.saveFamilyBudget({
      id: familyBudget?.id,
      start: startOfMonth,
      end: endOfMonth,
      month: currentMonthKey,
      total: numGlobal,
      totalBudget: numGlobal,
      allocations: familyBudget?.allocations || activeUserBudget?.allocations || {},
    });

    setBudgetBusy(false);
    setBudgetModal(false);
    // Boîte de dialogue native confirmant la mise à jour du plafond mensuel
    Alert.alert('Succès', 'Budget du mois mis à jour avec succès.');
  };

  return (
    // Gabarit d'écran principal avec titre traduit et bouton retour vers les onglets `(tabs)`
    <Screen
      title={t('budgets_analyses')}
      back
      onBack={() => router.replace('/(tabs)')}
    >
      {/* Zone principale (le défilement vertical est assuré directement par le gabarit Screen) */}
      <View style={styles.container}>
        {/* Surtitre contextuel aligné selon le sens de lecture */}
        <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
          {tr(
            'ANALYTIQUE & CONTRÔLE BUDGÉTAIRE',
            'التحليلات ومراقبة الميزانية',
            'ANALYTICS & BUDGET CONTROL'
          )}
        </Eyebrow>

        {/* CARTE DE JAUGE BUDGÉTAIRE MENSUELLE : fond vert forêt, montant global, barre et badge d'état */}
        <View style={styles.budgetHeroCard}>
          {/* En-tête de la carte héro : mois + montant, bouton « Ajuster » */}
          <View
            style={[
              styles.budgetHeroHeader,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View>
              <Text style={[styles.budgetMonthLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {tr(
                  `BUDGET DU MOIS (${currentMonthKey})`,
                  `ميزانية الشهر (${currentMonthKey})`,
                  `MONTHLY BUDGET (${currentMonthKey})`
                )}
              </Text>
              <Text style={[styles.budgetHeroTotal, { textAlign: isRTL ? 'right' : 'left' }]}>
                {formatTND(totalBudgeted)}
              </Text>
            </View>

            {/* Bouton translucide vert menthe ouvrant la modale de modification du budget */}
            <TouchableOpacity
              style={[styles.editBudgetBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={handleOpenBudgetModal}
              activeOpacity={0.8}
            >
              <Ionicons name="pencil" size={16} color={colors.mint} />
              <Text style={styles.editBudgetBtnText}>{tr('Ajuster', 'تعديل', 'Adjust')}</Text>
            </TouchableOpacity>
          </View>

          {/* Barre de progression horizontale : remplissage menthe normal ou rouge corail si dépassé */}
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${percentUsed}%` },
                isOverBudget && { backgroundColor: colors.coral },
              ]}
            />
          </View>

          {/* Ligne de légende sous la jauge : montant dépensé (%) vs reste ou dépassement */}
          <View style={[styles.budgetLegendRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.legendSpent}>
              {tr(
                `Dépensé : ${formatTND(totalSpent)} (${percentUsed}%)`,
                `المصروف : ${formatTND(totalSpent)} (${percentUsed}%)`,
                `Spent: ${formatTND(totalSpent)} (${percentUsed}%)`
              )}
            </Text>
            <Text style={styles.legendRemaining}>
              {isOverBudget
                ? tr(
                    `Dépassement de ${formatTND(totalSpent - totalBudgeted)}`,
                    `تجاوز بمقدار ${formatTND(totalSpent - totalBudgeted)}`,
                    `Exceeded by ${formatTND(totalSpent - totalBudgeted)}`
                  )
                : tr(
                    `Reste : ${formatTND(remaining)}`,
                    `المتبقي : ${formatTND(remaining)}`,
                    `Remaining: ${formatTND(remaining)}`
                  )}
            </Text>
          </View>

          {/* Badge récapitulatif : bannière rouge si dépassement, bannière menthe si sous contrôle */}
          {isOverBudget ? (
            <View style={[styles.budgetAlertBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="warning" size={16} color={colors.coral} />
              <Text style={[styles.budgetAlertText, { textAlign: isRTL ? 'right' : 'left' }]}>
                {tr(
                  'Attention : Votre foyer a dépassé le budget prévu ce mois-ci.',
                  'تنبيه: لقد تجاوزت الأسرة الميزانية المخططة لهذا الشهر.',
                  'Warning: Your household exceeded this month’s planned budget.'
                )}
              </Text>
            </View>
          ) : (
            <View style={[styles.budgetGoodBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="checkmark-circle" size={16} color={colors.forest} />
              <Text style={[styles.budgetGoodText, { textAlign: isRTL ? 'right' : 'left' }]}>
                {tr(
                  'Budget sous contrôle. Continuez ainsi !',
                  'الميزانية تحت السيطرة. أحسنت!',
                  'Budget under control. Keep it up!'
                )}
              </Text>
            </View>
          )}
        </View>

        {/* Carte d'incitation affichée uniquement si aucun budget mensuel n'a encore été défini (total = 0) */}
        {totalBudgeted === 0 && (
          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: radius.card,
              padding: 16,
              marginBottom: 16,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
            }}
          >
            <Ionicons name="wallet-outline" size={32} color={colors.forest} style={{ marginBottom: 6 }} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.forest, marginBottom: 4, textAlign: 'center' }}>
              {tr('Aucun budget défini pour ce mois', 'لم يتم تحديد أي ميزانية لهذا الشهر', 'No budget set for this month')}
            </Text>
            <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center', marginBottom: 12 }}>
              {tr(
                'Fixez votre Budget du mois pour suivre vos dépenses et allouer l’argent de vos enfants.',
                'حدد ميزانية الشهر لتتبع النفقات وإدارة مصروف الأبناء.',
                'Set your monthly budget to track expenses and manage children allowances.'
              )}
            </Text>
            {/* Bouton principal ouvrant la modale de définition du budget mensuel */}
            <Button
              label={tr('Définir le budget du mois', 'تحديد ميزانية الشهر', 'Set monthly budget')}
              onPress={handleOpenBudgetModal}
            />
          </View>
        )}

        {/* RÉPARTITION PAR CATÉGORIE : cartes détaillant consommation, reste et enveloppe prévue */}
        <View style={styles.sectionWrap}>
          <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {tr('Dépenses par catégorie', 'المصاريف حسب الفئة', 'Expenses by category')}
          </SectionTitle>

          {categoryStats.length === 0 ? (
            // État vide si aucune dépense ni enveloppe allouée ce mois-ci
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {tr(
                  'Aucune transaction enregistrée pour ce mois-ci.',
                  'لم يتم تسجيل أي معاملة لهذا الشهر.',
                  'No transactions recorded for this month.'
                )}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {categoryStats.map((cat, idx) => {
                // Drapeau de dépassement de l'enveloppe spécifique de la catégorie
                const isCatExceeded = cat.plannedAmount > 0 && cat.amount > cat.plannedAmount;
                // Montant exact du dépassement de la catégorie
                const catOverAmount = cat.plannedAmount > 0 ? Math.max(0, cat.amount - cat.plannedAmount) : 0;
                const hasBudget = cat.plannedAmount > 0;

                // Progression de la jauge : proportionnelle au budget alloué de l'enveloppe (ou part des dépenses si hors budget)
                const progressFillPct = hasBudget
                  ? Math.min(100, Math.max(0, cat.consumedPct))
                  : Math.min(100, Math.max(0, cat.shareOfTotal));

                // Couleur sémantique de la barre :
                // Vert forêt (< 80%), Ambre/Or (80% - 100%), Rouge Corail (> 100%)
                const barColor = isCatExceeded
                  ? colors.coral
                  : cat.consumedPct >= 80
                    ? colors.gold
                    : colors.forest;

                return (
                  // Carte catégorie (bordure rouge corail et fond rosé léger `#FFF5F5` si dépassée)
                  <View
                    key={idx}
                    style={[
                      styles.categoryRow,
                      isCatExceeded && { borderColor: colors.coral, backgroundColor: '#FFF5F5' },
                    ]}
                  >
                    {/* Ligne supérieure : nom de catégorie (+ pastille rouge « Dépassement » si dépassée) et montant dépensé */}
                    <View style={[styles.catHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.catName, isCatExceeded && { color: colors.coral }]}>
                          {cat.name}
                        </Text>
                        {isCatExceeded ? (
                          <View style={styles.catExceededPill}>
                            <Text style={styles.catExceededPillText}>
                              {tr('Dépassement', 'تجاوز', 'Exceeded')}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[styles.catAmount, isCatExceeded && { color: colors.coral }]}>
                        {formatTND(cat.amount)}
                      </Text>
                    </View>

                    {/* Barre de progression proportionnelle au budget alloué */}
                    <View style={styles.catProgressTrack}>
                      <View
                        style={[
                          styles.catProgressFill,
                          {
                            width: `${progressFillPct}%`,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>

                    {/* Informations comparatives précises : Consommé / Reste à gauche vs Prévu (%) à droite */}
                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      {isCatExceeded ? (
                        <Text style={[styles.catPct, { color: colors.coral, fontWeight: '700' }]}>
                          {tr(
                            `Dépassement de +${formatTND(catOverAmount)} (${cat.consumedPct.toFixed(0)}%)`,
                            `تجاوز الميزانية بمقدار +${formatTND(catOverAmount)} (${cat.consumedPct.toFixed(0)}%)`,
                            `Over by +${formatTND(catOverAmount)} (${cat.consumedPct.toFixed(0)}%)`
                          )}
                        </Text>
                      ) : hasBudget ? (
                        <Text style={[styles.catPct, { color: colors.forest, fontWeight: '600' }]}>
                          {tr('Consommé : ', 'المستهلك : ', 'Used: ')}
                          <Text style={{ fontWeight: '800' }}>{cat.consumedPct.toFixed(0)}%</Text>
                          <Text style={{ color: colors.gray, fontWeight: '500' }}>
                            {` (${tr('Reste : ', 'المتبقي : ', 'Left: ')}${formatTND(cat.remaining)})`}
                          </Text>
                        </Text>
                      ) : (
                        <Text style={[styles.catPct, { color: colors.gray }]}>
                          {tr('Hors budget planifié', 'بدون ميزانية محددة', 'Outside planned budget')}
                        </Text>
                      )}

                      {hasBudget ? (
                        <Text style={[styles.catPct, { color: isCatExceeded ? colors.coral : colors.gray, fontWeight: '600' }]}>
                          {tr('Prévu : ', 'المخطط : ', 'Planned: ')}{cat.plannedPct}% ({formatTND(cat.plannedAmount)})
                        </Text>
                      ) : (
                        <Text style={[styles.catPct, { color: colors.gray }]}>
                          {cat.shareOfTotal > 0 ? tr(`${cat.shareOfTotal}% des dépenses`, `${cat.shareOfTotal}% من المصاريف`, `${cat.shareOfTotal}% of expenses`) : ''}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* COMPARAISON MENSUELLE DES DÉPENSES GLOBALES DU PARENT (PILL BAR CHART SUR 6 MOIS) */}
        <View style={styles.sectionWrap}>
          <SectionTitle>
            {isRTL
              ? 'تطور إجمالي نفقات الولي والمصروف'
              : 'Évolution des dépenses globales du parent & foyer'}
          </SectionTitle>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2, marginBottom: 10 }}>
            {isRTL
              ? 'مقارنة إجمالي النفقات والمشتريات والمبالغ المخصصة للأبناء خلال الـ 6 أشهر الماضية'
              : 'Graphique comparatif des achats, dépenses directes et montants alloués aux enfants.'}
          </Text>
          {/* Histogramme interactif à capsules arrondies permettant d'inspecter chaque mois au toucher */}
          <PillBarChart
            title={
              isRTL
                ? 'إجمالي نفقات الولي والمصروف · د.ت'
                : 'Dépenses globales du parent & foyer · DT'
            }
            subtitle={
              isRTL
                ? 'المصاريف والمشتريات والتحويلات للأبناء'
                : 'Achats personnels, dépenses et allocations aux enfants'
            }
            items={parentTotalHistory}
            unit={isRTL ? 'د.ت' : 'DT'}
            toDateLabel={
              isRTL ? 'الشهر الحالي' : langue === 'en' ? 'to date' : 'en cours'
            }
            isRTL={isRTL}
          />
        </View>

        {/* ALLOCATIONS & PROGRESSION DES ENFANTS AVEC HISTORIQUE MULTI-MOIS (CONFIDENTIALITÉ PRÉSERVÉE) */}
        <View style={styles.sectionWrap}>
          <ChildrenBudgetAnalytics
            childrenList={childrenList}
            db={db}
            currentMonthKey={currentMonthKey}
          />
        </View>
      </View>

      {/* MODAL ÉDITION BUDGET FAMILIAL : bottom sheet défilant avec protection clavier iOS/Android/Web */}
      <Modal
        visible={budgetModal}
        transparent
        animationType="slide"
        onRequestClose={() => setBudgetModal(false)}
      >
        <KeyboardModalContainer visible={budgetModal} placement="bottom">
          {/* Feuille blanche inférieure arrondie en haut */}
          <View style={styles.sheet}>
            {/* En-tête de la modale : titre, mois cible et bouton croix */}
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Fixer le Budget du mois', 'تحديد ميزانية الشهر', 'Set Monthly Budget')}
                </Text>
                <Text style={[styles.modalSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr(
                    `Plafond global du foyer pour ${currentMonthKey}`,
                    `ميزانية الشهر لـ ${currentMonthKey}`,
                    `Household monthly limit for ${currentMonthKey}`
                  )}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setBudgetModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={colors.forest} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={{ paddingBottom: 10 }}
            >
              {/* Bannière d'erreur rouge affichée si le montant saisi est invalide (<= 0 ou NaN) */}
              {budgetError ? (
                <AlertBanner tone="danger" title={t('erreur')} detail={budgetError} />
              ) : null}

              {/* Champ de saisie numérique décimal du plafond mensuel en Dinars Tunisiens */}
              <Input
                label={tr('Budget du mois (TND)', 'ميزانية الشهر (د.ت)', 'Monthly budget (TND)')}
                value={budgetAmount}
                onChangeText={(txt) => {
                  setBudgetAmount(txt);
                  setBudgetError('');
                }}
                keyboardType="decimal-pad"
                placeholder="Ex: 1200.000"
                autoFocus
              />

              {/* Boutons Enregistrer (avec indicateur de chargement) et Annuler */}
              <View style={styles.modalBtnGroup}>
                <Button
                  label={tr(
                    'Enregistrer le budget du mois',
                    'حفظ ميزانية الشهر',
                    'Save monthly budget'
                  )}
                  onPress={handleSaveBudget}
                  loading={budgetBusy}
                />
                <Button
                  label={t('annuler')}
                  variant="secondary"
                  onPress={() => setBudgetModal(false)}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>
    </Screen>
  );
}

// ============================================================================
// FEUILLE DE STYLES : CARTE HÉRO BUDGET, CATÉGORIES, ENFANTS ET MODALE
// ============================================================================
const styles = StyleSheet.create({
  // Marge inférieure de la zone défilable
  container: {
    paddingBottom: 40,
  },
  // Carte héro vert forêt affichant le plafond budgétaire mensuel et sa jauge
  budgetHeroCard: {
    backgroundColor: colors.forest,
    borderRadius: 22,
    padding: 20,
    marginVertical: 14,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  budgetHeroHeader: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  budgetMonthLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.mint,
    letterSpacing: 0.5,
  },
  budgetHeroTotal: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.white,
    marginTop: 4,
  },
  // Bouton pilule translucide pour ouvrir la modale d'ajustement du budget
  editBudgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(46, 196, 182, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  editBudgetBtnText: {
    color: colors.mint,
    fontSize: 12,
    fontWeight: '700',
  },
  // Piste et remplissage de la jauge principale
  progressBarTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
    marginVertical: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.mint,
    borderRadius: 5,
  },
  budgetLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  legendSpent: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
  },
  legendRemaining: {
    fontSize: 12,
    color: colors.mint,
    fontWeight: '700',
  },
  // Badges d'état budgétaire (alerte corail vs contrôle vert menthe)
  budgetAlertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.coralSoft,
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
  },
  budgetAlertText: {
    color: colors.coral,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  budgetGoodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.mint,
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
  },
  budgetGoodText: {
    color: colors.forest,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  sectionWrap: {
    marginBottom: 22,
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    fontSize: 13,
    color: colors.gray,
  },
  // Carte individuelle d'une catégorie avec barre de progression
  categoryRow: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  catName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
  catAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  catProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.warm,
    overflow: 'hidden',
    marginBottom: 4,
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  catPct: {
    fontSize: 11,
    color: colors.gray,
  },
  childBreakdownCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  childHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  childName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  childSub: {
    fontSize: 11,
    color: colors.gray,
    marginTop: 1,
  },
  childBalanceBox: {
    alignItems: 'flex-end',
  },
  childBalanceLbl: {
    fontSize: 10,
    color: colors.gray,
  },
  childBalanceVal: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  childDivider: {
    height: 1,
    backgroundColor: colors.warm,
    marginVertical: 10,
  },
  childStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  childStatsText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  childPctText: {
    fontSize: 12,
    color: colors.green,
    fontWeight: '700',
  },
  childProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.warm,
    overflow: 'hidden',
  },
  // Fond sombre et feuille inférieure de la modale de modification du budget
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 16,
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forest,
  },
  modalSub: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.warm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnGroup: {
    gap: 10,
    marginTop: 14,
  },
  // Pastille rouge signalant le dépassement d'une enveloppe de catégorie
  catExceededPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catExceededPillText: {
    color: colors.coral,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});

