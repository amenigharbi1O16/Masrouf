// ============================================================
// FICHIER : src/state/selectors.ts
// MISSION DU FICHIER :
//   Fournir l'ensemble des sélecteurs purs et des calculateurs financiers/analytiques
//   dérivés de l'état global `DB`, sans jamais muter les données en mémoire.
//
// DANS QUOI IL AIDE :
//   - Centralise les calculs monétaires en millimes entiers (x1000) pour éviter toute
//     erreur d'arrondi flottant sur les Dinars Tunisiens (DT).
//   - Unifie les achats produits et les dépenses directes en un flux chronologique `Txn[]`.
//   - Calcule l'évolution des prix unitaires par produit et la gamification (points/séries).
//
// IMPACT SUR L'INTERFACE :
//   - Accueil (`(tabs)/index`) : solde restant, pourcentage consommé, statut couleur
//     ('healthy' vert, 'warning' ambre, 'exceeded' rouge) et liste des transactions récentes.
//   - Calendrier / Budgets (`/budget-mois`, `/allocation-budget`) : enveloppes par catégorie,
//     montant déjà alloué et détection de chevauchement de périodes.
//   - Analyses (`(tabs)/analyses`, `/comparer-prix`, `/produit/[id]`) : graphique annuel sur
//     12 mois, variation de prix unitaire (hausse/baisse/stable) et comparatif de période.
//   - Récompenses (`/points`) : score total, série consécutive (`streak`), badge et historique.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `@/utils/format` : manipulation de dates ISO et calcul du prix unitaire (`unitPrice`).
//   - `./types` : contrats TypeScript des entités du store (`DB`, `Budget`, `Purchase`, etc.).
//
// RÔLE    : Fonctions pures de sélection, de calcul et de projection
//           dérivées à partir de l'état global Masrouf (DB).
//
// CONCEPTS CLÉS :
//   1. Sélecteurs purs sans effet de bord :
//      Toutes les fonctions prennent l'objet `DB` en premier argument
//      et renvoient des données calculées sans jamais modifier l'état.
//
//   2. Calculs budgétaires :
//      - `summarize` : calcule le montant total dépensé, le restant, le dépassement
//        et le statut ('healthy', 'warning', 'exceeded') pour un budget donné.
//      - `spentByCategory` : ventile les achats et dépenses d'une période par catégorie.
//
//   3. Suivi des prix et de l'inflation personnelle :
//      - `unitPrice` / `priceChange` : compare le prix unitaire d'un achat avec l'achat
//        précédent du même produit pour déterminer si le prix monte, baisse ou stagne.
//
//   4. Moteur de gamification et récompenses :
//      - `pointsFor` : calcule les points accumulés, les séries consécutives (streaks),
//        les paliers de badges ('Beginner', 'Saver', 'Expert') et l'historique des périodes.
// ============================================================

// Utilitaires de dates et calcul de prix unitaire : `addDays` et `daysBetween` calculent la période comparative
// dans `previousWindow`, `parseISO` extrait mois/année dans `monthlySpend`, `todayISO` fournit la date du jour
// par défaut dans `currentBudget`/`userTxns`/`pointsFor`, et `unitPrice` calcule le prix à l'unité dans `unitOf`.
import { addDays, daysBetween, parseISO, todayISO, unitPrice } from '@/utils/format';
// Types métier du store : garantissent la cohérence stricte des entrées/sorties de chaque sélecteur pur
// utilisé par les écrans de tableau de bord, calendrier, analyses, produits et points.
import type { Budget, DB, Expense, Product, Purchase, User } from './types';

/**
 * Vérifie si une date ISO (`YYYY-MM-DD`) est comprise dans un intervalle fermé `[start, end]`.
 * Sert à filtrer les achats et dépenses rattachés à la période budgétaire affichée à l'écran.
 */
export const inRange = (date: string, start: string, end: string) => date >= start && date <= end;

/**
 * Retourne la liste chronologique (triée par date de début croissante) des budgets d'un utilisateur.
 * Alimente le sélecteur de périodes dans le Calendrier et l'historique de gamification.
 * @param db Instantané de la base de données.
 * @param userId Identifiant de l'utilisateur.
 */
export function userBudgets(db: DB, userId: string): Budget[] {
  return db.budgets.filter((b) => b.userId === userId).sort((a, b) => (a.start < b.start ? -1 : 1));
}

