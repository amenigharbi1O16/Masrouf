/**
 * FICHIER : src/utils/voiceParser.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-055-VOICE-PARSER
 * MODULE : Moteur de Classification NLP et d'Extraction Sémantique (Dialecte Tunisien, Arabe, Français, Anglais)
 *
 * MISSION DU FICHIER :
 *   Analyser des phrases vocales ou saisies librement en dialecte tunisien (Derja / Arabizi),
 *   en arabe standard, en français ou en anglais afin de produire une transaction financière
 *   structurée et immédiatement exploitable par les formulaires Masrouf :
 *   1. Détection automatique de la langue dominante et conversion de l'arabizi vers l'alphabet arabe pur.
 *   2. Détection du type d'opération : Achat (`purchase`), Dépense (`expense`), Allocation (`allocation`) ou Don (`donation`).
 *   3. Extraction précise du montant en Dinars Tunisiens (numéraux arabes, dialecte : ألفين، زوز، آلاف, ou chiffres).
 *   4. Détection intelligente de l'enfant bénéficiaire selon le rôle du compte (Parent vs Utilisateur standard).
 *   5. Extraction du magasin, du libellé nettoyé du produit/dépense et de la date relative (aujourd'hui, hier, avant-hier).
 *   6. Classification sémantique via `src/constants/categoryKeywords.ts` avec indicateur d'incertitude.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Alimenta directement la saisie vocale / texte intelligent (`VoiceModal`, écran d'ajout rapide)
 *   pour pré-remplir automatiquement le formulaire d'achat, de dépense, d'allocation enfant ou de don caritatif
 *   sans que l'utilisateur ait à remplir chaque champ manuellement.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT INTERFACE :
 *   - Affiche la transcription propre dans l'alphabet de la langue parlée (100 % lettres arabes si Derja/Arabe).
 *   - Pré-sélectionne l'onglet/type de transaction, le montant en DT, la catégorie, le magasin, la date et l'enfant.
 *   - Affiche un badge « à confirmer » si `isUncertainCategory` est vrai, ou un sélecteur d'enfant si `needsChildSelection` est vrai.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `@/constants/categoryKeywords` (`matchCategoryFromText`) : moteur de correspondance sémantique vers les catégories.
 *   - `@/state/types` (`Category`, `ParsedVoiceTransaction`, `User`) : types des catégories, profils enfants et structure retournée.
 */

// `matchCategoryFromText` : compare la phrase nettoyée au dictionnaire multilingue de mots-clés pour déduire la catégorie la plus probable et son score de confiance affiché dans l'aperçu vocal
import { matchCategoryFromText } from '@/constants/categoryKeywords';
// Types métier : `Category` (catégories disponibles), `User` (enfants du foyer), `ParsedVoiceTransaction` (structure pré-remplissant le formulaire vocal à l'écran)
import type { Category, ParsedVoiceTransaction, User } from '@/state/types';

/**
 * Table de conversion de l'arabizi et des translittérations vers l'alphabet arabe pur.
 */
const ARABIZI_VOCABULARY: Array<[RegExp, string]> = [
  // Verbes et actions
  [/\bchrit\b/gi, 'شريت'],
  [/\bchrina\b/gi, 'شرينا'],
  [/\bichtarit\b/gi, 'اشتريت'],
  [/\bkhallast\b/gi, 'خلصت'],
  [/\bdfa3t\b/gi, 'دفعت'],
  [/\b9assit\b/gi, 'قصيت'],
  [/\ba3tit\b/gi, 'أعطيت'],
  [/\bmadit\b/gi, 'مديت'],

  // Produits alimentaires et courses
  [/\b7lib\b/gi, 'حليب'],
  [/\btfe7a?\b/gi, 'تفاح'],
  [/\b(?:khobz|5obz)\b/gi, 'خبز'],
  [/\bma2?\b/gi, 'ماء'],
  [/\bl7am\b/gi, 'لحم'],
  [/\bdjej\b/gi, 'دجاج'],
  [/\b7out\b/gi, 'حوت'],
  [/\b(?:khodhra|5odhra)\b/gi, 'خضرة'],
  [/\bghalla\b/gi, 'غلة'],
  [/\bjben\b/gi, 'جبن'],
  [/\bzit\b/gi, 'زيت'],
  [/\bskar\b/gi, 'سكر'],
  [/\b9ahwa\b/gi, 'قهوة'],
  [/\btmate?m\b/gi, 'طماطم'],
  [/\b9adhya\b/gi, 'قضية'],
  [/\bkosksi\b/gi, 'كسكسي'],
  [/\byaghort\b/gi, 'ياغورت'],
  [/\b3dham\b/gi, 'عظم'],

  // Dépenses fixes et factures
  [/\bfatoura\b/gi, 'فاتورة'],
  [/\bfatouret\b/gi, 'فاتورة'],
  [/\b5allast\b/gi, 'خلصت'],
  [/\bdhaw\b/gi, 'الضو'],
  [/\bsteg\b/gi, 'الستاغ'],
  [/\bsonede\b/gi, 'الصوناد'],
  [/\binternet\b/gi, 'إنترنت'],
  [/\btéléphone\b/gi, 'تلفون'],
  [/\btelephoun\b/gi, 'تلفون'],
  [/\brecharge\b/gi, 'شحن'],

  // Transports et santé
  [/\btaxi\b/gi, 'تاكسي'],
  [/\bkar\b/gi, 'كار'],
  [/\bmetro\b/gi, 'مترو'],
  [/\bessence\b/gi, 'ايصونص'],
  [/\bbenzine\b/gi, 'بنزين'],
  [/\blouage\b/gi, 'لواج'],
  [/\bdwa\b/gi, 'دواء'],
  [/\bdwe\b/gi, 'دواء'],
  [/\bpharmacien?\b/gi, 'صيدلية'],
  [/\btbib\b/gi, 'طبيب'],

  // Montants et devises
  [/\bdinars?\b/gi, 'دينار'],
  [/\bdinnars?\b/gi, 'دينار'],
  [/\bdinares?\b/gi, 'دينار'],
  [/\bdinari\b/gi, 'دينار'],
  [/\bdinarat\b/gi, 'دنانير'],
  [/\bdnanir\b/gi, 'دنانير'],
  [/\bwa7(?:ed|id)\b/gi, 'واحد'],
  [/\bwa7da\b/gi, 'واحدة'],
  [/\bzouz\b/gi, 'زوز'],
  [/\b(?:thletha|thlatha|thalatha)\b/gi, 'ثلاثة'],
  [/\barba3a\b/gi, 'أربعة'],
  [/\bkhamsa\b/gi, 'خمسة'],
  [/\bsetta\b/gi, 'ستة'],
  [/\bsab3a\b/gi, 'سبعة'],
  [/\bthmenya\b/gi, 'ثمانية'],
  [/\btes3a\b/gi, 'تسعة'],
  [/\b3achra\b/gi, 'عشرة'],
  [/\balfin\b/gi, 'ألفين'],
  [/\belfin\b/gi, 'ألفين'],
  [/\balaf\b/gi, 'آلاف'],
  [/\bmyat\b/gi, 'مائة'],
  [/\bflous\b/gi, 'فلوس'],
  [/\bmasrouf\b/gi, 'مصروف'],
];

