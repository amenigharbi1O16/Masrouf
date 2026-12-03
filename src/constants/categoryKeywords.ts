/**
 * FICHIER : src/constants/categoryKeywords.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-057-KEYWORDS
 * MODULE : Dictionnaire Centralisé des Mots-Clés par Catégorie (FR, AR, Derja Tunisienne, EN)
 *
 * MISSION DU FICHIER :
 *   Fournir une source unique, modulaire et extensible de mots-clés sémantiques ainsi que
 *   l'algorithme `matchCategoryFromText` pour classer automatiquement les saisies vocales
 *   et textuelles dans les catégories budgétaires de Masrouf :
 *   1. Couvre toutes les catégories officielles en Français, Arabe littéraire, Derja tunisienne et Anglais.
 *   2. Facilement extensible : toute nouvelle règle ou terme dialectal s'ajoute ici sans impacter le code métier.
 *   3. Supporte la détection intelligente pour les catégories personnalisées créées par les utilisateurs.
 *   4. Détermine le niveau de certitude (`isUncertain`, `confidence`) pour apposer la mention « à confirmer » si nécessaire.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Consommé directement par `src/utils/voiceParser.ts` afin d'associer chaque phrase dictée ou tapée
 *   à la catégorie adéquate (Alimentation, Factures, Transport, Enfant, Dons, etc.).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT INTERFACE :
 *   - Pré-sélectionne automatiquement la puce/catégorie correspondante dans la modale d'ajout vocal.
 *   - Déclenche l'affichage du repère visuel « à confirmer » à l'écran lorsque `isUncertain === true`
 *     pour inviter l'utilisateur à vérifier la catégorie suggérée.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `@/state/types` (`Category`) : structure des catégories actives, personnalisées et de type (`product`/`expense`).
 *   - `@/utils/categoryMatching` (`findEnfantCategory`, `isChildrenCategory`) : détection fiable de la catégorie « Enfant » lors des allocations familiales.
 */

// Type TypeScript `Category` décrivant chaque catégorie disponible (nom, type product/expense, statut active/isCustom)
import type { Category } from '@/state/types';
// Utilitaires métier identifiant de façon fiable la catégorie « Enfant » quel que soit son libellé traduit ou personnalisé
import { findEnfantCategory, isChildrenCategory } from '@/utils/categoryMatching';

