/**
 * FICHIER : src/utils/categoryMatching.ts
 * RÔLE    : Utilitaires centralisés pour la normalisation, la déduplication et
 *           l'identification canonique des catégories, en particulier la catégorie
 *           canonique "Enfant".
 *
 * MISSION DU FICHIER :
 *   Fournir des fonctions fiables de comparaison, normalisation et déduplication des
 *   catégories indépendamment de la casse, des accents, de la langue ou du pluriel.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Empêche la création ou l'affichage de doublons lors de la migration SQLite, de la
 *   création de catégories personnalisées, du routage des traductions et de l'agrégation
 *   des dépenses dans les budgets mensuels.
 *
 * IMPACT SUR L'INTERFACE / CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Garantit que l'utilisateur ne voit jamais deux cartes ou deux lignes de budget
 *   séparées pour « Enfant » / « Enfants » / « Children », et maintient des listes
 *   propres dans les sélecteurs, tableaux de bord et graphiques.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `@/state/types` : type `Category` décrivant une catégorie stockée dans le store/SQLite.
 *   - API standard JS : normalisation Unicode (`normalize('NFD')`), `Set` et `Map`.
 *
 * RÈGLES MÉTIER :
 * 1. Le nom officiel de la catégorie pour les enfants est strictement "Enfant".
 * 2. La détection et le rapprochement sont insensibles à la casse, aux accents,
 *    aux espaces superflus et au singulier/pluriel (ex: "Enfant", "enfants", "ENFANT",
 *    "Children", "children", "أطفال" sont traités comme la même catégorie).
 * 3. Interdiction absolue de créer des catégories en double ou des budgets séparés
 *    à cause de différences de casse ou du 's' final.
 */

// Type métier `Category` issu du store global (`id`, `name`, `kind`, `active`, etc.)
// Aide à comparer et dédupliquer de manière typée les catégories affichées dans les listes et budgets
import type { Category } from '@/state/types';

/** Identifiant technique canonique réservé à la catégorie Enfant dans SQLite et le store */
export const CANONICAL_ENFANT_ID = 'children';
/** Libellé français canonique unique affiché/stocké pour la catégorie Enfant */
export const CANONICAL_ENFANT_NAME = 'Enfant';

/**
 * MISSION DE LA FONCTION : normalizeCategoryKey
 *   Normalise un nom ou une chaîne de catégorie pour comparaison stricte.
 *   Supprime les accents, met en minuscules, compresse les espaces, et
 *   harmonise le singulier/pluriel sur les noms courants en retirant le 's' final.
 *
 * DANS QUOI ELLE AIDE :
 *   Permet de détecter qu'une catégorie saisie par l'utilisateur (ex. "Factures" ou "épiceries")
 *   correspond en réalité à une catégorie existante ("Facture", "épicerie").
 *
 * IMPACT SUR L'INTERFACE :
 *   Évite les doublons visuels dans les grilles de catégories et déclenche l'alerte de doublon
 *   lorsqu'un utilisateur tente de créer une catégorie déjà existante sous une orthographe proche.
 */
export function normalizeCategoryKey(name?: unknown): string {
  if (typeof name !== 'string') {
    if (!name) return '';
    if (typeof name === 'number') {
      name = String(name);
    } else if (typeof name === 'object' && name !== null) {
      const obj = name as any;
      name = typeof obj.name === 'string'
        ? obj.name
        : typeof obj.name_key === 'string'
        ? obj.name_key
        : typeof obj.nom === 'string'
        ? obj.nom
        : '';
    } else {
      return '';
    }
  }
  const str = name as string;
  let s = str
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Supprime les accents (ex: é -> e)
    .replace(/[_\-]+/g, ' ') // Remplace les tirets/underscores par des espaces
    .replace(/\s+/g, ' '); // Compresse les espaces multiples

  // Harmonisation singulier/pluriel : si le mot finit par 's' et fait au moins 4 lettres
  // (ex: "enfants" -> "enfant", "courses" -> "course", "factures" -> "facture")
  // Exception : "frais" ou "pass" où le 's' est radical
  const invariantWords = ['frais', 'pass', 'plus'];
  const words = s.split(' ').map((w) => {
    if (w.length > 3 && w.endsWith('s') && !invariantWords.includes(w)) {
      return w.slice(0, -1);
    }
    return w;
  });
  s = words.join(' ');

  return s;
}