/**
 * MISSION DE LA FONCTION : detectLanguage
 *   Détecte automatiquement la langue dominante d'une phrase textuelle ou vocale :
 *   - `'ar'` : Arabe standard ou dialecte tunisien (présence de caractères arabes ou vocabulaire arabizi).
 *   - `'en'` : Anglais (mots grammaticaux et vocabulaire anglophone).
 *   - `'fr'` : Français (par défaut ou termes francophones).
 *
 * RÔLE DANS L'APPLICATION :
 *   Oriente les règles d'extraction de libellé et décide s'il faut convertir la transcription
 *   vers l'alphabet arabe pur via `toArabicScript`.
 */
export function detectLanguage(text: string): 'ar' | 'fr' | 'en' {
  // Chaîne vide : repli par défaut vers le français
  if (!text || !text.trim()) return 'fr';
  const trimmed = text.trim();

  // 1. Détection de caractères arabes (Unicode 0600-06FF)
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return 'ar';
  }

  const lower = trimmed.toLowerCase();

  // 2. Détection de termes arabizi tunisiens typiques (correspondance par mot entier pour éviter les faux positifs FR/EN)
  const arabiziIndicators = [
    'chrit', 'chrina', 'khallast', '5allast', 'dfa3t', '9assit', 'a3tit', 'madit',
    '7lib', 'khobz', '5obz', 'l7am', 'djej', '7out', 'khodhra', '5odhra', 'ghalla', 'jben',
    'zit', 'skar', '9ahwa', 'tmate', 'tmatem', '9adhya', 'kosksi', 'yaghort',
    '3dham', 'fatoura', 'fatouret', 'dhaw', 'steg', 'sonede', 'flous',
    'masrouf', 'alfin', 'elfin', 'alaf', 'dnanir', 'dinarat', 'zouz', 'wa7ed', 'wa7id',
    'wahed', 'wa7da', 'thletha', 'thlatha', 'thalatha', 'arba3a', 'khamsa', 'setta',
    'sab3a', 'thmenya', 'tes3a', '3achra'
  ];
  if (arabiziIndicators.some((word) => new RegExp(`\\b${word}\\b`, 'i').test(lower))) {
    return 'ar';
  }

  // 3. Détection de mots anglais fréquents (score pondéré par nombre de correspondances)
  const englishWords = [
    'i', 'bought', 'buy', 'purchased', 'purchase', 'spent', 'spend', 'paid', 'pay',
    'groceries', 'grocery', 'supermarket', 'market', 'pharmacy', 'yesterday', 'today',
    'money', 'allowance', 'for', 'with', 'from', 'milk', 'bread', 'water', 'cheese',
    'meat', 'chicken', 'fish', 'eggs', 'sugar', 'coffee', 'juice', 'food', 'fruit',
    'fruits', 'vegetables', 'bill', 'bills', 'electricity', 'gas', 'phone', 'wifi',
    'taxi', 'bus', 'doctor', 'shoes', 'clothes', 'donation', 'donated', 'charity',
    'at', 'the', 'and', 'my', 'child', 'son', 'daughter', 'kids', 'dinars', 'dinar'
  ];
  let englishScore = 0;
  for (const w of englishWords) {
    if (new RegExp(`\\b${w}\\b`, 'i').test(lower)) {
      englishScore++;
    }
  }

  // 4. Détection de mots français
  const frenchWords = [
    "j'ai", 'je', 'acheté', 'achete', 'acheter', 'achat', 'achats', 'dépensé', 'depense',
    'dépense', 'payé', 'paye', 'payer', 'courses', 'supermarché', 'marche', 'marché',
    'pharmacie', 'hier', "aujourd'hui", 'argent', 'allocation', 'pour', 'avec', 'de',
    'du', 'des', 'le', 'la', 'les', 'lait', 'pain', 'eau', 'fromage', 'viande', 'poulet',
    'poisson', 'oeufs', 'œufs', 'sucre', 'café', 'cafe', 'jus', 'nourriture', 'fruits',
    'legumes', 'légumes', 'facture', 'factures', 'electricite', 'électricité', 'gaz',
    'telephone', 'téléphone', 'docteur', 'medecin', 'chaussures', 'vetements', 'vêtements',
    'don', 'dons', 'charité', 'charite', 'et', 'mon', 'enfant', 'fils', 'fille', 'enfants'
  ];
  let frenchScore = 0;
  for (const w of frenchWords) {
    if (new RegExp(`\\b${w}\\b`, 'i').test(lower) || lower.includes(w)) {
      frenchScore++;
    }
  }

  // L'anglais l'emporte uniquement s'il obtient strictement plus d'occurrences que le français
  if (englishScore > frenchScore && englishScore > 0) {
    return 'en';
  }

  // Repli par défaut sur le français
  return 'fr';
}

/**
 * Normalise les chiffres arabes orientaux (٠-٩) et persans (۰-۹) en chiffres ASCII (0-9).
 */
export function normalizeDigits(text: string): string {
  if (!text) return '';
  const decimalZeroCodePoints = [
    0x0030, 0x0660, 0x06f0, 0x07c0, 0x0966, 0x09e6, 0x0a66, 0x0ae6,
    0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0de6, 0x0e50, 0x0ed0,
    0x0f20, 0x1040, 0x1090, 0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80,
    0x1a90, 0x1b50, 0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900,
    0xa9d0, 0xaa50, 0xabf0, 0xff10, 0x104a0, 0x10d30, 0x11066, 0x110f0,
    0x11136, 0x111d0, 0x112f0, 0x11450, 0x114d0, 0x11650, 0x116c0,
    0x11730, 0x118e0, 0x11950, 0x11c50, 0x11d50, 0x11da0, 0x16a60,
    0x16ac0, 0x16b50, 0x1d7ce, 0x1d7d8, 0x1d7e2, 0x1d7ec, 0x1d7f6,
  ];

  return Array.from(text, (digit) => {
    const codePoint = digit.codePointAt(0);
    if (codePoint === undefined) return digit;
    const zeroCodePoint = decimalZeroCodePoints.find(
      (candidate) => codePoint >= candidate && codePoint <= candidate + 9
    );
    return zeroCodePoint === undefined ? digit : String(codePoint - zeroCodePoint);
  }).join('');
}

function removeMatchedPhrase(text: string, phrase: string): string {
  const escapedPhrase = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escapedPhrase, 'iu'), ' ');
}

// Préfixes numériques et unités qui ne doivent JAMAIS être transformés de chiffres en lettres arabizi
const NUMERIC_OR_UNIT_TOKEN_RE = /^\d+(?:[.,]\d+)?(?:dt|tnd|dinars?|dinar|millimes?|kg|g|l|ml|pcs?|pc|%)?$/i;
const ISO_DATE_TOKEN_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * MISSION DE LA FONCTION : toArabicScript
 * Convertit automatiquement une chaîne de caractères en alphabet arabe pur,
 * tout en préservant strictement les montants numériques (15, 20, 150, 2.500, 15dt, etc.).
 */
