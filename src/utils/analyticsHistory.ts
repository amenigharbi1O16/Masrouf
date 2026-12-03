/**
 * FICHIER : src/utils/analyticsHistory.ts
 * RÔLE    : Génération et calcul des données historiques réelles sur 6 mois
 *           pour le graphique de comparaison mensuelle "Pill Bar Chart"
 *           adapté aux trois profils : Parent, Enfant et Utilisateur normal.
 *
 * MISSION DU FICHIER :
 *   Agrège depuis la base locale (`DB`) les dépenses, achats, allocations et budgets
 *   sur une fenêtre glissante de 6 mois civils afin de produire des séries prêtes
 *   à être tracées par le composant graphique `PillBarChart`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Fournit la logique métier de consolidation historique sans duplication dans les
 *   écrans d'analyse/tableau de bord : gère les cas spécifiques Parent (évite le
 *   double comptage entre dépenses parentales et allocations versées aux enfants),
 *   Enfant (budget alloué ou solde courant) et Utilisateur standard.
 *
 * IMPACT SUR L'INTERFACE / CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Alimente directement les barres en pilule des 6 derniers mois, les libellés
 *   localisés des mois (FR, AR, EN) sur l'axe horizontal, le taux de consommation (%),
 *   les montants dépensés/restants affichés au toucher d'une barre et la mise en
 *   évidence visuelle du mois en cours (`isCurrent`).
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `@/state/types` : type `DB` représentant le snapshot complet des données locales.
 *   - `./format` : fonctions `monthShort` et `monthShortLocale` pour formater les mois.
 *   - API standard JS : `Date` et `Intl.DateTimeFormat` pour les libellés et bornes.
 */

// Type global de la base de données locale (`expenses`, `purchases`, `allocations`, `budgets`, `familyBudgets`, `users`)
// Aide à lire de façon typée les transactions et budgets qui alimentent les barres affichées sur le graphique
import type { DB } from '@/state/types';
// Utilitaires de formatage court des mois (`monthShort` en anglais, `monthShortLocale` en français/arabe)
// Affiche à l'écran les étiquettes abrégées des mois sous chaque barre du graphique ("Nov", "Janv.", "نوفمبر")
import { monthShort, monthShortLocale } from './format';

/**
 * Structure normalisée d'une barre mensuelle exploitée par le composant `PillBarChart`.
 * Agrège les totaux réels calculés depuis SQLite / le Store pour un mois civil donné.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Chaque objet correspond à une barre verticale (pilule) avec son nom de mois (`shortLabel`),
 *   son infobulle détaillée (`label`, `spent`, `allocated`, `remaining`, `pct`) et son style actif (`isCurrent`).
 */
export interface PillBarChartItem {
  key: string; // ex: "2026-11"
  label: string; // ex: "nov. 2026"
  shortLabel: string; // ex: "Nov" / "Juin"
  start: string; // ex: "2026-11-01"
  end: string; // ex: "2026-11-30"
  spent: number; // Montant total dépensé
  allocated: number; // Montant alloué (budget)
  remaining: number; // Reste disponible
  pct: number; // Taux de consommation (%)
  isCurrent: boolean; // Période active courante
}

/**
 * MISSION DE LA FONCTION : generatePast6Months
 *   Construit la fenêtre chronologique des 6 derniers mois civils (du plus ancien au plus récent)
 *   avec libellés courts localisés (`FR`, `AR`, `EN`) et bornes exactes `[start, end]`.
 *
 * DANS QUOI ELLE AIDE :
 *   Sert de base temporelle commune aux fonctions `getParentTotalMonthlyHistory`,
 *   `getChildMonthlyHistory` et `getUserMonthlyHistory` pour filtrer les enregistrements par mois.
 *
 * IMPACT SUR L'INTERFACE :
 *   Fournit les 6 étiquettes d'abscisses affichées sous les barres du graphique (`shortLabel`)
 *   ainsi que les intitulés longs (`label`, ex. "nov. 2026") affichés dans les détails du mois sélectionné.
 */