/**
 * Recherche et retourne le budget en cours couvrant la date du jour (ou une date donnée).
 * Renvoie `null` si aucune période active n'est définie (affiche alors l'invitation à créer un budget).
 * @param db Instantané de la base.
 * @param userId Identifiant de l'utilisateur.
 * @param today Date du jour au format ISO.
 */
export function currentBudget(db: DB, userId: string, today = todayISO()): Budget | null {
  return userBudgets(db, userId).find((b) => inRange(today, b.start, b.end)) ?? null;
}

/**
 * Retrouve un produit par son identifiant unique.
 * Utilisé pour afficher le nom, la marque, la photo et la catégorie d'un achat à l'écran.
 */
export function productOf(db: DB, id?: string): Product | undefined {
  return db.products.find((p) => p.id === id);
}

/**
 * MISSION DE LA FONCTION : categoryName
 *   Retourne le nom d'une catégorie par son identifiant, avec protection contre les valeurs nulles ou indéfinies.
 * RÔLE DANS L'APPLICATION :
 *   Fournit le libellé de catégorie affiché sur les cartes de dépenses et les lignes de résumé.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Le nom de la catégorie (ex: 'Transport', 'Alimentation') ou 'Unknown' si non trouvée.
 */
export const categoryName = (db: DB, id?: string) =>
  db?.categories?.find((c) => c && c.id === id)?.name ?? 'Unknown';

/**
 * Retourne l'identifiant de la catégorie rattachée au produit acheté.
 * Permet d'imputer un ticket d'achat sur l'enveloppe budgétaire correspondante à l'écran.
 */
export function purchaseCategory(db: DB, p: Purchase): string {
  return productOf(db, p.productId)?.categoryId ?? '';
}

/**
 * Interface unifiée d'une transaction financière (achat au détail ou dépense directe).
 * Permet d'alimenter les listes d'activités récentes, les filtres et les graphiques.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Chaque élément `Txn` correspond à une ligne de transaction (icône de catégorie,
 * `title`, sous-titre `detail`, `date` et `amount` formaté en DT).
 */
export interface Txn {
  /** Nature de l'opération ('purchase' pour un achat de produit, 'expense' pour une dépense directe) */
  kind: 'purchase' | 'expense';
  /** Identifiant unique de la transaction (pour la navigation vers l'écran de modification) */
  id: string;
  /** Date de l'opération au format ISO (`YYYY-MM-DD`) */
  date: string;
  /** Montant payé en Dinars Tunisiens */
  amount: number;
  /** Identifiant de la catégorie associée (détermine icône, couleur et enveloppe) */
  categoryId: string;
  /** Titre principal affiché sur la ligne (nom produit + quantité/unité ou nom de catégorie) */
  title: string;
  /** Détail secondaire affiché sous le titre (nom du magasin ou note saisie) */
  detail: string;
}

/**
 * MISSION DE LA FONCTION : userTxns
 *   Construit, normalise et trie chronologiquement (de la plus récente à la plus ancienne)
 *   toutes les transactions (achats d'articles et dépenses directes) d'un utilisateur donné.
 * RÔLE DANS L'APPLICATION :
 *   Fournit la liste unifiée et sécurisée des opérations pour le tableau de bord d'accueil.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Alimente la liste des "Transactions récentes" avec le titre, le magasin/détail, la date et le montant.
 *
 * @param db Instantané de la base.
 * @param userId Identifiant de l'utilisateur.
 */