export function toArabicScript(text: string): string {
  // Sécurité si texte vide
  if (!text || !text.trim()) return '';

  let converted = normalizeDigits(text.trim());

  // 1. Remplacement prioritaire du lexique économique et dialectal
  for (const [pattern, arabicWord] of ARABIZI_VOCABULARY) {
    converted = converted.replace(pattern, arabicWord);
  }

  // Convertit la préposition arabizi « b » placée devant un montant (« b 15 » -> « بـ 15 »)
  converted = converted.replace(/(?:^|\s)b-?(?=\s*\d)/gi, (m) => (m.startsWith(' ') ? ' بـ ' : 'بـ '));
  // Même conversion lorsque le prix a été dicté en lettres arabes (« b khamsa » -> « بـ خمسة »).
  converted = converted.replace(
    /\bb(?=\s*(?:واحد|واحدة|زوز|اثنين|إثنين|ثلاثة|ثلاث|أربعة|اربعة|أربع|خمسة|خمس|ستة|سبعة|ثمانية|تسعة|عشرة|أحد عشر|اثنا عشر|خمسطاش|عشرين|ثلاثين|أربعين|اربعين|خمسين|ستين|سبعين|ثمانين|تسعين|مائة|مية)(?=\s|$))/gi,
    'بـ'
  );

  // 2. Remplacement des caractères arabizi UNIQUEMENT dans les mots alphabétiques (jamais dans les nombres)
  const parts = converted.split(/(\s+)/);
  converted = parts
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      // Préserver strictement tout nombre, date ISO ou nombre suivi d'une unité (ex: 15, 20, 150, 15dt, 3kg)
      if (NUMERIC_OR_UNIT_TOKEN_RE.test(token) || ISO_DATE_TOKEN_RE.test(token)) {
        return token;
      }
      // Ne transformer 3/7/9/5 en lettres arabes que si le jeton contient au moins une lettre latine (vrai mot arabizi)
      if (!/[a-zA-Z]/.test(token)) {
        return token;
      }
      return token
        .replace(/\bch\b/gi, 'ش')
        .replace(/ch/gi, 'ش')
        .replace(/kh/gi, 'خ')
        .replace(/gh/gi, 'غ')
        .replace(/th/gi, 'ث')
        .replace(/3/g, 'ع')
        .replace(/7/g, 'ح')
        .replace(/9/g, 'ق')
        .replace(/5/g, 'خ');
    })
    .join('');

  return converted.replace(/\s{2,}/g, ' ').trim();
}

/**
 * MISSION DE LA FONCTION : extractAmount
 * Extrait le montant numérique en Dinars Tunisiens (DT) d'une phrase.
 * RETOURNE :
 * { amount: number, hasAmount: boolean, matchedText: string }
 */