export function generatePast6Months(
  endMonthKey: string,
  lang: 'fr' | 'ar' | 'en' = 'fr'
): { key: string; label: string; shortLabel: string; start: string; end: string }[] {
  const list: {
    key: string;
    label: string;
    shortLabel: string;
    start: string;
    end: string;
  }[] = [];

  const [curYear, curMonth] = endMonthKey.split('-').map(Number);

  for (let i = 0; i < 6; i++) {
    const d = new Date(curYear, curMonth - 1 - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const lastDay = new Date(y, m, 0).getDate();
    const start = `${key}-01`;
    const end = `${key}-${String(lastDay).padStart(2, '0')}`;

    const monthIdx = d.getMonth();
    let shortLabel = '';
    if (lang === 'en') {
      shortLabel = monthShort(monthIdx);
    } else if (lang === 'ar') {
      shortLabel = monthShortLocale(monthIdx, 'ar');
    } else {
      const frShort = monthShortLocale(monthIdx, 'fr').replace('.', '');
      shortLabel = frShort.charAt(0).toUpperCase() + frShort.slice(1);
    }

    let label = key;
    try {
      const monthFormatter = new Intl.DateTimeFormat(
        lang === 'ar' ? 'ar-TN' : lang === 'en' ? 'en-US' : 'fr-FR',
        { month: 'short', year: 'numeric' }
      );
      label = monthFormatter.format(d);
    } catch {
      label = key;
    }

    list.push({ key, label, shortLabel, start, end });
  }

  return list.reverse();
}

/**
 * MISSION DE LA FONCTION : getParentTotalMonthlyHistory
 *   Calcule l'historique consolidé des dépenses et budgets du parent sur les 6 derniers mois.
 *   Inclut : Achats de produits + Dépenses directes + Montants alloués / transférés aux enfants
 *   (en évitant tout double comptage si l'allocation est déjà reflétée dans `expenses`).
 *
 * DANS QUOI ELLE AIDE :
 *   Centralise le calcul du suivi budgétaire familial côté Parent pour le tableau de bord
 *   et les écrans statistiques administrateur.
 *
 * IMPACT SUR L'INTERFACE :
 *   Alimente le graphique 6 mois visible par le profil Parent (`spent`, `allocated`, `remaining`, `pct`),
 *   permettant de comparer visuellement la consommation du foyer mois par mois.
 */
export function getParentTotalMonthlyHistory(
  db: DB,
  parentId: string,
  endMonthKey: string,
  lang: 'fr' | 'ar' | 'en' = 'fr'
): PillBarChartItem[] {
  const months = generatePast6Months(endMonthKey, lang);

  return months.map((m) => {
    // 1. Dépenses directes du parent
    const parentExpenses = db.expenses.filter(
      (e) => e.userId === parentId && e.date >= m.start && e.date <= m.end
    );
    const expSum = parentExpenses.reduce((s, e) => s + e.amount, 0);

    // 2. Achats de produits du parent
    const purSum = db.purchases
      .filter((p) => p.userId === parentId && p.date >= m.start && p.date <= m.end)
      .reduce((s, p) => s + p.price, 0);

    // 3. Allocations et transferts aux enfants dans cette période
    const allocs = db.allocations.filter(
      (a) => a.parentId === parentId && a.date >= m.start && a.date <= m.end
    );
    // Évite tout double comptage si l'allocation a déjà généré une dépense parente dans SQLite
    const orphanAllocs = allocs.filter(
      (a) =>
        !parentExpenses.some(
          (e) => Math.abs(e.amount - a.amount) < 0.001 && e.date === a.date
        )
    );
    const orphanAllocSum = orphanAllocs.reduce((s, a) => s + a.amount, 0);

    // Total dépensé unique consolidé du parent
    const spent = expSum + purSum + orphanAllocSum;

    // Budget global du parent / foyer pour le mois
    const b = db.budgets.find(
      (bg) => bg.userId === parentId && bg.start.slice(0, 7) === m.key
    );
    const fb = db.familyBudgets.find(
      (f) => f.parentId === parentId && (f.month === m.key || f.start === m.start)
    );
    const allocated = b?.total || fb?.totalBudget || fb?.total || 0;
    const remaining = Math.max(0, allocated - spent);
    const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

    return {
      key: m.key,
      label: m.label,
      shortLabel: m.shortLabel,
      start: m.start,
      end: m.end,
      spent,
      allocated,
      remaining,
      pct,
      isCurrent: m.key === endMonthKey,
    };
  });
}

/**
 * MISSION DE LA FONCTION : getChildMonthlyHistory
 *   Calcule l'historique personnel de consommation d'un enfant sur 6 mois
 *   à partir de son budget alloué, de ses allocations reçues et de ses achats/dépenses réels.
 *
 * DANS QUOI ELLE AIDE :
 *   Permet au profil Enfant (ou au Parent consultant un enfant) de suivre l'évolution
 *   mensuelle de son argent de poche avec repli sur `allocatedTotal` ou `balance` pour le mois actif.
 *
 * IMPACT SUR L'INTERFACE :
 *   Affiche sur le graphique en barres du tableau de bord Enfant / fiche Enfant les hauteurs
 *   mensuelles dépensées, le reste disponible et le pourcentage consommé.
 */
export function getChildMonthlyHistory(
  db: DB,
  childId: string,
  endMonthKey: string,
  lang: 'fr' | 'ar' | 'en' = 'fr'
): PillBarChartItem[] {
  const months = generatePast6Months(endMonthKey, lang);
  const child = db.users.find((u) => u.id === childId);

  return months.map((m) => {
    // 1. Dépenses directes de l'enfant
    const expSum = db.expenses
      .filter((e) => e.userId === childId && e.date >= m.start && e.date <= m.end)
      .reduce((s, e) => s + e.amount, 0);

    // 2. Achats personnels de l'enfant
    const purSum = db.purchases
      .filter((p) => p.userId === childId && p.date >= m.start && p.date <= m.end)
      .reduce((s, p) => s + p.price, 0);

    const spent = expSum + purSum;

    // 3. Budget alloué pour ce mois
    const b = db.budgets.find(
      (bg) => bg.userId === childId && bg.start.slice(0, 7) === m.key
    );
    const allocs = db.allocations
      .filter((a) => a.childId === childId && a.date >= m.start && a.date <= m.end)
      .reduce((s, a) => s + a.amount, 0);

    let allocated = b?.total || allocs;
    if (allocated === 0 && m.key === endMonthKey && child) {
      allocated = child.allocatedTotal || child.balance || 0;
    }

    const remaining = Math.max(0, allocated - spent);
    const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

    return {
      key: m.key,
      label: m.label,
      shortLabel: m.shortLabel,
      start: m.start,
      end: m.end,
      spent,
      allocated,
      remaining,
      pct,
      isCurrent: m.key === endMonthKey,
    };
  });
}

/**
 * MISSION DE LA FONCTION : getUserMonthlyHistory
 *   Calcule l'historique personnel de consommation sur 6 mois pour un utilisateur individuel
 *   à partir de ses dépenses directes, achats de produits et budgets mensuels personnels.
 *
 * DANS QUOI ELLE AIDE :
 *   Fournit au profil Utilisateur normal (`user`) ses statistiques mensuelles consolidées
 *   sans inclure de logique familiale Parent/Enfant.
 *
 * IMPACT SUR L'INTERFACE :
 *   Alimente le graphique comparatif des 6 derniers mois affiché sur l'écran d'accueil
 *   et l'écran d'analytique de l'utilisateur standard.
 */
export function getUserMonthlyHistory(
  db: DB,
  userId: string,
  endMonthKey: string,
  lang: 'fr' | 'ar' | 'en' = 'fr'
): PillBarChartItem[] {
  const months = generatePast6Months(endMonthKey, lang);

  return months.map((m) => {
    // 1. Dépenses directes
    const expSum = db.expenses
      .filter((e) => e.userId === userId && e.date >= m.start && e.date <= m.end)
      .reduce((s, e) => s + e.amount, 0);

    // 2. Achats de produits
    const purSum = db.purchases
      .filter((p) => p.userId === userId && p.date >= m.start && p.date <= m.end)
      .reduce((s, p) => s + p.price, 0);

    const spent = expSum + purSum;

    // 3. Budget mensuel personnel
    const b = db.budgets.find(
      (bg) => bg.userId === userId && bg.start.slice(0, 7) === m.key
    );
    const allocated = b?.total || 0;
    const remaining = Math.max(0, allocated - spent);
    const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

    return {
      key: m.key,
      label: m.label,
      shortLabel: m.shortLabel,
      start: m.start,
      end: m.end,
      spent,
      allocated,
      remaining,
      pct,
      isCurrent: m.key === endMonthKey,
    };
  });
}
