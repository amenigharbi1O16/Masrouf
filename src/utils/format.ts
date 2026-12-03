// ============================================================
// FICHIER : src/utils/format.ts
// RÔLE    : Fonctions utilitaires de formatage des nombres,
//           des devises en dinars tunisiens (DT, 3 décimales),
//           des dates ISO et calculs d'intervalles calendaires.
//
// MISSION DU FICHIER :
//   Centraliser tous les formateurs monétaires, parseurs numériques, manipulateurs
//   de dates ISO (`YYYY-MM-DD`) et libellés calendaires multilingues (`FR`, `AR`, `EN`).
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Assure une cohérence absolue de présentation des montants (millimes inclus),
//   des dates et des bornes mensuelles exactes (y compris années bissextiles)
//   dans toute l'application (store, SQLite, graphiques, formulaires, reçus).
//
// IMPACT SUR L'INTERFACE / CE QUI EST AFFICHÉ À L'ÉCRAN :
//   Formate les montants en DT (`14.500 DT`), les plages de budgets (`01–30 NOV 2026`),
//   les dates des transactions (`12 nov. 2026`), les axes de graphiques et le message
//   d'accueil selon l'heure de la journée.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - Aucun import externe : repose uniquement sur JavaScript / TypeScript standard
//     (`Date`, `Math`, `Number`, `String`, expressions régulières).
//
// CONFORMITÉ MÉTIER :
//   - Le Dinar Tunisien (DT) se divise en 1000 millimes et s'exprime
//     obligatoirement avec 3 chiffres après la virgule (ex: "1,250 DT").
//   - Toutes les dates sont stockées sous format normalisé ISO-8601 (YYYY-MM-DD).
// ============================================================