export function userTxns(db: DB, userId: string): Txn[] {
  // Garde de sécurité : retourne une liste vide si la base ou l'identifiant utilisateur est absent
  if (!db || !userId) return [];
  // Tableau de sortie accueillant toutes les transactions
  const out: Txn[] = [];
  // Récupération sécurisée du tableau des achats (protection contre undefined)
  const purchases = Array.isArray(db.purchases) ? db.purchases : [];
  // Parcours sécurisé de chaque achat enregistré
  for (const p of purchases) {
    // Ignore les éléments invalides ou appartenant à un autre utilisateur
    if (!p || p.userId !== userId) continue;
    // Résolution sécurisée du produit associé
    const prod = productOf(db, p.productId);
    // Insertion de la transaction d'achat avec identifiant préfixé et valeurs par défaut
    out.push({
      kind: 'purchase',
      id: String(p.id ?? ''),
      date: p.date || todayISO(),
      amount: Number(p.price) || 0,
      categoryId: prod?.categoryId ?? '',
      title: `${prod?.name ?? 'Product'} · ${p.quantity ?? 1} ${p.unit ?? 'pc'}`,
      detail: p.store || '',
    });
  }
  // Récupération sécurisée du tableau des dépenses directes (protection contre undefined)
  const expenses = Array.isArray(db.expenses) ? db.expenses : [];
  // Parcours sécurisé de chaque dépense enregistrée
  for (const e of expenses) {
    // Ignore les éléments invalides ou appartenant à un autre utilisateur
    if (!e || e.userId !== userId) continue;
    // Insertion de la transaction de dépense avec identifiant préfixé et valeurs par défaut
    out.push({
      kind: 'expense',
      id: String(e.id ?? ''),
      date: e.date || todayISO(),
      amount: Number(e.amount) || 0,
      categoryId: String(e.categoryId ?? ''),
      title: categoryName(db, e.categoryId),
      detail: e.note || '',
    });
  }
  // Tri chronologique décroissant (plus récente en premier) avec bris d'égalité déterministe
  return out.sort((a, b) => {
    // Date de l'opération A
    const da = a.date || '';
    // Date de l'opération B
    const dbDate = b.date || '';
    // Si les dates sont identiques, tri sur l'identifiant
    if (da === dbDate) {
      return a.id < b.id ? 1 : -1;
    }
    // Sinon tri sur la date la plus récente
    return da < dbDate ? 1 : -1;
  });
}

/**
 * Calcule la somme dépensée par catégorie entre deux dates données.
 * Le paramètre optionnel `excludeId` permet d'ignorer la transaction en cours de modification.
 * Utilise des calculs en millimes entiers pour garantir une exactitude mathématique absolue sans dérive décimale.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente les barres de progression par enveloppe sur l'accueil, le calendrier et les graphiques d'analyses.
 *
 * @param db Instantané de la base.
 * @param userId Identifiant de l'utilisateur.
 * @param start Date de début ISO.
 * @param end Date de fin ISO.
 * @param excludeId Identifiant d'une transaction à exclure des totaux.
 */
export function spentByCategory(db: DB, userId: string, start: string, end: string, excludeId?: string): Record<string, number> {
  // Dictionnaire de résultat cumulant les dépenses par identifiant de catégorie
  const out: Record<string, number> = {};
  // Parcours chronologique de toutes les transactions réelles de l'utilisateur
  for (const t of userTxns(db, userId)) {
    // Exclusion sécurisée de la transaction spécifiée et vérification stricte de l'intervalle de dates
    if (!t || t.id === excludeId || !t.date || !inRange(t.date, start, end)) continue;
    // Si la catégorie n'est pas renseignée, ignorer l'opération
    if (!t.categoryId) continue;
    // Conversion en millimes entiers (x1000) pour une addition monétaire rigoureusement exacte
    const currentMillimes = Math.round((out[t.categoryId] ?? 0) * 1000);
    const txnMillimes = Math.round(Number(t.amount || 0) * 1000);
    // Enregistrement du montant cumulé reconverti en Dinars Tunisiens
    out[t.categoryId] = (currentMillimes + txnMillimes) / 1000;
  }
  return out;
}

/**
 * Calcule le total général de dépenses à partir d'un dictionnaire de répartition par catégorie.
 * Somme exécutée en millimes entiers pour éviter toute dérive d'arrondi décimal.
 * Utilisé pour afficher le montant total consommé sur les cartes de synthèse budgétaire.
 */
export const totalSpent = (byCat: Record<string, number>) =>
  Math.round(Object.values(byCat).reduce((a, b) => a + (Number(b) || 0) * 1000, 0)) / 1000;

/**
 * Statut visuel de santé budgétaire :
 * - `'healthy'` : vert (< 80 % du plafond)
 * - `'warning'` : ambre/jaune (entre 80 % et 100 %)
 * - `'exceeded'` : rouge (dépassement > 100 %)
 */
export type BudgetStatus = 'healthy' | 'warning' | 'exceeded';

/**
 * Synthèse complète de la consommation d'un budget.
 * Alimente la carte principale de l'accueil, les jauges du calendrier et l'écran Analyses.
 */