/**
 * Dictionnaire exhaustif de correspondances sémantiques par catégorie officielle :
 * Mots clés en Français, Arabe standard et dialecte tunisien (Derja).
 */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  // Catégorie Alimentation (courses, supermarché, alimentation quotidienne)
  'Alimentation': [
    // Derja & Arabe
    'حليب', 'خبز', 'ماء', 'لحم', 'دجاج', 'حوت', 'سمك', 'خضرة', 'غلة', 'فواكه',
    'جبن', 'زيت', 'سكر', 'طماطم', 'قضية', 'سوق', 'عظم', 'بيض', 'كسكسي', 'ياغورت',
    'مقرونة', 'سميد', 'فرينة', 'قهوة خضراء', 'تونة', 'تن', 'سردينة', 'مونوبري',
    'كارفور', 'مغازة', 'عطار', 'مرشي', 'سوبرماركت',
    // Français
    'lait', 'pain', 'eau', 'viande', 'poulet', 'poisson', 'legumes', 'fruits',
    'fromage', 'huile', 'sucre', 'tomate', 'courses', 'marche', 'oeufs', 'couscous',
    'yaourt', 'pates', 'supermarche', 'monoprix', 'carrefour', 'epicerie', 'alimentation',
    // English
    'milk', 'bread', 'water', 'meat', 'chicken', 'fish', 'vegetables', 'fruits',
    'cheese', 'oil', 'sugar', 'tomato', 'groceries', 'market', 'eggs', 'pasta',
    'yogurt', 'supermarket', 'grocery', 'food'
  ],

  // Catégorie Factures (charges fixes du foyer)
  'Factures': [
    // Derja & Arabe
    'ضو', 'ماء فاتورة', 'فاتورة', 'الغاز', 'فاتورة الضو', 'فاتورة الماء', 'الستاغ', 'الصوناد',
    'فاتورة الغاز', 'قصاصة', 'صوناد', 'ستاغ',
    // Français
    'steg', 'sonede', 'electricite', 'facture', 'gaz', 'eau facture', 'quittance',
    // English
    'electricity', 'bill', 'bills', 'gas', 'water bill', 'utilities', 'utility'
  ],

  // Catégorie Téléphone et internet (télécoms et forfaits)
  'Téléphone et internet': [
    // Derja & Arabe
    'انترنت', 'تلفون', 'شحن', 'توبنات', 'اورنج', 'اوريدو', 'اتصالات تونس', 'رصيد',
    'كارطة تلفون', 'لاين', 'فورفي', 'ويفي', 'فيبر',
    // Français
    'telecom', 'ooredoo', 'orange', 'internet', 'forfait', 'recharge', 'wifi', 'topnet', 'telephone', 'fibre',
    // English
    'phone', 'mobile', 'internet', 'wifi', 'recharge', 'data plan', 'cellular', 'fiber'
  ],

  // Catégorie Transport (mobilité urbaine et interurbaine)
  'Transport': [
    // Derja & Arabe
    'تاكسي', 'كار', 'مترو', 'بنزين', 'ايصونص', 'مازوت', 'لواج', 'قطار', 'كارطة نقل',
    'محطة', 'بياج', 'تيكي', 'باركينغ', 'غسيل كرهبة', 'تصليح كرهبة',
    // Français
    'taxi', 'bus', 'metro', 'carburant', 'essence', 'gasoil', 'louage', 'train', 'peage', 'parking', 'transport',
    // English
    'taxi', 'bus', 'subway', 'fuel', 'gasoline', 'petrol', 'train', 'toll', 'parking', 'transportation'
  ],

  // Catégorie Santé et médicaments (soins médicaux)
  'Santé et médicaments': [
    // Derja & Arabe
    'طبيب', 'صيدلية', 'دواء', 'تحليل', 'سبيطار', 'عيادة', 'طبيب اسنان', 'نظارات',
    'راديو', 'عملية', 'مستشفى', 'بانسمون', 'سيروم',
    // Français
    'docteur', 'medecin', 'pharmacie', 'medicament', 'hopital', 'dentiste', 'analyse', 'clinique', 'sante',
    // English
    'doctor', 'physician', 'pharmacy', 'medicine', 'hospital', 'dentist', 'clinic', 'health', 'medical'
  ],

  // Catégorie Éducation (frais scolaires et fournitures)
  'Éducation': [
    // Derja & Arabe
    'مدرسة', 'معهد', 'جامعة', 'كتاب', 'كراس', 'قراية', 'دروس', 'أدوات', 'تسجيل',
    'روضة', 'ايتيد', 'دروس خصوصية', 'فاك', 'محفظة', 'ستيلووات',
    // Français
    'ecole', 'lycee', 'livre', 'cahier', 'cours', 'inscription', 'universite', 'fournitures', 'etudes', 'education',
    // English
    'school', 'university', 'college', 'book', 'notebook', 'course', 'tuition', 'supplies', 'education'
  ],

  // Catégorie Restaurants et cafés (sorties gastronomiques)
  'Restaurants et cafés': [
    // Derja & Arabe
    'قهوة', 'كابوسين', 'مطعم', 'بيتزا', 'صحن', 'كفتاجي', 'شاورما', 'سندويتش',
    'شباتي', 'مقلوب', 'عصير', 'قاطو', 'ملاوي', 'دركستور',
    // Français
    'restaurant', 'cafe', 'express', 'chawarma', 'pizza', 'sandwich', 'fast food', 'crepe', 'resto',
    // English
    'restaurant', 'cafe', 'coffee', 'pizza', 'sandwich', 'fast food', 'dinner', 'lunch'
  ],

  // Catégorie Loisirs (détente et culture)
  'Loisirs': [
    // Derja & Arabe
    'سينما', 'مسرح', 'ماتش', 'لعبة', 'حفلة', 'خرجة', 'ستاد', 'بليستيشن', 'بارك',
    // Français
    'cinema', 'theatre', 'jeu', 'match', 'sortie', 'parc', 'concert', 'loisirs',
    // English
    'cinema', 'movies', 'theater', 'game', 'match', 'outing', 'park', 'concert', 'leisure', 'entertainment'
  ],

  // Catégorie Vêtements et chaussures (habillement)
  'Vêtements et chaussures': [
    // Derja & Arabe
    'حوايج', 'صباط', 'روب', 'سروال', 'فريب', 'قميص', 'سبادري', 'مريول', 'فيستة',
    'شلاكة', 'كولون', 'كابوس', 'معطف',
    // Français
    'vetements', 'chaussures', 'robe', 'pantalon', 'baskets', 'frippe', 'chemise', 'veste', 'habit',
    // English
    'clothes', 'clothing', 'shoes', 'dress', 'pants', 'sneakers', 'shirt', 'jacket', 'coat'
  ],

  // Catégorie Enfant (argent de poche et besoins de l'enfant)
  'Enfant': [
    // Derja & Arabe
    'مصروف', 'ألعاب', 'حفاضات', 'كوش', 'بيبي', 'حضانة', 'لعبة', 'مصروف الجيب',
    'أعطيت لولدي', 'أعطيت لبنتي', 'فلوس لولدي', 'فلوس لبنتي',
    // Français
    'argent de poche', 'bebe', 'jouet', 'creche', 'garderie', 'enfant', 'enfants', 'poche',
    // English
    'pocket money', 'allowance', 'baby', 'toy', 'toys', 'daycare', 'child', 'children', 'kid', 'kids'
  ],

  // Catégorie Maison et équipement (mobilier et équipement)
  'Maison et équipement': [
    // Derja & Arabe
    'ماعون', 'تجهيزات', 'تلفزة', 'فريجيدار', 'كوجينة', 'صالون', 'فرش', 'غطاء',
    // Français
    'meuble', 'vaisselle', 'electromenager', 'lit', 'cuisine', 'maison',
    // English
    'furniture', 'dishes', 'appliance', 'bed', 'kitchen', 'home', 'appliances'
  ],

  // Catégorie Hygiène et soins (cosmétique et soins personnels)
  'Hygiène et soins': [
    // Derja & Arabe
    'صابون', 'شامبوان', 'معجون سنان', 'حجامة', 'حجام', 'صالون تجميل', 'كريم',
    // Français
    'savon', 'shampoing', 'dentifrice', 'coiffeur', 'soins', 'hygiene', 'beaute',
    // English
    'soap', 'shampoo', 'toothpaste', 'barber', 'haircut', 'skincare', 'hygiene', 'beauty', 'care'
  ],

  // Catégorie Dons et Charité (aumônes, zakat, bienfaisance)
  'Dons': [
    // Derja & Arabe
    'تبرع', 'صدقة', 'صدقه', 'زكاة', 'إعانة', 'اعانة', 'قفة', 'خيرية', 'مسكين', 'محتاج', 'إحسان',
    // Français
    'don', 'dons', 'charite', 'charité', 'aumone', 'aumône', 'zakat', 'sadaqa', 'bienfaisance', 'aide',
    // English
    'donation', 'donations', 'charity', 'donate', 'donated', 'zakat', 'sadaqa', 'alms', 'aid'
  ],
};