export function extractAmount(text: string): { amount: number; hasAmount: boolean; matchedText: string } {
  const lower = normalizeDigits(text).toLowerCase();

  // 1. Expressions spécifiques à la Derja tunisienne
  if (lower.includes('ألفين') || lower.includes('الفين')) {
    return { amount: 2.0, hasAmount: true, matchedText: 'ألفين' };
  }
  if (lower.includes('زوز دينارات') || lower.includes('زوز دنانير') || lower.includes('زوز دينار') || lower.includes('دينارين') || lower.includes('ديناران')) {
    return { amount: 2.0, hasAmount: true, matchedText: 'دينارين' };
  }
  if (lower.includes('دينار واحد') || lower.includes('دينار برك')) {
    return { amount: 1.0, hasAmount: true, matchedText: 'دينار' };
  }
  if (lower.includes('نصف دينار') || lower.includes('خمسمائة مليم') || lower.includes('500 مليم')) {
    return { amount: 0.5, hasAmount: true, matchedText: 'نصف دينار' };
  }

  // Millimes explicites (ex: 1500 مليم -> 1.500 DT)
  const millimesMatch = lower.match(/(\d+)\s*(?:مليم|millimes?)/);
  if (millimesMatch) {
    const val = parseInt(millimesMatch[1], 10) / 1000;
    if (val > 0) return { amount: val, hasAmount: true, matchedText: millimesMatch[0] };
  }

  // 2. Formules dialectales avec "آلاف" (ex: 5 آلاف = 5 DT, 20 ألف = 20 DT, 10 الاف = 10 DT)
  const thousandsMatch = lower.match(/(\d+)\s*(?:آلاف|الاف|الف)/);
  if (thousandsMatch) {
    const val = parseInt(thousandsMatch[1], 10);
    return { amount: val, hasAmount: true, matchedText: thousandsMatch[0] };
  }

  // 3. Mots numéraux arabes
  const arabicNumbers: Record<string, number> = {
    'ثلاثة آلاف': 3.0, 'اربعة آلاف': 4.0, 'أربعة آلاف': 4.0, 'خمسة آلاف': 5.0,
    'ستة آلاف': 6.0, 'سبعة آلاف': 7.0, 'ثمانية آلاف': 8.0, 'تسعة آلاف': 9.0, 'عشرة آلاف': 10.0,
    'ثلاثة دنانير': 3.0,
    'ثلاثة دينار': 3.0,
    'ثلاث دينار': 3.0,
    'أربعة دنانير': 4.0,
    'اربعة دنانير': 4.0,
    'أربعة دينار': 4.0,
    'اربعة دينار': 4.0,
    'خمسة دنانير': 5.0,
    'خمسة دينار': 5.0,
    'خمس دينار': 5.0,
    'ستة دنانير': 6.0,
    'ستة دينار': 6.0,
    'سبعة دنانير': 7.0,
    'سبعة دينار': 7.0,
    'ثمانية دنانير': 8.0,
    'ثمانية دينار': 8.0,
    'تسعة دنانير': 9.0,
    'تسعة دينار': 9.0,
    'عشرة دنانير': 10.0,
    'عشرة دينار': 10.0,
    'أحد عشر دينار': 11.0,
    'اثنا عشر دينار': 12.0,
    'خمسطاش دينار': 15.0,
    'خمسة عشر دينار': 15.0,
    'عشرين دينار': 20.0,
    'خمسة وعشرين دينار': 25.0,
    'ثلاثين دينار': 30.0,
    'أربعين دينار': 40.0,
    'اربعين دينار': 40.0,
    'خمسين دينار': 50.0,
    'ستين دينار': 60.0,
    'سبعين دينار': 70.0,
    'ثمانين دينار': 80.0,
    'تسعين دينار': 90.0,
    'مائة دينار': 100.0,
    'مية دينار': 100.0,
    'مائة وخمسين دينار': 150.0,
    'مية وخمسين دينار': 150.0,
    'ميتين دينار': 200.0,
    'مائتين دينار': 200.0,
  };

  for (const [phrase, val] of Object.entries(arabicNumbers)) {
    if (lower.includes(phrase)) {
      return { amount: val, hasAmount: true, matchedText: phrase };
    }
  }

  // 4. Mots numéraux en Français et en Anglais
  const westernNumbers: Record<string, number> = {
    'un dinar': 1.0, 'one dinar': 1.0, '1 dinar': 1.0,
    'deux dinars': 2.0, 'two dinars': 2.0, '2 dinars': 2.0,
    'trois dinars': 3.0, 'three dinars': 3.0,
    'quatre dinars': 4.0, 'four dinars': 4.0,
    'cinq dinars': 5.0, 'five dinars': 5.0,
    'six dinars': 6.0, 'sept dinars': 7.0, 'seven dinars': 7.0,
    'huit dinars': 8.0, 'eight dinars': 8.0, 'neuf dinars': 9.0, 'nine dinars': 9.0,
    'dix dinars': 10.0, 'ten dinars': 10.0,
    'douze dinars': 12.0, 'twelve dinars': 12.0,
    'quinze dinars': 15.0, 'fifteen dinars': 15.0,
    'vingt dinars': 20.0, 'twenty dinars': 20.0,
    'vingt-cinq dinars': 25.0, 'vingt cinq dinars': 25.0, 'twenty-five dinars': 25.0, 'twenty five dinars': 25.0,
    'trente dinars': 30.0, 'thirty dinars': 30.0,
    'quarante dinars': 40.0, 'forty dinars': 40.0,
    'cinquante dinars': 50.0, 'fifty dinars': 50.0,
    'cent dinars': 100.0, 'one hundred dinars': 100.0,
    'cent cinquante dinars': 150.0, 'one hundred fifty dinars': 150.0,
    'deux cents dinars': 200.0, 'two hundred dinars': 200.0,
  };

  for (const [phrase, val] of Object.entries(westernNumbers)) {
    if (lower.includes(phrase)) {
      return { amount: val, hasAmount: true, matchedText: phrase };
    }
  }

  // Accept spoken amounts when a keyboard omits the French plural ending ("cinq dinar")
  // or spells the Tunisian currency phonetically ("dinnar").
  const singularCurrencyAmounts: Array<[string, number]> = [
    ['un', 1], ['une', 1], ['one', 1], ['uno', 1], ['una', 1], ['um', 1], ['uma', 1], ['eins', 1], ['ein', 1],
    ['deux', 2], ['two', 2], ['dos', 2], ['due', 2], ['dois', 2], ['zwei', 2],
    ['trois', 3], ['three', 3], ['tres', 3], ['tre', 3], ['três', 3], ['drei', 3],
    ['quatre', 4], ['four', 4], ['cuatro', 4], ['quattro', 4], ['quatro', 4], ['vier', 4],
    ['cinq', 5], ['five', 5], ['cinco', 5], ['cinque', 5], ['fünf', 5], ['funf', 5],
    ['six', 6], ['seis', 6], ['sei', 6],
    ['sept', 7], ['seven', 7], ['siete', 7], ['sette', 7], ['sete', 7], ['sieben', 7],
    ['huit', 8], ['eight', 8], ['ocho', 8], ['otto', 8], ['oito', 8], ['acht', 8],
    ['neuf', 9], ['nine', 9], ['nueve', 9], ['nove', 9],
    ['dix', 10], ['ten', 10], ['diez', 10], ['dieci', 10], ['dez', 10], ['zehn', 10],
    ['onze', 11], ['eleven', 11], ['undici', 11], ['elf', 11],
    ['douze', 12], ['twelve', 12], ['doce', 12], ['dodici', 12], ['doze', 12], ['zwölf', 12], ['zwolf', 12],
    ['treize', 13], ['thirteen', 13], ['trece', 13],
    ['quatorze', 14], ['fourteen', 14], ['catorce', 14],
    ['quinze', 15], ['fifteen', 15], ['quince', 15], ['quindici', 15],
    ['seize', 16], ['sixteen', 16],
    ['dix-sept', 17], ['dix-sept', 17], ['seventeen', 17],
    ['dix-huit', 18], ['eighteen', 18],
    ['dix-neuf', 19], ['nineteen', 19],
    ['vingt', 20], ['twenty', 20], ['veinte', 20], ['venti', 20], ['vinte', 20], ['zwanzig', 20],
    ['vingt-et-un', 21], ['vingt et un', 21], ['twenty-one', 21], ['twenty one', 21], ['veintiuno', 21],
    ['vingt-cinq', 25], ['vingt cinq', 25], ['twenty-five', 25], ['twenty five', 25], ['veinticinco', 25], ['venticinque', 25],
    ['trente', 30], ['thirty', 30], ['treinta', 30], ['trenta', 30], ['trinta', 30], ['dreißig', 30], ['dreissig', 30],
    ['quarante', 40], ['forty', 40], ['cuarenta', 40], ['quaranta', 40], ['quarenta', 40], ['vierzig', 40],
    ['cinquante', 50], ['fifty', 50], ['cincuenta', 50], ['cinquanta', 50], ['fünfzig', 50], ['funfzig', 50],
    ['soixante', 60], ['sixty', 60], ['sesenta', 60], ['sessanta', 60], ['sessenta', 60],
    ['soixante-dix', 70], ['soixante dix', 70], ['seventy', 70], ['setenta', 70], ['settanta', 70],
    ['quatre-vingt', 80], ['quatre-vingts', 80], ['eighty', 80], ['ochenta', 80], ['ottanta', 80],
    ['quatre-vingt-dix', 90], ['quatre-vingt dix', 90], ['ninety', 90], ['noventa', 90], ['novanta', 90],
    ['cent', 100], ['hundred', 100], ['cien', 100], ['ciento', 100], ['cento', 100], ['cem', 100], ['hundert', 100],
    ['واحد', 1], ['واحدة', 1], ['زوز', 2], ['اثنين', 2], ['إثنين', 2],
    ['ثلاثة', 3], ['ثلاث', 3], ['أربعة', 4], ['اربعة', 4], ['أربع', 4],
    ['خمسة', 5], ['خمس', 5], ['ستة', 6], ['سبعة', 7], ['ثمانية', 8], ['تسعة', 9], ['عشرة', 10],
    ['أحد عشر', 11], ['اثنا عشر', 12], ['خمسطاش', 15], ['عشرين', 20],
    ['ثلاثين', 30], ['أربعين', 40], ['اربعين', 40], ['خمسين', 50], ['ستين', 60],
    ['سبعين', 70], ['ثمانين', 80], ['تسعين', 90], ['مائة', 100], ['مية', 100],
  ];
  for (const [word, val] of singularCurrencyAmounts) {
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const amountMatch = lower.match(
      new RegExp(`(?:^|[^a-z])${escapedWord}\\s+(?:dinn?ar(?:s|es|i)?)(?=$|[^a-z])`, 'i')
    );
    if (amountMatch) {
      return { amount: val, hasAmount: true, matchedText: amountMatch[0].trim() };
    }
  }

  // 5. Détection numérique standard en chiffres (ex: "20 DT", "15.500", "42 دينار", "30 TND")
  const regexNum = /(\d+(?:[.,]\d+)?)\s*(?:دينار(?:ات|ين)?|دنانير|د\.ت|dt|tnd|dinn?ar(?:s|es|i)?)/i;
  const match = lower.match(regexNum);

  if (match) {
    const rawVal = parseFloat(match[1].replace(',', '.'));
    if (!isNaN(rawVal) && rawVal > 0) {
      return { amount: rawVal, hasAmount: true, matchedText: match[0] };
    }
  }

  // 6. Détection de chiffre précédé d'un terme financier / préposition (« pour 15 », « b 20 », « بـ 150 », etc.)
  const regexStandaloneNum = /(?:pour|de|en|for|at|cost|paid|spent|prix|price|b-|b\s+|بـ\s*|ب\s+|\$|à|a)\s*(\d+(?:[.,]\d+)?)/i;
  const standaloneMatch = lower.match(regexStandaloneNum);
  if (standaloneMatch) {
    const rawVal = parseFloat(standaloneMatch[1].replace(',', '.'));
    if (!isNaN(rawVal) && rawVal > 0) {
      return { amount: rawVal, hasAmount: true, matchedText: standaloneMatch[0] };
    }
  }

  // Prix prononcé en lettres après un marqueur de prix, même si le clavier omet le mot « dinar ».
  const spokenPriceMatch = lower.match(
    /(?:^|[\s،,;])(?:pour|for|por|para|per|für|at|price|prix|preis|costs?|coûte|coute|paid|spent|paye|payé|pague|pagado|cuesta|costó|costa|pagato|paguei|custa|custou|بسعر|بثمن|بقيمة|بـ?|ب)\s*(.+?)\s*[.,!?؟؛]*$/iu
  );
  const spokenPriceText = spokenPriceMatch?.[1]?.trim().replace(/\s+/g, ' ');
  if (spokenPriceMatch && spokenPriceText) {
    const matchedSpokenNumber = singularCurrencyAmounts.find(
      ([word]) => word.toLocaleLowerCase() === spokenPriceText
    );
    if (matchedSpokenNumber) {
      return {
        amount: matchedSpokenNumber[1],
        hasAmount: true,
        matchedText: spokenPriceMatch[0].trim(),
      };
    }
  }

  // 7. Repli : nombre isolé dans la phrase dictée (en excluant les dates ISO et quantités physiques explicites)
  const strippedNonAmounts = lower
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|pcs?|pièces?|litres?|km|m)\b/gi, ' ');
  const bareMatch = strippedNonAmounts.match(/(?:^|\s)(\d+(?:[.,]\d+)?)(?=\s|$)/);
  if (bareMatch) {
    const rawVal = parseFloat(bareMatch[1].replace(',', '.'));
    if (!isNaN(rawVal) && rawVal > 0) {
      return { amount: rawVal, hasAmount: true, matchedText: bareMatch[1] };
    }
  }

  // Aucun montant valide reconnu dans la phrase
  return { amount: 0, hasAmount: false, matchedText: '' };
}