/**
 * Ensemble des variantes linguistiques connues (FR, EN, AR) désignant la catégorie Enfant.
 * Aide `isChildrenCategory` à unifier toutes ces variantes sous la catégorie canonique.
 */
const CHILDREN_VARIANTS = new Set([
  'children',
  'child',
  'enfant',
  'enfants',
  'kid',
  'kids',
  'bebe',
  'bebes',
  'baby',
  'babies',
  'أطفال',
  'اطفال',
  'طفل',
  'الاطفال',
  'الأطفال',
]);

/**
 * MISSION DE LA FONCTION : isChildrenCategory
 *   Vérifie de manière robuste si un identifiant, nom ou objet Category correspond
 *   à la catégorie réservée aux enfants / famille.
 *
 * DANS QUOI ELLE AIDE :
 *   Sert aussi bien au moteur de traduction (`i18n.ts`) qu'à la déduplication et aux
 *   règles d'allocation familiale pour reconnaître la catégorie Enfant quelle que soit sa forme.
 *
 * IMPACT SUR L'INTERFACE :
 *   Permet d'afficher le libellé traduit unifié (« Enfant », « Children », « أطفال »)
 *   et d'éviter les catégories orphelines ou dupliquées dans l'interface Parent/Enfant.
 */
export function isChildrenCategory(
  catOrIdOrName?: unknown
): boolean {
  if (!catOrIdOrName) return false;

  let id = '';
  let name = '';

  if (typeof catOrIdOrName === 'string') {
    id = catOrIdOrName;
    name = catOrIdOrName;
  } else if (typeof catOrIdOrName === 'number') {
    id = String(catOrIdOrName);
    name = String(catOrIdOrName);
  } else if (typeof catOrIdOrName === 'object' && catOrIdOrName !== null) {
    const obj = catOrIdOrName as any;
    id = String(obj.id ?? '');
    name = String(obj.name ?? obj.name_key ?? obj.nom ?? obj.id ?? '');
  } else {
    return false;
  }

  // Vérification de l'identifiant technique canonique
  const idLower = String(id || '').trim().toLowerCase();
  if (
    idLower === CANONICAL_ENFANT_ID ||
    idLower === 'enfant' ||
    idLower === 'enfants' ||
    idLower === 'child' ||
    idLower === 'children'
  ) {
    return true;
  }

  // Vérification du nom normalisé
  const normName = normalizeCategoryKey(name);
  if (normName === 'enfant' || CHILDREN_VARIANTS.has(normName)) {
    return true;
  }

  // Vérification des sous-chaînes ou variantes bilingues
  const rawLower = String(name || '').trim().toLowerCase();
  if (
    rawLower === 'enfant' ||
    rawLower === 'enfants' ||
    rawLower === 'children' ||
    rawLower === 'child' ||
    rawLower === 'أطفال' ||
    rawLower === 'اطفال' ||
    rawLower === 'طفل'
  ) {
    return true;
  }

  return false;
}

/**
 * MISSION DE LA FONCTION : findEnfantCategory
 *   Recherche la catégorie "Enfant" dans une liste de catégories existantes.
 *
 * DANS QUOI ELLE AIDE :
 *   Permet aux écrans familiaux et au store de retrouver rapidement l'objet `Category`
 *   correspondant aux dépenses liées aux enfants sans dépendre d'un libellé figé.
 *
 * IMPACT SUR L'INTERFACE :
 *   Assure le pré-sélectionnement ou le rattachement automatique des allocations et dépenses
 *   enfants à la bonne carte de catégorie dans l'interface.
 */