export interface BudgetSummary {
  /** Montant total déjà dépensé sur la période en DT */
  spent: number;
  /** Plafond budgétaire total défini pour la période en DT */
  total: number;
  /** Montant restant disponible avant d'atteindre le plafond (0 si dépassé) */
  left: number;
  /** Montant du dépassement au-delà du plafond (0 si respecté) */
  over: number;
  /** Pourcentage réel consommé (`(spent / total) * 100`) */
  pct: number;
  /** Statut couleur affiché par la jauge et les bannières d'alerte */
  status: BudgetStatus;
  /** Ventilation exacte des dépenses par identifiant de catégorie */
  byCat: Record<string, number>;
}

/**
 * Synthétise l'état d'un budget de période :
 * - Dépenses totales réelles
 * - Pourcentage de consommation
 * - Reste à dépenser ou dépassement
 * - Statut visuel : 'healthy' (<80%), 'warning' (80%-100%), 'exceeded' (>100%)
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Pilote directement les chiffres clés (Dépensé / Reste / Dépassement) et la couleur
 * de la barre de progression sur l'accueil, le calendrier et les analyses familiales.
 */
export function summarize(db: DB, userId: string, b: Budget): BudgetSummary {
  // Calcul de la ventilation précise par catégorie
  const byCat = spentByCategory(db, userId, b.start, b.end);
  // Somme totale consommée
  const spent = totalSpent(byCat);
  // Montant global alloué au budget
  const total = Number(b.total) || 0;
  // Pourcentage réel consommé : rapport strict de la consommation par rapport au budget total
  const pct = total > 0 ? (spent / total) * 100 : 0;
  // Détermination de l'état : rouge si dépassé, jaune si >= 80%, vert sinon
  const status: BudgetStatus = spent > total ? 'exceeded' : pct >= 80 ? 'warning' : 'healthy';
  return {
    spent,
    total,
    // Montant restant disponible, calculé en millimes entiers
    left: Math.max(0, Math.round((total - spent) * 1000) / 1000),
    // Montant du dépassement, calculé en millimes entiers
    over: Math.max(0, Math.round((spent - total) * 1000) / 1000),
    pct,
    status,
    byCat,
  };
}

/**
 * MISSION DE LA FONCTION : categoryConsumptionStats
 *   Calcule la consommation exacte et le pourcentage d'une catégorie par rapport à son budget alloué.
 *   Assure une correspondance parfaite entre la consommation réelle et l'enveloppe allouée.
 * @param spent Montant consommé en DT
 * @param allocated Montant du budget alloué à cette catégorie en DT
 */
export function categoryConsumptionStats(spent: number, allocated: number): {
  spent: number;
  allocated: number;
  pct: number;
  left: number;
  over: number;
  isExceeded: boolean;
  status: BudgetStatus;
} {
  // Consommation normalisée en millimes
  const s = Math.round((Number(spent) || 0) * 1000) / 1000;
  // Enveloppe allouée normalisée en millimes
  const a = Math.round((Number(allocated) || 0) * 1000) / 1000;
  // Pourcentage de consommation : rapport mathématique direct entre la consommation et l'enveloppe
  const pct = a > 0 ? (s / a) * 100 : 0;
  // Détection d'un dépassement de l'enveloppe
  const isExceeded = s > a && a > 0;
  // Statut visuel cohérent : 'exceeded' si >100%, 'warning' si >=80%, 'healthy' sinon
  const status: BudgetStatus = isExceeded ? 'exceeded' : pct >= 80 ? 'warning' : 'healthy';
  return {
    spent: s,
    allocated: a,
    pct,
    left: Math.max(0, Math.round((a - s) * 1000) / 1000),
    over: Math.max(0, Math.round((s - a) * 1000) / 1000),
    isExceeded,
    status,
  };
}

/**
 * Calcule la somme de toutes les enveloppes allouées aux catégories dans un budget.
 * Sert à afficher sur l'écran de répartition (`/allocation-budget`) le montant déjà distribué vs le reste à allouer.
 */
export const allocated = (b: { allocations: Record<string, number> }) => Object.values(b.allocations).reduce((a, c) => a + c, 0);

// ------------------------------------------------------------
// SUIVI DES PRODUITS ET ÉVOLUTION DES PRIX UNITAIRES
// ------------------------------------------------------------

