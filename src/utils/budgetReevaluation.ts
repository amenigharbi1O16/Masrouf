/**
 * FICHIER : src/utils/budgetReevaluation.ts
 * MODULE : Moteur de Réévaluation Automatique des Allocations Budgétaires Mensuelles
 *
 * MISSION DU FICHIER / MISSION DU MODULE :
 * Calcule et réévalue automatiquement les pourcentages d'allocation par défaut pour chaque
 * catégorie au début de chaque mois ou à chaque nouvelle période sélectionnée :
 * 1. Analyse la consommation réelle de chaque catégorie durant le mois précédent pour l'utilisateur spécifique.
 * 2. Intègre TOUTES les catégories de l'utilisateur sans aucune exception (catégories proposées
 *    par défaut, choisies parmi les suggestions ou créées manuellement).
 * 3. Individualisation stricte : chaque profil et utilisateur évolue selon ses propres habitudes.
 * 4. Plafond absolu : la somme de toutes les allocations ne dépasse jamais 100 % du budget mensuel.
 * 5. Conservation immuable de l'historique : les périodes précédentes ne sont jamais altérées.
 * 6. Distinction nette entre pourcentages alloués prévus et pourcentages de consommation réelle.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Assiste le système de création et de reconduction de budget mensuel en proposant une
 *   répartition réaliste basée sur l'historique réel de l'utilisateur et en validant que
 *   les saisies manuelles de pourcentages ne dépassent jamais 100 %.
 *
 * IMPACT SUR L'INTERFACE / CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Pré-remplit les barres, curseurs et champs de pourcentages/montants en DT par catégorie
 *   dans l'écran de planification budgétaire, affiche les comparatifs avec le mois précédent
 *   et déclenche les messages d'erreur si la somme des allocations excède 100 %.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `@/state/types` : type `DB` donnant accès aux utilisateurs, catégories, achats, produits et dépenses.
 *   - `./format` : utilitaires de dates ISO (`getExactMonthBounds`, `prevMonthISO`, `todayISO`).
 */

// Type global de la base locale (`users`, `categories`, `purchases`, `products`, `expenses`, `defaultPercentages`)
// Aide à calculer les dépenses historiques par catégorie pour alimenter la répartition affichée à l'écran
import type { DB } from '@/state/types';
// Utilitaires de dates ISO : `getExactMonthBounds` calcule les bornes exactes [début, fin] du mois utilisé
// pour filtrer les dépenses ; `prevMonthISO` et `todayISO` sont également importés depuis `./format` comme helpers de dates
import { getExactMonthBounds, prevMonthISO, todayISO } from './format';

/**
 * Résultat d'allocation réévaluée pour une catégorie donnée.
 * Sert directement à afficher à l'écran le pourcentage suggéré, le montant alloué en DT
 * et le rappel de la dépense du mois précédent pour cette catégorie.
 */

export interface CategoryAllocationResult {
  categoryId: string;
  categoryName: string;
  kind: 'product' | 'expense';
  allocatedPercent: number; // Pourcentage prévu réévalué (somme <= 100%)
  allocatedAmount: number;  // Montant en DT
  previousMonthSpent: number; // Consommation réelle du mois précédent
  previousMonthPercent: number; // Pourcentage réel du mois précédent
  isCustom?: boolean;
}

/**
 * Résumé complet d'une réévaluation budgétaire pour une période cible.
 * Regroupe les bornes temporelles, le budget total, les totaux alloués et la liste
 * des catégories affichées dans l'interface de révision du budget.
 */
export interface ReevaluationSummary {
  periodStart: string;
  periodEnd: string;
  previousMonthStart: string;
  previousMonthEnd: string;
  totalBudget: number;
  totalAllocatedPercent: number;
  totalAllocatedAmount: number;
  allocations: CategoryAllocationResult[];
}

/**
 * MISSION DE LA FONCTION : getPreviousMonthBounds
 *   Calcule les bornes exactes (`start`, `end`, `monthKey`) du mois civil précédent
 *   à partir d'une date ISO de début (`AAAA-MM-JJ`).
 *
 * DANS QUOI ELLE AIDE :
 *   Détermine la fenêtre de référence exacte (28/29, 30 ou 31 jours) utilisée pour
 *   analyser les dépenses passées avant de proposer les nouveaux pourcentages.
 *
 * IMPACT SUR L'INTERFACE :
 *   Garantit que le comparatif « mois précédent » affiché sur l'écran budgétaire
 *   correspond exactement à un mois civil complet (ex. 1er au 28/29 février).
 */