export function findEnfantCategory(
  categories: Category[] = []
): Category | undefined {
  if (!Array.isArray(categories)) return undefined;
  return categories.find((c) => isChildrenCategory(c));
}

/**
 * MISSION DE LA FONCTION : areCategoriesEqual
 *   Vérifie l'égalité de deux catégories de manière intelligente :
 *   - Retourne vrai si les deux représentent la catégorie enfant.
 *   - Retourne vrai si leurs identifiants sont identiques.
 *   - Retourne vrai si leurs noms normalisés sont identiques (insensible casse, accents, singulier/pluriel).
 *
 * DANS QUOI ELLE AIDE :
 *   Utilisé lors de la création/édition de catégories ou du regroupement d'opérations
 *   pour déterminer si deux références pointent vers la même catégorie logique.
 *
 * IMPACT SUR L'INTERFACE :
 *   Garantit une correspondance fiable des filtres actifs et empêche l'affichage de
 *   catégories doublons dans les sélecteurs et bilans.
 */
export function areCategoriesEqual(
  a?: Category | string | null | any,
  b?: Category | string | null | any
): boolean {
  if (!a || !b) return false;

  // Deux représentations de la catégorie Enfant sont toujours égales
  if (isChildrenCategory(a) && isChildrenCategory(b)) {
    return true;
  }

  const idA = typeof a === 'string' ? a : String(a?.id ?? '');
  const idB = typeof b === 'string' ? b : String(b?.id ?? '');
  if (idA && idB && idA === idB) return true;

  const nameA = typeof a === 'string' ? a : String(a?.name ?? a?.name_key ?? a?.nom ?? '');
  const nameB = typeof b === 'string' ? b : String(b?.name ?? b?.name_key ?? b?.nom ?? '');
  const normA = normalizeCategoryKey(nameA);
  const normB = normalizeCategoryKey(nameB);

  return normA.length > 0 && normA === normB;
}

/**
 * MISSION DE LA FONCTION : deduplicateCategories
 *   Déduplique une liste de catégories, fusionne toutes les variantes enfant (`Enfants`, `Children`, `أطفال`...)
 *   vers l'identifiant canonique unique `"Enfant"`, et retourne une table de correspondance `remappedIds`
 *   afin de préserver l'intégrité référentielle des achats, dépenses et enveloppes.
 *
 * DANS QUOI ELLE AIDE :
 *   Nettoie les données chargées ou migrées dans le store avant leur exploitation par les calculs budgétaires.
 *
 * IMPACT SUR L'INTERFACE :
 *   Affiche une liste de catégories propre et sans doublons sur le tableau de bord et les formulaires,
 *   avec le libellé unifié `"Enfant"` (traduit ensuite selon la langue active).
 */
export function deduplicateCategories(categories: Category[]): {
  deduplicated: Category[];
  remappedIds: Record<string, string>;
} {
  if (!Array.isArray(categories)) {
    return { deduplicated: [], remappedIds: {} };
  }
  const result: Category[] = [];
  const seenKeys = new Map<string, string>(); // normKey -> primaryId
  const remappedIds: Record<string, string> = {};

  for (const cat of categories) {
    if (!cat) continue;
    const isEnfant = isChildrenCategory(cat);
    const catName = typeof cat.name === 'string' ? cat.name : String(cat.name || '');
    const key = isEnfant ? 'canonical_enfant' : normalizeCategoryKey(catName);

    if (seenKeys.has(key)) {
      const primaryId = seenKeys.get(key)!;
      remappedIds[cat.id] = primaryId;
    } else {
      // Nouvelle clé unique
      const finalCat: Category = isEnfant
        ? {
            ...cat,
            id: cat.id || CANONICAL_ENFANT_ID,
            name: CANONICAL_ENFANT_NAME,
          }
        : cat;
      seenKeys.set(key, finalCat.id);
      result.push(finalCat);
    }
  }

  return { deduplicated: result, remappedIds };
}