/**
 * MISSION DE LA FONCTION : productPurchases
 *   Retourne la liste ordonnée et consolidée de tous les achats enregistrés pour un produit donné.
 * RÔLE DANS L'APPLICATION :
 *   Rassemble tous les tickets de caisse rattachés au produit ou à toute entrée partageant
 *   le même nom de produit (insensible à la casse et aux espaces).
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Alimente la courbe d'évolution du prix, le calcul de la variation (différence en DT et %),
 *   l'historique complet des achats et les totaux cumulés sur la fiche de détails et l'historique.
 */
export function productPurchases(db: DB, productId: string): Purchase[] {
  // Recherche du produit correspondant à l'identifiant demandé
  const prod = db.products.find((p) => p.id === productId);
  // Si le produit n'est pas trouvé dans la base
  if (!prod) {
    // Filtrage simple de secours sur l'identifiant exact
    return db.purchases
      .filter((p) => p.productId === productId)
      .sort((a, b) => (a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? -1 : 1));
  }

  // Normalisation du nom de l'article pour comparaison insensible à la casse
  const normName = String(prod?.name || '').trim().toLowerCase();
  // Recherche de tous les identifiants de produits partageant le même nom normalisé pour cet utilisateur
  const matchingProductIds = new Set(
    db.products
      .filter((p) => (p.userId === prod.userId || !p.userId) && String(p?.name || '').trim().toLowerCase() === normName)
      .map((p) => p.id)
  );
  // Ajout garanti de l'identifiant passé en paramètre
  matchingProductIds.add(productId);

  // Extraction et tri chronologique de tous les achats correspondant à ce produit consolidé
  return db.purchases
    .filter((p) => matchingProductIds.has(p.productId))
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? -1 : 1));
}

/**
 * Calcule le prix unitaire d'un achat (prix total / quantité).
 * Affiché sur les cartes produits, l'historique d'achats et le comparateur de prix.
 */
export const unitOf = (p: Purchase) => unitPrice(p.price, p.quantity);

/**
 * Évolution du prix : différence en dinars, pourcentage relatif et direction visuelle.
 * Pilote l'icône de tendance (`PriceIndicator`) sur les fiches produits et écrans de comparaison.
 */
export interface PriceChange {
  /** Écart monétaire en DT entre l'achat actuel et l'achat précédent */
  diff: number;
  /** Pourcentage de variation relative par rapport au prix précédent */
  pct: number;
  /** Direction visuelle affichée : 'down' (baisse verte), 'up' (hausse rouge), 'same' (neutre) */
  direction: 'down' | 'up' | 'same';
}

/**
 * Calcule l'écart et la direction d'évolution entre deux prix consécutifs.
 * Considère un écart inférieur à 0,5 millime (`0.0005`) comme inchangé (`'same'`).
 * @param previous Prix antérieur.
 * @param next Prix actuel.
 */
export function priceChange(previous: number, next: number): PriceChange {
  const diff = next - previous;
  const pct = previous > 0 ? (diff / previous) * 100 : 0;
  return {
    diff,
    pct,
    direction: Math.abs(diff) < 0.0005 ? 'same' : diff < 0 ? 'down' : 'up',
  };
}

/**
 * Retrouve l'achat antérieur le plus récent du même produit avec la même unité de mesure.
 * Sert à afficher la comparaison "par rapport au dernier achat" lors de l'ajout ou consultation d'un article.
 * @param db Instantané de la base.
 * @param productId Identifiant du produit.
 * @param date Date de référence.
 * @param unit Unité de mesure (ex: 'kg', 'L', 'pc').
 * @param excludeId Identifiant d'achat à ignorer (ex: achat en cours d'édition).
 */
export function previousPurchase(db: DB, productId: string, date: string, unit: string, excludeId?: string): Purchase | null {
  const list = productPurchases(db, productId).filter((p) => p.id !== excludeId && p.unit === unit && p.date <= date);
  return list.length ? list[list.length - 1] : null;
}

// ------------------------------------------------------------
// ANALYSES ET VUES CALENDAIRES
// ------------------------------------------------------------

/**
 * Calcule la distribution des dépenses de l'utilisateur sur les 12 mois d'une année civile.
 * Retourne un tableau de 12 nombres représentant les dépenses mensuelles en DT,
 * utilisé directement pour tracer le graphique annuel (Janv..Déc) dans l'onglet Analyses.
 */