/**
 * MISSION DE LA FONCTION : matchCategoryFromText
 *   Recherche la catégorie la plus pertinente pour un texte donné parmi les catégories de l'utilisateur.
 *
 * RÔLE DANS L'APPLICATION :
 *   Applique une cascade de 5 niveaux de priorité (allocation Enfant -> correspondance exacte ->
 *   dictionnaire multilingue `CATEGORY_KEYWORDS` -> mots d'une catégorie personnalisée -> repli probable).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Détermine la catégorie pré-remplie dans la fenêtre de confirmation vocale et indique s'il faut
 *   afficher l'avertissement « à confirmer » lorsque la confiance est faible (`isUncertain: true`).
 *
 * RETOURNE :
 * - `category` : la catégorie trouvée ou la plus probable.
 * - `isUncertain` : vrai si aucune correspondance exacte n'a été trouvée (à confirmer par l'utilisateur).
 * - `confidence` : score de confiance entre 0.0 et 1.0.
 */
export function matchCategoryFromText(
  text: string,
  categories: Category[],
  isAllocation: boolean = false
): { category: Category | undefined; isUncertain: boolean; confidence: number } {
  // Normalisation en minuscules et suppression des espaces périphériques
  const lower = text.toLowerCase().trim();

  // 1. Cas prioritaire : Si c'est une allocation parentale -> catégorie "Enfant"
  if (isAllocation) {
    const childCat = findEnfantCategory(categories) || categories.find((c) => isChildrenCategory(c));
    if (childCat) {
      return { category: childCat, isUncertain: false, confidence: 1.0 };
    }
  }

  // 2. Correspondance exacte ou partielle avec le nom d'une catégorie active (inclus catégories personnalisées)
  for (const cat of categories) {
    // Ignore les catégories désactivées par l'utilisateur
    if (!cat.active) continue;
    const catNameLower = (typeof cat.name === 'string' ? cat.name : String(cat.name || '')).toLowerCase();
    if (lower.includes(catNameLower)) {
      return { category: cat, isUncertain: false, confidence: 0.95 };
    }
  }

  // 3. Correspondance avec le dictionnaire de mots-clés prédéfinis
  for (const [catName, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const foundKeyword = keywords.find((kw) => lower.includes(kw.toLowerCase()));
    if (foundKeyword) {
      // Relie le groupe sémantique du dictionnaire à l'objet Category réel du profil utilisateur
      const matched = categories.find((c) => {
        const cLower = (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase();
        return cLower.includes(catName.toLowerCase()) || catName.toLowerCase().includes(cLower);
      });
      if (matched) {
        return { category: matched, isUncertain: false, confidence: 0.85 };
      }
    }
  }

  // 4. Correspondance avec les mots du nom des catégories personnalisées créées par l'utilisateur
  for (const cat of categories) {
    if (cat.isCustom && cat.active) {
      const cLower = (typeof cat.name === 'string' ? cat.name : String(cat.name || '')).toLowerCase();
      // Découpe les mots d'au moins 3 lettres pour éviter les faux positifs sur des prépositions courtes
      const words = cLower.split(/\s+/).filter((w) => w.length >= 3);
      const matchedWord = words.find((w) => lower.includes(w));
      if (matchedWord) {
        return { category: cat, isUncertain: false, confidence: 0.80 };
      }
    }
  }

  // 5. Aucune correspondance nette : proposition de la catégorie la plus probable avec mention « à confirmer »
  // Si le texte évoque des courses générales -> Alimentation
  const defaultFood = categories.find((c) => c.kind === 'product' && (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase().includes('aliment'));
  if (defaultFood) {
    return { category: defaultFood, isUncertain: true, confidence: 0.45 };
  }

  // Repli sur la catégorie "Autres" ou la première catégorie active
  const fallback =
    categories.find((c) => (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase().includes('autre')) ||
    categories[0];

  // Retourne le repli avec score faible (0.30) et marquage d'incertitude
  return { category: fallback, isUncertain: true, confidence: 0.30 };
}