export function getPreviousMonthBounds(dateIso: string): { start: string; end: string; monthKey: string } {
  const { start } = getExactMonthBounds(dateIso);
  const parts = start.split('-');
  let y = parseInt(parts[0], 10);
  let m = parseInt(parts[1], 10); // 1 to 12

  if (m === 1) {
    y -= 1;
    m = 12;
  } else {
    m -= 1;
  }

  const prevMonthStr = `${y}-${String(m).padStart(2, '0')}`;
  return getExactMonthBounds(`${prevMonthStr}-01`);
}

/**
 * MISSION DE LA FONCTION : computeUserCategorySpending
 *   Calcule la consommation réelle d'un utilisateur ventilée par identifiant de catégorie
 *   sur une période `[start, end]` donnée (en cumulant achats de produits et dépenses directes).
 *
 * DANS QUOI ELLE AIDE :
 *   Fournit les montants réels par catégorie nécessaires au calcul des poids réels
 *   lors de la réévaluation automatique des enveloppes budgétaires.
 *
 * IMPACT SUR L'INTERFACE :
 *   Produit les montants `previousMonthSpent` affichés à côté de chaque catégorie pour
 *   expliquer à l'utilisateur pourquoi un pourcentage d'allocation a été ajusté.
 */
export function computeUserCategorySpending(
  db: DB,
  userId: string,
  start: string,
  end: string
): { spentByCategory: Record<string, number>; totalSpent: number } {
  const spentByCategory: Record<string, number> = {};
  let totalSpent = 0;

  // 1. Achats de produits de l'utilisateur sur la période
  const userPurchases = (db.purchases || []).filter(
    (p) => p.userId === userId && p.date >= start && p.date <= end
  );
  for (const pur of userPurchases) {
    const prod = (db.products || []).find((pr) => pr.id === pur.productId);
    const catId = prod?.categoryId;
    if (catId) {
      spentByCategory[catId] = (spentByCategory[catId] || 0) + pur.price;
      totalSpent += pur.price;
    }
  }

  // 2. Dépenses directes de l'utilisateur sur la période
  const userExpenses = (db.expenses || []).filter(
    (e) => e.userId === userId && e.date >= start && e.date <= end
  );
  for (const exp of userExpenses) {
    const catId = exp.categoryId;
    if (catId) {
      spentByCategory[catId] = (spentByCategory[catId] || 0) + exp.amount;
      totalSpent += exp.amount;
    }
  }

  return { spentByCategory, totalSpent };
}

/**
 * MISSION DE LA FONCTION : computeAutomatedBudgetAllocations
 *   Réévalue automatiquement les allocations budgétaires d'un utilisateur pour une nouvelle période
 *   en combinant toutes ses catégories actives, sa consommation du mois précédent (ou les
 *   pourcentages par défaut s'il n'y a aucune dépense antérieure) et une normalisation à 100 %.
 *
 * DANS QUOI ELLE AIDE :
 *   Évite à l'utilisateur de reconfigurer manuellement chaque enveloppe chaque mois tout en
 *   garantissant que la dernière catégorie absorbe les arrondis pour atteindre 100 % et `totalBudget`.
 *
 * IMPACT SUR L'INTERFACE :
 *   Génère la liste `allocations` affichée dans les écrans de paramétrage budgétaire (pourcentages
 *   pré-remplis, montants en DT calculés au millime près et totaux récapitulatifs).
 *
 * @param db Instantané de la base de données
 * @param userId Identifiant de l'utilisateur ou profil (Parent, Enfant, Normal)
 * @param periodStart Date de début de la nouvelle période (AAAA-MM-JJ)
 * @param periodEnd Date de fin de la nouvelle période (AAAA-MM-JJ)
 * @param totalBudget Montant global du budget mensuel assigné (en DT)
 * @param categoryIds Identifiants des catégories actives suivies par l'utilisateur
 */