export function monthlySpend(db: DB, userId: string, year: number): number[] {
  const out = Array(12).fill(0) as number[];
  for (const t of userTxns(db, userId)) {
    const d = parseISO(t.date);
    if (d.getUTCFullYear() === year) out[d.getUTCMonth()] += t.amount;
  }
  return out;
}

/**
 * Trouve tous les budgets d'un utilisateur dont la période chevauche un intervalle donné.
 * Permet d'avertir l'utilisateur sur l'écran de configuration si deux périodes budgétaires se recouvrent.
 */
export function budgetsOverlapping(db: DB, userId: string, start: string, end: string): Budget[] {
  return userBudgets(db, userId).filter((b) => b.start <= end && b.end >= start);
}

/**
 * Calcule la fenêtre temporelle précédente de même durée qu'un budget donné
 * pour permettre la comparaison de consommation d'une période à l'autre dans l'écran Analyses.
 */
export function previousWindow(b: Budget): { start: string; end: string } {
  const len = daysBetween(b.start, b.end);
  return { start: addDays(b.start, -len), end: addDays(b.start, -1) };
}

// ------------------------------------------------------------
// MOTEUR DE GAMIFICATION : POINTS, SÉRIES ET BADGES
// ------------------------------------------------------------

/**
 * Résultat d'une période clôturée affiché dans l'historique des récompenses (`/points`).
 */
export interface PeriodResult {
  /** Budget de la période clôturée */
  budget: Budget;
  /** Vrai si le total dépensé est resté inférieur ou égal au plafond du budget */
  success: boolean;
  /** Points de base gagnés sur cette période (+periodReward si réussie, sinon 0) */
  points: number;
  /** Points bonus de série gagnés sur cette période (+streakBonus tous les N succès consécutifs) */
  bonus: number;
}

/**
 * Calcule le bilan de gamification d'un utilisateur :
 * - Points cumulés sur chaque période respectée
 * - Série consécutive en cours (`streak`)
 * - Meilleure série historique (`best`)
 * - Niveau actuel ('Beginner', 'Saver', 'Expert')
 * - Prochain objectif et points requis
 * - Détail de chaque période passée
 *
 * Règles appliquées :
 * - Période réussie (dépenses <= budget alloué) : +periodReward points, streak + 1.
 * - Tous les N succès consécutifs (streakLength) : +streakBonus points de fidélité.
 * - Période échouée (dépenses > budget alloué) : 0 point, streak réinitialisée à 0.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente intégralement l'écran Récompenses (`/points`) ainsi que le badge de niveau
 * et le compteur de série affichés sur le tableau de bord d'accueil.
 */
export function pointsFor(db: DB, user: User, today = todayISO()) {
  const r = db.pointsRules;
  const rawEnded = userBudgets(db, user.id).filter((b) => b.end < today);

  // Règle d'intégrité anti-doublon : chaque période temporelle unique (start-end) ne peut être récompensée qu'une seule fois
  const seen = new Set<string>();
  const ended: Budget[] = [];
  for (const b of rawEnded) {
    const key = `${b.start}_${b.end}`;
    if (!seen.has(key)) {
      seen.add(key);
      ended.push(b);
    }
  }

  let total = 0, streak = 0, best = 0;
  const periods: PeriodResult[] = [];

  for (const b of ended) {
    const s = summarize(db, user.id, b);
    const success = s.spent <= b.total;
    let pts = 0, bonus = 0;
    if (success) {
      pts = r.periodReward;
      streak += 1;
      best = Math.max(best, streak);
      if (r.streakLength > 0 && streak % r.streakLength === 0) {
        bonus = r.streakBonus;
      }
    } else {
      streak = 0;
    }
    total += pts + bonus;
    periods.push({ budget: b, success, points: pts, bonus });
  }

  const level = total >= r.expertAt ? 'Expert' : total >= r.saverAt ? 'Saver' : 'Beginner';
  const next = level === 'Beginner' ? { name: 'Saver', at: r.saverAt } : level === 'Saver' ? { name: 'Expert', at: r.expertAt } : null;

  return { total, streak, best, level, next, periods };
}

// Réexportation pratique du type Expense pour les écrans et composants consommant ce module de sélecteurs
export type { Expense };