const QUANTITY_WORD_PATTERN =
  '(?:\\d+(?:[.,]\\d+)?|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|one|a|an|two|three|four|five|six|seven|eight|nine|ten|واحد|واحدة|زوز|اثنين|إثنين|اثنتين|اثنان|ثلاثة|ثلاث|أربعة|اربعة|أربع|خمس|خمسة|ستة|سبعة|ثمانية|تسعة|عشرة)';
const QUANTITY_UNIT_PATTERN =
  '(?:kilograms?|kilogrammes?|kilos?|kg|millilitres?|milliliters?|ml|litres?|liters?|l|grammes?|grams?|g|pieces?|pièces?|unités?|units?|items?|bouteilles?|bottles?|كيلوغرامات?|كيلوغرام|كيلو|غرامات?|غرام|لترات?|لتر|ليتر|حبات|حبة|قطع|قطعة)';
const QUANTITY_UNIT_REGEX = new RegExp(
  `(^|[\\s،,])(${QUANTITY_WORD_PATTERN})\\s*(${QUANTITY_UNIT_PATTERN})(?=$|[\\s،,.])`,
  'giu'
);

const QUANTITY_WORD_VALUES: Record<string, number> = {
  un: 1, une: 1, a: 1, an: 1, one: 1, deux: 2, two: 2, trois: 3, three: 3,
  quatre: 4, four: 4, cinq: 5, five: 5, six: 6, sept: 7, seven: 7,
  huit: 8, eight: 8, neuf: 9, nine: 9, dix: 10, ten: 10,
  واحد: 1, واحدة: 1, زوز: 2, اثنين: 2, إثنين: 2, اثنتين: 2, اثنان: 2,
  ثلاثة: 3, ثلاث: 3, أربعة: 4, اربعة: 4, أربع: 4, خمس: 5, خمسة: 5,
  ستة: 6, سبعة: 7, ثمانية: 8, تسعة: 9, عشرة: 10,
};

function normalizePurchaseUnit(value: string): string {
  const unit = value.toLocaleLowerCase();
  if (/^(kg|kilo|kilos|kilogram|kilograms|kilogramme|kilogrammes|كيلوغرام|كيلوغرامات|كيلو)$/u.test(unit)) return 'kg';
  if (/^(ml|millilitre|millilitres|milliliter|milliliters)$/u.test(unit)) return 'ml';
  if (/^(l|litre|litres|liter|liters|لترات|لتر|ليتر)$/u.test(unit)) return 'L';
  if (/^(g|gram|grams|gramme|grammes|غرام|غرامات)$/u.test(unit)) return 'g';
  if (/^(piece|pieces|pièce|pièces|unité|unités|unit|units|item|items|bouteille|bouteilles|bottle|bottles|حبة|حبات|قطعة|قطع)$/u.test(unit)) return 'pièce';
  return 'pièce';
}

/** Extracts a physical purchase quantity while leaving price extraction to the existing amount parser. */
export function extractPurchaseQuantity(text: string): { quantity: number; unit: string } {
  QUANTITY_UNIT_REGEX.lastIndex = 0;
  const match = QUANTITY_UNIT_REGEX.exec(normalizeDigits(text));
  if (!match) return { quantity: 1, unit: 'pièce' };

  const rawQuantity = match[2].toLocaleLowerCase();
  const numericQuantity = Number.parseFloat(rawQuantity.replace(',', '.'));
  const quantity = Number.isFinite(numericQuantity)
    ? numericQuantity
    : QUANTITY_WORD_VALUES[rawQuantity] ?? 1;
  return { quantity: Math.max(0.01, quantity), unit: normalizePurchaseUnit(match[3]) };
}

function removePurchaseQuantity(text: string): string {
  return text.replace(new RegExp(QUANTITY_UNIT_REGEX.source, QUANTITY_UNIT_REGEX.flags), ' ');
}

/**
 * MISSION DE LA FONCTION : extractStore
 *   Tente d'extraire le magasin ou commerce mentionné dans la phrase (FR, AR, EN).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Pré-remplit le champ "Magasin / Enseigne" lorsque l'opération détectée est un achat (`purchase`).
 */
export function extractStore(text: string): string {
  const lower = text.toLowerCase();
  // Détection des grandes enseignes et commerces de proximité en arabe, français ou anglais
  if (lower.includes('مونوبري') || lower.includes('monoprix')) return 'Monoprix';
  if (lower.includes('كارفور') || lower.includes('carrefour')) return 'Carrefour';
  if (lower.includes('مغازة') || lower.includes('magasin')) return 'Magasin Général';
  if (lower.includes('صيدلية') || lower.includes('pharmacie') || lower.includes('pharmacy')) return 'Pharmacie';
  if (lower.includes('عطار') || lower.includes('epicerie') || lower.includes('grocery')) return 'Épicerie du quartier';
  if (lower.includes('سوق') || lower.includes('marche') || lower.includes('market')) return 'Marché central';
  const mentionedStore = text.match(
    /(?:chez|au magasin|at|from|from the shop|in|dans|في|من|عند)\s+([^\s,.;!?]+(?:\s+[^\s,.;!?]+){0,2})/iu
  )?.[1]
    ?.replace(/\s+(?:pour|for|à|a|at|with|بـ?)\s+.*$/iu, '')
    .trim();
  if (mentionedStore) {
    return mentionedStore
      .split(/\s+/)
      .map((part) => part.charAt(0).toLocaleUpperCase() + part.slice(1))
      .join(' ');
  }
  // Libellé générique si aucun magasin n'a été mentionné
  return 'Commerce';
}

/**
 * MISSION DE LA FONCTION : extractPurchaseName
 * Extrait le nom exact de l'article ou de l'achat à partir de la phrase dictée ou saisie,
 * en éliminant les verbes d'action, le montant et le lieu, et en le formatant dans la langue appropriée.
 * Assure que le libellé contient le véritable nom du produit (ex: "Lait et pain", "Milk and bread", "حليب وخبز").
 */