export function computeAutomatedBudgetAllocations(
  db: DB,
  userId: string,
  periodStart: string,
  periodEnd: string,
  totalBudget: number,
  categoryIds?: string[]
): ReevaluationSummary {
  const user = db.users.find((u) => u.id === userId);
  const activeCatIds = categoryIds && categoryIds.length > 0
    ? categoryIds
    : (user?.categoryIds || []);

  const { start: prevStart, end: prevEnd } = getPreviousMonthBounds(periodStart);

  // 1. Calcul de la consommation réelle du mois précédent pour cet utilisateur
  const { spentByCategory: prevSpentMap, totalSpent: prevTotalSpent } =
    computeUserCategorySpending(db, userId, prevStart, prevEnd);

  // 2. Récupération de toutes les catégories concernées (sans exclusion)
  const userCategories = db.categories.filter((c) => activeCatIds.includes(c.id) && c.active);

  if (userCategories.length === 0) {
    return {
      periodStart,
      periodEnd,
      previousMonthStart: prevStart,
      previousMonthEnd: prevEnd,
      totalBudget,
      totalAllocatedPercent: 0,
      totalAllocatedAmount: 0,
      allocations: [],
    };
  }

  const rawAllocations: Array<{
    cat: typeof userCategories[0];
    prevSpent: number;
    prevPct: number;
    targetPct: number;
  }> = [];

  // 3. Détermination des pourcentages cibles selon qu'il y a eu des dépenses le mois précédent ou non
  if (prevTotalSpent > 0) {
    // Il y a eu une consommation réelle le mois passé : adaptation automatique
    for (const cat of userCategories) {
      const prevSpent = prevSpentMap[cat.id] || 0;
      const prevPct = Math.round((prevSpent / prevTotalSpent) * 100);

      // Si la catégorie a été consommée le mois dernier, son allocation reflète son poids réel
      // Si elle n'a pas été consommée, on lui conserve une part socle (default percent ou 2%)
      const defaultPct = db.defaultPercentages[cat.id] || 2;
      const targetPct = prevSpent > 0 ? (prevSpent / prevTotalSpent) * 100 : Math.min(defaultPct, 2);

      rawAllocations.push({
        cat,
        prevSpent,
        prevPct,
        targetPct,
      });
    }
  } else {
    // Premier mois ou aucune dépense le mois passé : utilisation des pourcentages par défaut
    for (const cat of userCategories) {
      const defaultPct = db.defaultPercentages[cat.id] || (cat.isCustom ? 5 : 5);
      rawAllocations.push({
        cat,
        prevSpent: 0,
        prevPct: 0,
        targetPct: defaultPct,
      });
    }
  }

  // 4. Normalisation proportionnelle pour garantir que le budget est intégralement réparti à 100%
  const sumRawTarget = rawAllocations.reduce((acc, item) => acc + item.targetPct, 0);
  const normalizedAllocations: CategoryAllocationResult[] = [];

  let accumulatedPercent = 0;
  let accumulatedAmount = 0;

  for (let i = 0; i < rawAllocations.length; i++) {
    const item = rawAllocations[i];
    const isLast = i === rawAllocations.length - 1;

    let finalPct = 0;
    let allocatedAmount = 0;

    if (isLast) {
      // La dernière catégorie absorbe les arrondis pour garantir exactement 100% et totalBudget au millime près
      finalPct = Math.max(0, 100 - accumulatedPercent);
      allocatedAmount = totalBudget > 0
        ? Math.max(0, Math.round((totalBudget - accumulatedAmount) * 1000) / 1000)
        : 0;
    } else {
      const weight = sumRawTarget > 0 ? item.targetPct / sumRawTarget : 1 / rawAllocations.length;
      finalPct = Math.round(weight * 100);
      allocatedAmount = totalBudget > 0
        ? Math.round(totalBudget * weight * 1000) / 1000
        : 0;
      accumulatedPercent += finalPct;
      accumulatedAmount += allocatedAmount;
    }

    normalizedAllocations.push({
      categoryId: item.cat.id,
      categoryName: item.cat.name,
      kind: item.cat.kind,
      allocatedPercent: finalPct,
      allocatedAmount,
      previousMonthSpent: item.prevSpent,
      previousMonthPercent: item.prevPct,
      isCustom: item.cat.isCustom,
    });
  }

  const totalAllocatedPercent = normalizedAllocations.reduce((acc, a) => acc + a.allocatedPercent, 0);
  const totalAllocatedAmount = normalizedAllocations.reduce((acc, a) => acc + a.allocatedAmount, 0);

  return {
    periodStart,
    periodEnd,
    previousMonthStart: prevStart,
    previousMonthEnd: prevEnd,
    totalBudget,
    totalAllocatedPercent,
    totalAllocatedAmount: Math.round(totalAllocatedAmount * 1000) / 1000,
    allocations: normalizedAllocations,
  };
}

/**
 * MISSION DE LA FONCTION : validateAllocationsCap
 *   Contrôle l'invariant mathématique bloquant toute répartition dont la somme dépasse 100 %,
 *   garantissant que les enveloppes catégories restent cohérentes avec le budget total alloué.
 *
 * DANS QUOI ELLE AIDE :
 *   Valide avant enregistrement les pourcentages modifiés manuellement par l'utilisateur.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
 *   Retourne `valid`, le total arrondi (`totalPercent`) et l'excédent éventuel (`excess`) en %
 *   pour afficher un indicateur de total ou une alerte bloquante dans le formulaire d'allocation.
 */
export function validateAllocationsCap(
  percentages: Record<string, number>
): { valid: boolean; totalPercent: number; excess: number } {
  const total = Object.values(percentages).reduce((sum, p) => sum + (Number(p) || 0), 0);
  const rounded = Math.round(total * 10) / 10;
  return {
    valid: rounded <= 100,
    totalPercent: rounded,
    excess: Math.max(0, rounded - 100),
  };
}