// Noms complets des 12 mois du calendrier en langue anglaise
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Abréviations officielles des mois en français (alignées sur le design de l'application)
const MONTHS_FR = [
  'Janv.',
  'Févr.',
  'Mars',
  'Avr.',
  'Mai',
  'Juin',
  'Juil.',
  'Août',
  'Sept.',
  'Oct.',
  'Nov.',
  'Déc.',
];

// Noms abrégés des mois en arabe
const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

// Noms complets des mois en français
const MONTHS_FULL_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

// Noms complets des mois en arabe
const MONTHS_FULL_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

/**
 * MISSION DE LA FONCTION : monthName
 *   Retourne le nom complet d'un mois en anglais selon son indice 0-11.
 * RÔLE DANS L'APPLICATION : Utilisé pour les en-têtes calendaires et récapitulatifs mensuels.
 * CE QUI EST AFFICHÉ À L'ÉCRAN : Le libellé complet du mois (ex: "November").
 */
// Définition de la fonction retournant le nom complet du mois
export const monthName = (i: number) => MONTHS[i];

/**
 * MISSION DE LA FONCTION : monthNameLocale
 *   Retourne le nom complet d'un mois selon la langue active (FR, AR, EN).
 *
 * DANS QUOI ELLE AIDE :
 *   Fournit les intitulés complets des mois pour les sélecteurs de période et titres mensuels.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Le nom complet localisé du mois (ex: "Novembre", "November" ou "نوفمبر").
 */
export function monthNameLocale(i: number, lang: 'fr' | 'ar' | 'en' = 'fr'): string {
  const safeIdx = Math.max(0, Math.min(11, Math.floor(Number(i)) || 0));
  if (lang === 'ar') return MONTHS_FULL_AR[safeIdx] ?? 'نوفمبر';
  if (lang === 'fr') return MONTHS_FULL_FR[safeIdx] ?? 'Novembre';
  return MONTHS[safeIdx] ?? 'November';
}

/**
 * MISSION DE LA FONCTION : monthShort
 *   Retourne l'abréviation de 3 lettres d'un mois en anglais.
 * RÔLE DANS L'APPLICATION : Formatage condensé des dates.
 * CE QUI EST AFFICHÉ À L'ÉCRAN : L'abréviation de 3 lettres (ex: "Nov").
 */
// Définition de la fonction d'abréviation du mois
export const monthShort = (i: number) => MONTHS[i].slice(0, 3);

/**
 * MISSION DE LA FONCTION : monthShortLocale
 *   Retourne le nom abrégé du mois adapté à la langue sélectionnée par l'utilisateur (FR, AR, EN).
 * RÔLE DANS L'APPLICATION : Permet d'afficher les graduations exactes de l'axe temporel sur les courbes de prix.
 * CE QUI EST AFFICHÉ À L'ÉCRAN : Des étiquettes claires sous la courbe (ex: "Août", "Sept.", "Oct.", "Nov.").
 */
// Fonction de formatage abrégé du mois localisé
export function monthShortLocale(i: number, lang: 'fr' | 'ar' | 'en' = 'fr'): string {
  // Sécurisation de l'indice de mois entre 0 et 11
  const safeIdx = Math.max(0, Math.min(11, Math.floor(Number(i)) || 0));
  // Sélection de la liste arabe si la langue est 'ar'
  if (lang === 'ar') return MONTHS_AR[safeIdx] ?? 'نوفمبر';
  // Sélection de la liste française si la langue est 'fr'
  if (lang === 'fr') return MONTHS_FR[safeIdx] ?? 'Nov.';
  // Repli sur l'anglais par défaut
  return MONTHS[safeIdx]?.slice(0, 3) ?? 'Nov';
}

/**
 * MISSION DE LA FONCTION : fmtDateLocale
 *   Formate une date ISO (YYYY-MM-DD) dans la langue active avec le mois abrégé et l'année.
 * RÔLE DANS L'APPLICATION : Affichage harmonisé des dates des tickets de caisse et passages en caisse.
 * CE QUI EST AFFICHÉ À L'ÉCRAN : "12 nov. 2026", "12 Nov 2026", ou "12 نوفمبر 2026".
 */
// Fonction de formatage d'une date ISO complète localisée
export function fmtDateLocale(iso?: string, lang: 'fr' | 'ar' | 'en' = 'fr'): string {
  // Sécurisation contre les valeurs nulles ou indéfinies
  if (!iso || typeof iso !== 'string') return '';
  // Nettoyage de l'éventuelle composante horaire
  const clean = iso.split(' ')[0] || iso;
  // Vérification de la validité du format ISO
  if (!isValidISO(clean)) return clean;
  // Décomposition de la date en composantes UTC
  const d = parseISO(clean);
  // Récupération du numéro de jour
  const jour = d.getUTCDate();
  // Récupération du nom abrégé du mois selon la langue
  const mois = monthShortLocale(d.getUTCMonth(), lang);
  // Récupération de l'année à 4 chiffres
  const annee = d.getUTCFullYear();
  // Assemblage du libellé de date
  return `${jour} ${mois ? mois.toLowerCase() : ''} ${annee}`;
}

/**
 * MISSION DE LA FONCTION : uid
 *   Génère un identifiant unique aléatoire combinant timestamp (base 36) et entropie aléatoire.
 *
 * DANS QUOI ELLE AIDE :
 *   Sert à attribuer un `id` unique lors de la création d'achats, dépenses, produits,
 *   budgets ou allocations avant leur enregistrement dans le store/SQLite.
 *
 * IMPACT SUR L'INTERFACE :
 *   Fournit des clés stables pour les listes React (`key={item.id}`) afin d'éviter
 *   les conflits d'affichage lors de l'ajout immédiat de nouveaux éléments.
 */
export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * MISSION DE LA FONCTION : dt
 *   Formate un nombre décimal en chaîne avec séparateur de milliers et décimales fixes (par défaut 3).
 *   Exemple : 1234.5 -> "1,234.500"
 *
 * DANS QUOI ELLE AIDE :
 *   Base de tout affichage monétaire tunisien conforme aux 3 décimales (millimes).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Un montant structuré avec virgules des milliers, signe moins typographique `−` si négatif
 *   et précision fixe à 3 chiffres après le point (sans le suffixe "DT").
 *
 * @param n Montant numérique.
 * @param decimals Nombre de décimales après la virgule (défaut : 3 pour DT).
 */
export function dt(n: number, decimals = 3): string {
  const safe = Number.isFinite(n) ? n : 0;
  const fixed = Math.abs(safe).toFixed(decimals);
  const [int, dec] = fixed.split('.');
  const withCommas = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${safe < 0 ? '−' : ''}${withCommas}${dec ? '.' + dec : ''}`;
}

/**
 * MISSION DE LA FONCTION : money
 *   Formate un montant en Dinars Tunisiens suivi du suffixe " DT".
 *   Exemple : 14.5 -> "14.500 DT"
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Le prix ou solde complet avec devise tunisienne sur les cartes, soldes et historiques.
 */
export const money = (n: number, decimals = 3) => `${dt(n, decimals)} DT`;

/**
 * MISSION DE LA FONCTION : formatDT
 *   Alias officiel pour le formatage standard DT (identique à `money`).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Un montant formaté suivi de `" DT"` (ex: `"25.000 DT"`).
 */
export const formatDT = (n: number, decimals = 3) => `${dt(n, decimals)} DT`;

/**
 * MISSION DE LA FONCTION : formatTND
 *   Alias officiel pour le formatage monétaire tunisien TND (identique à `money`).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Un montant formaté suivi de `" DT"` dans les écrans et rapports financiers.
 */
export const formatTND = (n: number, decimals = 3) => `${dt(n, decimals)} DT`;

/**
 * MISSION DE LA FONCTION : short
 *   Formatage compact : omet les décimales si le montant est entier (ex: 320 -> "320"),
 *   sinon conserve les 3 décimales (ex: 14.5 -> "14.500").
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Des valeurs concises sur les axes de graphiques, badges ou espaces réduits.
 */
export const short = (n: number) => (Math.round(n * 1000) % 1000 === 0 ? dt(n, 0) : dt(n, 3));

/**
 * MISSION DE LA FONCTION : toNum
 *   Convertit une chaîne de caractères saisie au clavier en nombre flottant valide.
 *   Accepte indifféremment la virgule ou le point comme séparateur décimal et ignore les espaces.
 *
 * DANS QUOI ELLE AIDE :
 *   Nettoie les saisies des champs `TextInput` numériques sur iOS/Android (claviers FR/AR/EN)
 *   avant validation ou calcul budgétaire.
 */
export function toNum(s: string): number {
  const n = parseFloat(String(s).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

/**
 * MISSION DE LA FONCTION : pad
 *   Ajoute un zéro initial si le chiffre est inférieur à 10 (ex: 4 -> "04").
 *   Aide à construire des dates ISO et des plages formatées régulières à l'écran.
 */
export const pad = (n: number) => String(n).padStart(2, '0');

/**
 * MISSION DE LA FONCTION : toISO
 *   Convertit un objet `Date` JavaScript en chaîne ISO `YYYY-MM-DD` (UTC).
 *   Aide à stocker et comparer les dates de manière uniforme sans décalage horaire.
 */
export const toISO = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/**
 * MISSION DE LA FONCTION : todayISO
 *   Retourne la date courante locale du téléphone sous le format `YYYY-MM-DD`.
 *   Aide à pré-remplir la date du jour dans les formulaires d'ajout de dépense/achat.
 */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * MISSION DE LA FONCTION : isValidISO
 *   Vérifie si une chaîne correspond strictement à une date calendaire valide au format `YYYY-MM-DD`.
 *   Aide à sécuriser les formulaires et le formatage de dates avant affichage.
 */
export function isValidISO(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
}

/**
 * MISSION DE LA FONCTION : parseISO
 *   Analyse une chaîne `YYYY-MM-DD` et renvoie l'objet `Date` correspondant en UTC.
 *   Aide à effectuer des calculs de jours ou d'affichage sans erreur de fuseau horaire.
 */
export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * MISSION DE LA FONCTION : addDays
 *   Ajoute un nombre de jours positif ou négatif à une date ISO et retourne la nouvelle date ISO.
 *   Aide à calculer des échéances, périodes glissantes ou filtres temporels.
 */
export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

/**
 * MISSION DE LA FONCTION : daysBetween
 *   Calcule le nombre de jours inclus entre deux dates ISO (`a` et `b`).
 *   Aide notamment à calculer la moyenne journalière ou le nombre de jours restants affichés.
 */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000) + 1;
}

/**
 * MISSION DE LA FONCTION : fmtDate
 *   Formate une date ISO sous une forme courte lisible en anglais (ex: "14 Nov 2026").
 *   Pour un affichage adapté à la langue de l'interface (FR/AR/EN), privilégier `fmtDateLocale`.
 */
export function fmtDate(iso: string): string {
  if (!isValidISO(iso)) return iso;
  const d = parseISO(iso);
  return `${d.getUTCDate()} ${monthShort(d.getUTCMonth())} ${d.getUTCFullYear()}`;
}

/**
 * MISSION DE LA FONCTION : fmtRange
 *   Formate une plage de dates pour les en-têtes de budget (ex: "01–30 NOV 2026").
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   La période budgétaire active en majuscules localisées dans l'en-tête du tableau de bord.
 */
export function fmtRange(start: string, end: string, lang: 'fr' | 'ar' | 'en' = 'fr'): string {
  const a = parseISO(start);
  const b = parseISO(end);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  const mon = (d: Date) => monthShortLocale(d.getUTCMonth(), lang).toUpperCase();
  if (sameMonth) return `${pad(a.getUTCDate())}–${pad(b.getUTCDate())} ${mon(b)} ${b.getUTCFullYear()}`;
  return `${pad(a.getUTCDate())} ${mon(a)} – ${pad(b.getUTCDate())} ${mon(b)} ${b.getUTCFullYear()}`;
}

/**
 * MISSION DE LA FONCTION : unitPrice
 *   Calcule le prix unitaire d'un article : prix total divisé par quantité (0 si quantité <= 0).
 *   Aide à afficher la comparaison des prix unitaires dans le catalogue et les graphiques d'évolution.
 */
export const unitPrice = (price: number, quantity: number) => (quantity > 0 ? price / quantity : 0);

/**
 * MISSION DE LA FONCTION : getExactMonthBounds
 *   Calcule rigoureusement les dates exactes de début (AAAA-MM-01) et de fin (dernier jour réel du mois)
 *   pour un mois ou une date ISO donnée.
 *   Gère parfaitement février bissextile (29 jours), les mois de 30 jours et de 31 jours.
 *
 * DANS QUOI ELLE AIDE :
 *   Sert à délimiter avec précision les périodes de budgets mensuels, la réévaluation automatique
 *   et les filtres d'historique sans jamais déborder sur le mois suivant.
 */
export function getExactMonthBounds(dateOrMonthStr?: string): {
  start: string;
  end: string;
  monthKey: string;
  year: number;
  month: number;
  lastDay: number;
} {
  let clean = dateOrMonthStr ? String(dateOrMonthStr).trim() : '';
  if (!clean || !/^\d{4}-\d{1,2}/.test(clean)) {
    clean = todayISO();
  }
  const parts = clean.split('-');
  const y = parseInt(parts[0], 10) || new Date().getFullYear();
  const m = parseInt(parts[1], 10) || 1; // 1 à 12
  const monthKey = `${y}-${pad(m)}`;
  const start = `${monthKey}-01`;
  // Dernier jour exact du mois en UTC
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const end = `${monthKey}-${pad(lastDay)}`;
  return { start, end, monthKey, year: y, month: m, lastDay };
}

/**
 * MISSION DE LA FONCTION : prevMonthISO
 *   Retourne la date de début du mois précédent au format ISO (YYYY-MM-01).
 *   Aide à naviguer d'un mois vers le précédent dans les filtres et calculs de réévaluation.
 */
export function prevMonthISO(dateOrMonthStr?: string): string {
  const bounds = getExactMonthBounds(dateOrMonthStr);
  const prevDate = new Date(Date.UTC(bounds.year, bounds.month - 2, 1));
  const y = prevDate.getUTCFullYear();
  const m = prevDate.getUTCMonth() + 1;
  return `${y}-${pad(m)}-01`;
}

/**
 * MISSION DE LA FONCTION : greeting
 *   Retourne un message d'accueil selon l'heure de la journée ('Good morning', 'Good afternoon', 'Good evening').
 *   Peut être utilisé pour saluer l'utilisateur dans les bannières d'en-tête.
 */
export function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
