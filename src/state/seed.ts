/**
 * FICHIER : src/state/seed.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-061
 * MODULE : Données Initiales et Script d'Amorçage de la Base SQLite (Seed)
 *
 * MISSION DU FICHIER :
 * Construire un instantané initial complet et cohérent de la base `DB` lorsque
 * l'application démarre sur un stockage vierge (ni SQLite ni AsyncStorage peuplés).
 *
 * DANS QUOI IL AIDE :
 * - Fournit un jeu de secours déterministe appelé par `StoreProvider` (`store.tsx`)
 *   si `loadDBFromSQLite()` et `AsyncStorage` ne contiennent encore aucun utilisateur.
 * - Définit les 16 catégories budgétaires standard (produits vs dépenses), les clés de
 *   répartition par défaut (total 100 %) et les seuils du moteur de gamification.
 * - Prépare 3 comptes de démonstration sécurisés (`admin@gmail.com`, `user@gmail.com`,
 *   `ines.benali@gmail.com`) prêts pour la connexion immédiate.
 *
 * IMPACT SUR L'INTERFACE :
 * - À l'écran de connexion (`/login`), rend immédiatement utilisables les 3 comptes de test.
 * - À l'onboarding (`/onboarding`) et dans l'allocation budgétaire (`/allocation-budget`),
 *   fournit la liste des 16 catégories de départ et les pourcentages pré-remplis.
 * - Sur l'accueil et les onglets, affiche volontairement un tableau de bord vierge
 *   (principe « Zéro donnée en dur ») tant que l'utilisateur n'a pas saisi son budget.
 * - Sur l'écran Récompenses (`/points`), affiche les barèmes : 100 pts/période, bonus +50
 *   toutes les 3 périodes, badge Saver à 300 pts et Expert à 1000 pts.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 * - `@/utils/security` (`hashPassword`) : hachage SHA-256 salé des mots de passe initiaux.
 * - `@/utils/format` (`addDays`, `pad`, `todayISO`) : utilitaires de dates ISO et formatage.
 * - `./types` : interfaces TypeScript garantissant la conformité du `DB` retourné.
 *
 * RÔLE DU MODULE :
 * Génère le jeu de données initial inséré dans SQLite lors du tout premier démarrage de l'application :
 * 1. 16 Catégories budgétaires de référence réparties entre Produits physiques et Dépenses directes,
 *    avec une clé de répartition par défaut dont la somme fait exactement 100 %.
 * 2. Comptes de démonstration avec hachage cryptographique SHA-256 :
 *    - Parent (famille) : `admin@gmail.com` / mot de passe : `Admin2026` (rôle `'parent'`, `familyName: 'Famille Ben Ali'`).
 *    - Utilisateur standard : `user@gmail.com` / mot de passe : `Masrouf2026` (rôle `'user'`).
 *    - Utilisatrice standard : `ines.benali@gmail.com` / mot de passe : `Masrouf2026` (rôle `'user'`).
 * 3. Principe « Zéro donnée en dur » : aucun budget, produit, achat ni dépense pré-rempli (`[]`).
 * 4. Barèmes de gamification : 100 points par période réussie, bonus de 50 points toutes les 3 périodes, paliers Économe à 300 et Expert à 1000.
 */

// Utilitaire de hachage cryptographique SHA-256 avec sel : chiffre les mots de passe des comptes de démo
// avant stockage afin que l'écran de connexion (/login) puisse vérifier les identifiants sans mot de passe en clair.
import { hashPassword } from '@/utils/security';
// Utilitaires de dates et formatage : `todayISO` fixe la date d'inscription (`createdAt`) des profils générés,
// `pad` formate mois/jours sur 2 chiffres dans `monthRange`, et `addDays` reste disponible pour des plages relatives.
import { addDays, pad, todayISO } from '@/utils/format';
// Types métier TypeScript : garantissent que la structure retournée par `buildSeed()` correspond exactement
// à ce qu'attendent le Store React, SQLite et tous les écrans (accueil, catégories, budget, points).
import type {
  Budget,
  Category,
  DB,
  Expense,
  Product,
  Purchase,
  Role,
  User,
} from './types';