export function extractPurchaseName(
  text: string,
  lang: 'ar' | 'fr' | 'en',
  matchedAmountText?: string,
  matchedStore?: string
): string {
  if (!text || !text.trim()) return '';

  let cleaned = normalizeDigits(text.trim());

  // Retire la quantité physique (« deux kilos », « 2 kg », « زوز كيلو ») du nom du produit.
  cleaned = removePurchaseQuantity(cleaned);

  // 1. Suppression du montant textuel détecté s'il est fourni
  if (matchedAmountText && matchedAmountText.trim()) {
    cleaned = removeMatchedPhrase(cleaned, normalizeDigits(matchedAmountText));
  }

  // Suppression des devises et chiffres résiduels (ex: "pour 45 dinars", "b- 2 dinars", "20 DT", etc.)
  cleaned = cleaned
    .replace(/(?:pour|à|a|de|for|at|b-|بـ\s*|ب\s+)\s*\d+(?:[.,]\d+)?\s*(?:dinars?|دنانير|دينار|د\.ت|dt|tnd)?/gi, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:dinars?|دنانير|دينار|د\.ت|dt|tnd)\b/gi, ' ')
    .replace(/\b(?:ألفين|الفين|زوز|آلاف|الاف)\b/gi, ' ');
  // Retire la préposition de prix devenue orpheline après avoir extrait le montant.
  cleaned = cleaned.replace(/\s+(?:pour|for|por|para|per|für|à|a|at|بـ?|ب|b)\s*[،,.;!?؛]*\s*$/iu, ' ');

  // 2. Suppression des magasins connus s'ils apparaissent
  if (matchedStore && matchedStore !== 'Commerce') {
    const storeRegex = new RegExp(`(?:chez|au|at|from|dans|من|في)?\\s*${matchedStore}`, 'gi');
    cleaned = cleaned.replace(storeRegex, ' ');
  }
  cleaned = cleaned
    .replace(/(?:chez|au|at|from|من|في)\s*(?:monoprix|carrefour|magasin|supermarché|supermarket|epicerie|épicerie|boucher|boulangerie|pharmacie|pharmacy|مونوبري|كارفور|عطار|سوق|مرشي)/gi, ' ');

  // 3. Suppression des marqueurs temporels (hier, today, البارح...)
  cleaned = cleaned.replace(/\b(?:hier|avant-hier|aujourd'hui|ce matin|yesterday|today|this morning|البارح|اليوم|أول البارح)\b/gi, ' ');

  cleaned = cleaned.replace(
    /(^|\s)(?:(?:ho|he|ich|i)\s+)?(?:compr(?:é|e|ei|ado|amos|ar)|comprato|acquistato|kauft(?:e|en|et)|kaufe|kaufte|gekauft)(?=$|[\s,.;!?])/giu,
    '$1'
  );

  if (lang === 'ar') {
    // Suppression des verbes et formules d'achat en arabe
    cleaned = cleaned
      .replace(/(^|[\s،,])(?:شريت|شرينا|اشتريت|شراء|خديت|مديت|قضيت)(?=$|[\s،,])/gu, '$1')
      .replace(/\s+(?:بـ?|ب)\s*[،,.;!?؛]*\s*$/gu, ' ')
      .replace(/^[\s،,و\-_]+/g, '')
      .replace(/[\s،,و\-_]+$/g, '')
      .trim();

    return cleaned || 'شراء منتج';
  }

  if (lang === 'en') {
    // Suppression des verbes d'achat en anglais
    cleaned = cleaned
      .replace(/\b(?:i\s+have\s+bought|i\s+bought|i\s+purchased|i\s+got|bought|purchased|purchase\s+of|purchase|buy|got)\b/gi, ' ')
      .replace(/^\s*(?:some|a|an|the|of)\s+/gi, '')
      .replace(/^[\s,.\-_]+/g, '')
      .replace(/[\s,.\-_]+$/g, '')
      .trim();

    if (!cleaned) return 'Purchase';
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  // Par défaut : Français
  cleaned = cleaned
    .replace(/j['’]ai\s+acheté/gi, ' ')
    .replace(/\b(?:j'ai\s+acheté|j'ai\s+achete|j\s+ai\s+acheté|j\s+ai\s+achete|j'ai\s+pris|achat\s+de|achat\s+d'|achat|acheté|achete|acheter|j'ai\s+payé|j'ai\s+paye|payé|paye|pris)\b/gi, ' ')
    .replace(/^\s*(?:du|de\s+la|des|de|d'|d’|un|une|le|la|les)\s+/gi, '')
    .replace(/^[\s,.\-_]+/g, '')
    .replace(/[\s,.\-_]+$/g, '')
    .trim();

  if (!cleaned) return 'Achat de produit';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * MISSION DE LA FONCTION : extractExpenseName
 *   Extrait le libellé propre d'une dépense directe (ex: facture, transport, soin)
 *   en retirant le montant et les verbes de paiement selon la langue détectée.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Pré-remplit le titre de la dépense dans le formulaire de confirmation vocale.
 */
export function extractExpenseName(
  text: string,
  lang: 'ar' | 'fr' | 'en',
  matchedAmountText?: string,
  defaultName?: string
): string {
  // Si la phrase est vide, bascule sur le nom de catégorie ou "Dépense"
  if (!text || !text.trim()) return defaultName || 'Dépense';
  let cleaned = normalizeDigits(text.trim());
  // Retire le fragment numérique déjà extrait
  if (matchedAmountText && matchedAmountText.trim()) {
    cleaned = removeMatchedPhrase(cleaned, normalizeDigits(matchedAmountText));
  }
  // Supprime les montants et unités monétaires résiduels
  cleaned = cleaned
    .replace(/(?:pour|à|a|de|for|at|b-|بـ\s*|ب\s+)\s*\d+(?:[.,]\d+)?\s*(?:dinars?|دنانير|دينار|د\.ت|dt|tnd)?/gi, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:dinars?|دنانير|دينار|د\.ت|dt|tnd)\b/gi, ' ');

  // Nettoyage spécifique pour l'arabe (verbes دفعت / خلصت / قصيت)
  if (lang === 'ar') {
    cleaned = cleaned.replace(/\b(?:دفعت|خلصت|قصيت)\b/g, ' ').trim();
    return cleaned || defaultName || 'دفع مصاريف';
  }
  // Nettoyage spécifique pour l'anglais
  if (lang === 'en') {
    cleaned = cleaned
      .replace(/\b(?:i\s+paid|i\s+spent|paid|spent|pay)\b/gi, ' ')
      .replace(/^\s*(?:the|a|an|for)\s+/gi, '')
      .trim();
    if (!cleaned) return defaultName || 'Expense';
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  // Nettoyage par défaut pour le français
  cleaned = cleaned
    .replace(/\b(?:j'ai\s+payé|j'ai\s+paye|j'ai\s+reglé|j'ai\s+regle|payé|paye|reglé|regle)\b/gi, ' ')
    .replace(/^\s*(?:la|le|les|l'|un|une|de|du|des)\s+/gi, '')
    .trim();
  if (!cleaned) return defaultName || 'Dépense';
  // Met la première lettre en majuscule pour un rendu soigné
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Normalise l'orthographe arabe (hamzas et finales) pour comparer des prénoms avec tolérance.
 */
function normalizeArabicName(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

const COMMON_NAME_EQUIVALENTS: Array<[string[], string[]]> = [
  [['youssef', 'yousef', 'yousuf', 'joseph'], ['يوسف']],
  [['yassine', 'yacine', 'yasin'], ['ياسين']],
  [['salma'], ['سلمى', 'سلمه', 'سلما']],
  [['ahmed', 'ahmad'], ['أحمد', 'احمد']],
  [['mohamed', 'mohammed', 'muhammad'], ['محمد']],
  [['adam'], ['آدم', 'ادم']],
  [['sarah', 'sara'], ['سارة', 'ساره']],
  [['mariem', 'meriem', 'maryem', 'mariam'], ['مريم']],
  [['yasmine', 'yasmin'], ['ياسمين']],
  [['amine', 'amin'], ['أمين', 'امين']],
  [['omar', 'oumar'], ['عمر']],
  [['ali'], ['علي']],
  [['nour'], ['نور']],
  [['lina'], ['لينا']],
  [['mehdi', 'mahdi'], ['مهدي']],
  [['rayen', 'rayan', 'rayane'], ['ريان']],
  [['malek', 'malak'], ['مالك', 'ملاك']],
  [['aziz'], ['عزيز']],
  [['karim'], ['كريم']],
  [['ines'], ['إيناس', 'ايناس']],
  [['rania'], ['رانيا']],
  [['eyad', 'iyad'], ['إياد', 'اياد']],
  [['eya', 'aya'], ['آية', 'ايه', 'ايا']],
  [['sami'], ['سامي']],
  [['khalil'], ['خليل']],
];

/**
 * Vérifie si le prénom d'un enfant (en alphabet latin ou arabe) correspond au texte dicté,
 * y compris avec préposition arabe (« ليوسف ») ou équivalence bilingue (« Youssef » <-> « يوسف »).
 */
function childMatchesSpokenText(childName: string, combinedText: string): boolean {
  const firstRaw = (childName || '').trim().split(/\s+/)[0] || '';
  if (!firstRaw) return false;
  const firstLower = firstRaw.toLowerCase();
  const normalizedCombined = normalizeArabicName(combinedText.toLowerCase());

  if (normalizedCombined.includes(firstLower)) return true;

  const firstAr = normalizeArabicName(firstLower);
  if (normalizedCombined.includes(firstAr) || normalizedCombined.includes(`ل${firstAr}`)) {
    return true;
  }

  for (const [latVariants, arVariants] of COMMON_NAME_EQUIVALENTS) {
    const matchesChildLat = latVariants.includes(firstLower);
    const matchesChildAr = arVariants.some((a) => normalizeArabicName(a) === firstAr);
    if (!matchesChildLat && !matchesChildAr) continue;

    for (const lat of latVariants) {
      if (normalizedCombined.includes(lat)) return true;
    }
    for (const ar of arVariants) {
      const nAr = normalizeArabicName(ar);
      if (normalizedCombined.includes(nAr) || normalizedCombined.includes(`ل${nAr}`)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * MISSION PRINCIPALE DU MODULE : parseVoiceInput
 * Analyse la phrase (voix ou saisie libre) et retourne un objet structuré et modifiable.
 *
 * RÈGLES DE CLASSEMENT :
 * - Détection automatique de la langue (Arabe/Derja, Français, Anglais).
 * - Retranscription de la phrase dans les lettres de la langue parlée.
 * - Détection et sélection automatique du type 'purchase' (Achat) pour tout achat/produit.
 * - Extraction du nom exact de l'achat dans son libellé (Ex: "Lait et pain", "حليب وخبز").
 * - Compte Parent :
 *   « J'ai donné 20 DT à mon enfant Youssef » -> don à Youssef (reconnaissance du prénom).
 *   « J'ai donné 20 DT à mon enfant » (sans prénom) -> si 1 enfant, auto-sélection ; si plusieurs, demande le choix.
 * - Dons & Charité :
 *   « J'ai donné 10 DT pour la zakat » / « تبرعت بـ 20 دينار » -> transaction de type donation.
 * - Compte Utilisateur normal :
 *   « J'ai donné 20 DT à mon enfant » -> dépense en catégorie Enfant (pas de don).
 * - Autres phrases -> classement par mots-clés (avec mention « à confirmer » si incertitude).
 */
export function parseVoiceInput(
  rawText: string,
  categories: Category[],
  children: User[] = [],
  isParentAccount: boolean = false
): ParsedVoiceTransaction & { hasAmount: boolean } {
  const normalizedInput = normalizeDigits(rawText);
  // 1. Détection de la langue de saisie (Français, Arabe ou Anglais)
  const lang = detectLanguage(normalizedInput);

  // 2. Retranscription dans les lettres de cette langue :
  // Si Arabe ou Derja tunisienne : retranscription normalisée en lettres arabes sans corrompre les nombres
  // Si Français ou Anglais : conservation intégrale de l'alphabet latin de la langue parlée
  const formattedTranscript = lang === 'ar' ? toArabicScript(normalizedInput) : normalizedInput.trim();
  const lowerCombined = `${normalizedInput} ${formattedTranscript}`.toLowerCase();

  // 3. Détection d'un don de bienfaisance / charité (type 'donation')
  const isCharityDonation =
    lowerCombined.includes('تبرع') ||
    lowerCombined.includes('تبرعت') ||
    lowerCombined.includes('صدقة') ||
    lowerCombined.includes('صدقه') ||
    lowerCombined.includes('زكاة') ||
    lowerCombined.includes('زكاه') ||
    lowerCombined.includes('إعانة') ||
    lowerCombined.includes('اعانة') ||
    lowerCombined.includes('charité') ||
    lowerCombined.includes('charite') ||
    lowerCombined.includes('charity') ||
    lowerCombined.includes('donate') ||
    lowerCombined.includes('donated') ||
    lowerCombined.includes('aumone') ||
    lowerCombined.includes('aumône') ||
    (/\bdon\b/i.test(lowerCombined) && !lowerCombined.includes('donné') && !lowerCombined.includes('donne'));

  // 4. Détection de mention d'un don à un enfant ("donné", "alloué", "مصروف", "أعطيت", "ولدي", "بنتي", "gave", "allowance")
  const mentionsChildDonation =
    !isCharityDonation &&
    (lowerCombined.includes('donné') ||
      lowerCombined.includes('donne') ||
      lowerCombined.includes('alloué') ||
      lowerCombined.includes('alloue') ||
      lowerCombined.includes('أعطيت') ||
      lowerCombined.includes('اعطيت') ||
      lowerCombined.includes('مديت') ||
      lowerCombined.includes('مصروف') ||
      lowerCombined.includes('argent de poche') ||
      lowerCombined.includes('allowance') ||
      lowerCombined.includes('pocket money') ||
      lowerCombined.includes('gave') ||
      lowerCombined.includes('ولدي') ||
      lowerCombined.includes('بنتي') ||
      lowerCombined.includes('enfant'));

  // Recherche explicite d'un enfant par son prénom (latin, arabe, préfixé « لـ » ou équivalent bilingue)
  let matchedChild: User | undefined;
  for (const ch of children) {
    const childName = typeof ch.name === 'string' ? ch.name : String(ch.name || '');
    if (childMatchesSpokenText(childName, lowerCombined)) {
      matchedChild = ch;
      break;
    }
  }

  // 5. Détermination du type d'opération selon le compte et le sens
  let type: 'purchase' | 'expense' | 'allocation' | 'donation' = 'expense';
  let needsChildSelection = false;

  if (isCharityDonation) {
    // CAS DON CARITATIF / BIENFAISANCE
    type = 'donation';
    needsChildSelection = false;
  } else if (isParentAccount && mentionsChildDonation) {
    // CAS PARENT : Gestion des allocations familiales
    if (matchedChild) {
      // Prénom d'enfant reconnu explicitement dans la phrase
      type = 'allocation';
      needsChildSelection = false;
    } else if (children.length === 1) {
      // Un seul enfant rattaché au foyer : sélection automatique
      matchedChild = children[0];
      type = 'allocation';
      needsChildSelection = false;
    } else if (children.length > 1) {
      // Plusieurs enfants sans prénom précisé : l'écran demandera de choisir l'enfant
      type = 'allocation';
      needsChildSelection = true;
      matchedChild = undefined;
    } else {
      // Parent sans enfant enregistré : bascule sur une dépense classique
      type = 'expense';
      needsChildSelection = false;
    }
  } else if (!isParentAccount && mentionsChildDonation) {
    // Compte utilisateur standard (sans gestion familiale) : reste une dépense ordinaire
    type = 'expense';
    needsChildSelection = false;
  } else {
    // Vérification explicite des verbes et mots d'achat dans les 3 langues (FR, AR, EN)
    const isExplicitPurchase =
      // Verbes en Arabe / Derja
      lowerCombined.includes('شريت') ||
      lowerCombined.includes('شرينا') ||
      lowerCombined.includes('اشتريت') ||
      lowerCombined.includes('شراء') ||
      lowerCombined.includes('قضيت') ||
      lowerCombined.includes('قضية') ||
      lowerCombined.includes('خديت') ||
      // Verbes en Français
      lowerCombined.includes('acheté') ||
      lowerCombined.includes('achete') ||
      lowerCombined.includes('acheter') ||
      lowerCombined.includes('achat') ||
      lowerCombined.includes('achats') ||
      lowerCombined.includes('courses') ||
      lowerCombined.includes("j'ai pris") ||
      // Verbes en Anglais
      lowerCombined.includes('bought') ||
      lowerCombined.includes('buy') ||
      lowerCombined.includes('purchased') ||
      lowerCombined.includes('purchase') ||
      lowerCombined.includes('shopping') ||
      lowerCombined.includes('groceries');

    type = isExplicitPurchase ? 'purchase' : 'expense';
  }

  // 6. Extraction du montant en Dinars Tunisiens
  const amountResult = extractAmount(formattedTranscript || rawText);
  const { amount, hasAmount } = amountResult;

  // 7. Classification de la catégorie via le module centralisé
  const isAllocationOp = type === 'allocation' || mentionsChildDonation;
  const matchResult = matchCategoryFromText(formattedTranscript || rawText, categories, isAllocationOp);

  // Si type donation, priorité à la catégorie Dons / Charité
  let finalCategory = matchResult.category;
  if (type === 'donation') {
    const donationCat = categories.find(
      (c) => {
        const cName = typeof c.name === 'string' ? c.name : String(c.name || '');
        const cLower = cName.toLowerCase();
        return (
          cLower.includes('don') ||
          cLower.includes('charit') ||
          cName.includes('تبرع') ||
          cName.includes('صدق')
        );
      }
    );
    if (donationCat) {
      finalCategory = donationCat;
    }
  }

  // Repli sur la première catégorie disponible si aucun appariement n'a abouti
  if (!finalCategory) {
    finalCategory = categories[0];
  }

  // Si la catégorie reconnue est de type 'product' (ex: Alimentation, Vêtements) et qu'il ne s'agit pas d'une facture/service,
  // s'assurer que le type d'achat 'purchase' est sélectionné
  if (
    type === 'expense' &&
    finalCategory &&
    finalCategory.kind === 'product' &&
    !lowerCombined.includes('facture') &&
    !lowerCombined.includes('bill') &&
    !lowerCombined.includes('فاتورة') &&
    !lowerCombined.includes('steg') &&
    !lowerCombined.includes('sonede') &&
    !lowerCombined.includes('transport') &&
    !lowerCombined.includes('taxi')
  ) {
    type = 'purchase';
  }

  // Indique à l'UI si un badge « à confirmer » doit être affiché sur la catégorie devinée
  const isUncertain = matchResult.isUncertain;

  // 8. Extraction du magasin et des détails pour un achat
  const store = type === 'purchase' ? extractStore(formattedTranscript) : undefined;
  const purchaseQuantity = type === 'purchase' ? extractPurchaseQuantity(formattedTranscript) : undefined;
  const quantity = purchaseQuantity?.quantity;
  const unit = purchaseQuantity?.unit;

  // 9. Libellé de la transaction : le nom de l'achat doit obligatoirement être écrit dans son libellé
  let label = formattedTranscript || rawText;
  if (type === 'allocation') {
    // Libellé localisé pour une allocation d'argent de poche
    if (matchedChild) {
      label = lang === 'ar' ? `مصروف إلى ${matchedChild.name}` : lang === 'en' ? `Allowance to ${matchedChild.name}` : `Allocation à ${matchedChild.name}`;
    } else {
      label = lang === 'ar' ? 'مصروف للأبناء' : lang === 'en' ? 'Allowance for child' : 'Allocation pour enfant';
    }
  } else if (type === 'donation') {
    // Libellé localisé pour un don caritatif
    label = lang === 'ar' ? 'تبرع وصدقة' : lang === 'en' ? 'Donation & Charity' : 'Don & Charité';
  } else if (type === 'purchase') {
    // EXTRACTION PRÉCISE DU NOM DE L'ACHAT DANS LE LIBELLÉ
    const purchaseName = extractPurchaseName(formattedTranscript, lang, amountResult.matchedText, store);
    label = purchaseName;
  } else if (type === 'expense') {
    // Extraction nettoyée du titre de la dépense directe
    const expenseName = extractExpenseName(formattedTranscript, lang, amountResult.matchedText, finalCategory?.name);
    label = expenseName;
  }

  // 10. Date de la transaction (support de "hier" / "yesterday" / "البارح")
  const dateObj = new Date();
  if (lowerCombined.includes('avant-hier') || lowerCombined.includes('أول البارح') || lowerCombined.includes('day before yesterday')) {
    dateObj.setDate(dateObj.getDate() - 2);
  } else if (lowerCombined.includes('hier') || lowerCombined.includes('البارح') || lowerCombined.includes('yesterday')) {
    dateObj.setDate(dateObj.getDate() - 1);
  }
  // Format ISO YYYY-MM-DD attendu par la base SQLite et les champs de date
  const dateStr = dateObj.toISOString().slice(0, 10);

  // Objet complet pré-remplissant la modale de validation vocale affichée à l'écran
  return {
    type,
    title: label,
    label,
    amount,
    hasAmount,
    categoryId: finalCategory?.id || 'cat-autres',
    categoryName: finalCategory?.name || 'Autres',
    childId: matchedChild?.id,
    childName: matchedChild?.name,
    recipientChildId: matchedChild?.id,
    recipientName: matchedChild?.name,
    date: dateStr,
    store,
    quantity,
    unit,
    confidence: matchResult.confidence,
    isUncertainCategory: isUncertain,
    needsChildSelection,
    rawText: formattedTranscript || rawText,
    detectedLanguage: lang,
  };
}