/**
 * Catalogue initial des 16 catégories de base avec identifiant, nom anglais, nature et pourcentage par défaut (Total = 100%).
 * IMPACT SUR L'INTERFACE :
 * Affiché dans les sélecteurs de catégories (onboarding, ajout de dépense/achat, gestion des catégories)
 * et utilisé pour pré-répartir automatiquement le montant saisi lors de la création d'un budget.
 */
const CATS: [string, string, 'product' | 'expense', number][] = [
  ['food', 'Food', 'product', 33],
  ['clothing', 'Clothing and shoes', 'product', 4],
  ['personal-care', 'Personal care', 'product', 4],
  ['home', 'Home and equipment', 'product', 5],
  ['computer', 'Computer equipment', 'product', 3],
  ['health', 'Health and medicines', 'product', 5],
  ['transport', 'Transport', 'expense', 10],
  ['bills', 'Bills', 'expense', 14],
  ['education', 'Education', 'expense', 4],
  ['entertainment', 'Entertainment', 'expense', 5],
  ['children', 'Enfant', 'expense', 3],
  ['family', 'Family support', 'expense', 3],
  ['savings', 'Savings', 'expense', 4],
  ['donations', 'Donations', 'expense', 1],
  ['bank-fees', 'Bank fees', 'expense', 1],
  ['other', 'Other', 'expense', 1],
];

/**
 * Calcule dynamiquement les dates de début et fin d'un mois avec un décalage relatif (offset).
 * Utile pour déterminer les bornes ISO (`YYYY-MM-DD`) d'un mois passé ou courant en UTC.
 * @param offset 0 pour le mois en cours, -1 pour le mois précédent, -2 pour l'avant-dernier mois
 */
function monthRange(offset: number) {
  // Date système courante
  const now = new Date();
  // Premier jour du mois ciblé en UTC
  const first = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, 1));
  // Dernier jour du mois ciblé (jour 0 du mois suivant) en UTC
  const last = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset + 1, 0));
  // Formateur interne produisant une chaîne YYYY-MM-DD
  const f = (d: Date) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return { start: f(first), end: f(last) };
}

/**
 * Génère le jeu de données initial complet sous forme d'objet structuré `DB`.
 * Appelée en filet de sécurité par `StoreProvider` (`store.tsx`) si aucune donnée
 * utilisateur n'a encore été trouvée dans SQLite ni AsyncStorage.
 *
 * IMPACT SUR L'INTERFACE :
 * Initialise un environnement prêt à l'emploi : l'écran de connexion accepte les comptes
 * de démonstration, la session démarre déconnectée (`sessionUserId: null`), et les écrans
 * de budget/transactions démarrent vides jusqu'aux premières saisies utilisateur.
 */
export async function buildSeed(): Promise<DB> {
  // Date du jour ISO utilisée comme date de création des comptes initiaux
  const today = todayISO();
  // Génération des 16 entités catégories actives affichées dans les grilles et sélecteurs
  const categories: Category[] = CATS.map(([id, name, kind]) => ({
    id,
    name,
    kind,
    active: true,
  }));
  // Clés de répartition budgétaire par défaut (affichées pour pré-remplir les enveloppes à la création d'un budget)
  const defaultPercentages = Object.fromEntries(
    CATS.map(([id, , , p]) => [id, p])
  );

  /**
   * Fabrique un compte utilisateur complet avec mot de passe haché par SHA-256.
   * Prépare les drapeaux qui pilotent la navigation post-connexion (onboarding, changement de mot de passe).
   */
  const mk = async (
    id: string,
    name: string,
    email: string,
    pw: string,
    role: Role,
    active = true,
    extra: Partial<User> = {}
  ): Promise<User> => ({
    id,
    name,
    email,
    passwordHash: await hashPassword(pw),
    role,
    active: true, // Aucun compte n'est jamais suspendu
    mustChangePassword: false,
    onboarded: role === 'parent' || role === 'admin',
    categoryIds: [],
    celebratedBudgetIds: [],
    createdAt: today,
    ...extra,
  });

  // Profils de test essentiels pour la connexion au format strict Gmail (name@gmail.com)
  // 1. Profil Parent (admin@gmail.com / Admin2026) -> ouvre l'Espace Famille Parent avec la cellule "Famille Ben Ali"
  const admin = await mk('u-admin', 'Parent / Administrateur', 'admin@gmail.com', 'Admin2026', 'parent', true, {
    accountType: 'family',
    familyName: 'Famille Ben Ali',
    onboarded: true,
  });

  // 2. Profil Utilisateur Standard (user@gmail.com / Masrouf2026) -> ouvre directement l'accueil personnel avec 5 catégories actives
  const user = await mk('u-user', 'Utilisateur Test', 'user@gmail.com', 'Masrouf2026', 'user', true, {
    onboarded: true,
    categoryIds: ['food', 'transport', 'bills', 'entertainment', 'savings'],
  });

  // 3. Profil Utilisateur Ines Ben Ali (ines.benali@gmail.com / Masrouf2026) -> profil personnel de démonstration prêt à l'emploi
  const ines = await mk(
    'u-ines',
    'Ines Ben Ali',
    'ines.benali@gmail.com',
    'Masrouf2026',
    'user',
    true,
    {
      onboarded: true,
      categoryIds: ['food', 'transport', 'bills', 'entertainment', 'savings'],
    }
  );

  // Liste de tous les comptes pré-créés pour les tests de connexion
  const users: User[] = [admin, user, ines];

  // ============================================================
  // MISSION ARCHITECTURALE : ZÉRO DONNÉE EN DUR
  // RÔLE : Aucune donnée pré-remplie (aucun budget, aucun produit, aucun achat,
  //        aucune dépense). L'utilisateur teste l'application avec ses propres saisies.
  // ============================================================
  const budgets: Budget[] = [];
  const products: Product[] = [];
  const purchases: Purchase[] = [];
  const expenses: Expense[] = [];

  return {
    // Comptes utilisateurs de départ pré-hachés pour les tests et l'administration
    users,
    // Référentiel complet des 16 catégories financières
    categories,
    // Typologies de catégories : produits physiques avec prix unitaire vs dépenses forfaitaires
    categoryTypes: [
      {
        kind: 'product',
        label: 'Products',
        description: 'Items you buy and follow by unit price.',
      },
      {
        kind: 'expense',
        label: 'Expenses',
        description: 'Everyday spending with no product attached.',
      },
    ],
    // Clé de répartition budgétaire indicative par défaut
    defaultPercentages,
    // Règles de calcul des points et des badges de gamification
    pointsRules: {
      periodReward: 100,
      streakLength: 3,
      streakBonus: 50,
      saverAt: 300,
      expertAt: 1000,
    },
    // Paramètres système autorisant la création de nouveaux comptes
    settings: { allowRegistration: true },
    // Liste des budgets initialisée vide (respect de la règle ZÉRO donnée en dur)
    budgets,
    // Catalogue de produits initialisé vide
    products,
    // Historique des achats initialisé vide
    purchases,
    // Historique des dépenses initialisé vide
    expenses,
    // Centre de notifications initialisé vierge
    notifications: [],
    // Aucun utilisateur connecté par défaut au premier lancement
    sessionUserId: null,
    // Système familial initialisé vide : aucune réserve, allocation ni budget familial pré-créé avant l'action du parent
    familyFunds: [],
    allocations: [],
    familyBudgets: [],
  };
}
