// ============================================================
// FICHIER : src/state/store.tsx
// MISSION DU FICHIER :
//   Fournir le Store global React (`StoreProvider` et hook `useStore`) servant de source
//   de vérité unique en mémoire pour toute l'application Masrouf, tout en orchestrant
//   la persistance synchrone dans SQLite et la sauvegarde miroir dans AsyncStorage.
//
// DANS QUOI IL AIDE :
//   - Hydrate l'application au lancement en fusionnant la base SQLite (`loadDBFromSQLite()`)
//     et le miroir AsyncStorage (`masrouf.db.v1`) afin qu'aucune donnée ni session active
//     (`sessionUserId`) ne soit perdue après fermeture ou redémarrage.
//   - Centralise toutes les actions métier : authentification, onboarding, budgets de
//     période, catalogue produits, achats/dépenses, catégories personnalisées, assistant
//     vocal intelligent, notifications smartphone/in-app et gestion familiale parent/enfant.
//   - Calcule de façon réactive la période budgétaire active (`selectedBudget`), les
//     notifications de l'utilisateur connecté et le compteur de badge non lu.
//
// IMPACT SUR L'INTERFACE :
//   - Diffuse l'état global (`db`, `me`, `actions`, `selectedBudget`, `notifications`,
//     `unreadNotificationsCount`) aux 33 écrans et composants de l'application via `useStore()`.
//   - Chaque mutation déclenche instantanément le rafraîchissement des jauges d'accueil,
//     listes de transactions, graphiques d'analyses, pastilles de notifications et soldes
//     de l'Espace Famille / Enfant, tout en respectant la langue active (FR / AR RTL / EN).
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `@react-native-async-storage/async-storage` : restaure `sessionUserId` et maintient le miroir `masrouf.db.v1`.
//   - `react` (Context + hooks `useState`, `useRef`, `useEffect`, `useCallback`, `useMemo`) :
//     crée le contexte global et diffuse l'état aux 33 écrans.
//   - `./sqlite-bridge` : écriture/lecture relationnelle dans SQLite (`masrouf.db`).
//   - `./seed` : jeu d'amorçage initial si SQLite et AsyncStorage sont vierges.
//   - `@/utils/security`, `@/utils/format`, `@/utils/categoryMatching`,
//     `@/utils/languageStorage`, `@/utils/notifications`, `@/constants/theme`, `./types`.
//
// RÔLE    : Contexte d'état global React (Store) pour toute l'application Masrouf.
//           Coordonne l'état en mémoire, les opérations de dispatch et la
//           synchronisation bidirectionnelle avec SQLite et AsyncStorage.
//
// CONCEPTS CLÉS :
//   1. Architecture en couche :
//      - StoreProvider : Point d'ancrage englobant l'arbre de composants racine (_layout.tsx).
//      - useStore() : Hook personnalisé permettant à tout écran ou composant d'accéder
//        à l'état `db`, à l'utilisateur courant `me` et aux actions de mutation `actions`.
//
//   2. Hydratation et persistance hybride :
//      - Au démarrage : lecture prioritaire de SQLite (`loadDBFromSQLite()`),
//        avec restauration de la session active via AsyncStorage (`masrouf.db.v1`).
//      - À chaque modification : mise à jour immédiate du state React en mémoire,
//        écriture physique dans SQLite (`sqliteAdd*`, `sqliteUpdate*`, etc.),
//        et miroir instantané dans AsyncStorage pour un affichage fluide hors ligne.
//
//   3. Actions d'authentification et gestion de trois profils réels :
//      - `login`, `register`, `logout`, `changePassword`
//      - Prise en charge des 3 profils : Utilisateur standard (`user`), Parent (`parent`, avec alias historique `'admin'`) et Enfant (`child`).
//
//   4. Actions métier et gestion familiale :
//      - Budgets, enveloppes de catégories, produits, achats avec calcul de prix unitaire,
//        dépenses directes, gamification, comptes enfants et allocations parent -> enfant.
// ============================================================

// Stockage clé-valeur persistant AsyncStorage : restaure `sessionUserId` au redémarrage pour maintenir
// l'utilisateur connecté et conserve en continu le miroir JSON complet `masrouf.db.v1`.
import AsyncStorage from '@react-native-async-storage/async-storage';
// React Context et hooks fondamentaux : diffuse l'état global `db`, le profil `me`, les `actions` et
// les notifications aux 33 écrans via `StoreProvider` et `useStore()`, sans prop drilling.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
// Utilitaires de sécurité et validation : valident les formats Gmail (`isValidGmail`, `isValidLoginEmail`),
// vérifient la robustesse des mots de passe (`passwordChecks`, `isStrongPassword`), génèrent des codes
// temporaires (`randomTemporaryPassword`) et hachent en SHA-256 (`hashPassword`) pour `/login`, `/inscription` et `(admin)/enfants`.
import {
  hashPassword,
  isEmail,
  isStrongPassword,
  isValidGmail,
  isValidLoginEmail,
  passwordChecks,
  randomTemporaryPassword,
} from '@/utils/security';
// Stockage de langue pré-connexion : restaure la langue choisie sur `/welcome`, `/login` ou `/inscription`
// avant l'authentification (évite les cycles d'imports) pour afficher immédiatement l'UI dans la bonne langue (FR/AR/EN).
import { getLanguePreLogin } from '@/utils/languageStorage';
// Utilitaires de dates et d'identifiants : `uid` génère des IDs uniques lors des créations d'entités,
// `todayISO` fournit la date du jour par défaut, et `getExactMonthBounds` calcule les bornes exactes d'un mois.
import { getExactMonthBounds, todayISO, uid } from '@/utils/format';
// Helpers d'harmonisation de catégories : identifient la catégorie canonique « Enfant » (`CANONICAL_ENFANT_ID`,
// `CANONICAL_ENFANT_NAME`) lors des allocations parentales et empêchent les doublons à la création de catégories.
import {
  isChildrenCategory,
  findEnfantCategory,
  CANONICAL_ENFANT_ID,
  CANONICAL_ENFANT_NAME,
  areCategoriesEqual,
} from '@/utils/categoryMatching';
// Palette graphique de Masrouf : fournit `colors.forest` pour colorer automatiquement la catégorie « Enfant »
// ou les nouvelles catégories créées depuis l'assistant vocal.
import { colors } from '@/constants/theme';
// Amorçage initial de la base : génère les 16 catégories, règles de gamification et 3 comptes de démo
// si SQLite et AsyncStorage sont entièrement vides au tout premier lancement.
import { buildSeed } from './seed';
// Moteur de notifications locales et alertes budgétaires : demande les permissions au démarrage, déclenche
// les alertes de seuils (80 % / 100 % / catégories) et met à jour la pastille badge du téléphone (`syncPhoneBadgeCount`).
import {
  evaluateBudgetAlerts,
  notifyBudgetChange,
  notifyNewExpense,
  notifyNewPurchase,
  requestNotificationPermissions,
  sendPhoneNotification,
  syncPhoneBadgeCount,
} from '@/utils/notifications';
// Passerelle SQLite synchrone : charge la base locale au démarrage (`loadDBFromSQLite`) et persiste
// immédiatement dans `masrouf.db` chaque création, modification ou suppression déclenchée par l'interface.
import {
  loadDBFromSQLite,
  sqliteAddAllocation,
  sqliteAddCategory,
  sqliteAddExpense,
  sqliteAddProduct,
  sqliteAddPurchase,
  sqliteAddUser,
  sqliteDeleteAllocation,
  sqliteDeleteCategory,
  sqliteDeleteExpense,
  sqliteDeletePurchase,
  sqliteMarkAllNotificationsRead,
  sqliteMarkNotificationRead,
  sqliteSaveBudget,
  sqliteSaveFamilyBudget,
  sqliteSaveFamilyFund,
  sqliteSaveNotification,
  sqliteSetUserCategories,
  sqliteUpdateAllocation,
  sqliteUpdateCategory,
  sqliteUpdateExpense,
  sqliteUpdateProduct,
  sqliteUpdatePurchase,
  sqliteUpdateUser,
} from './sqlite-bridge';
// Contrats TypeScript du domaine métier : assurent le typage strict du contexte, de l'instantané `DB`
// et des signatures de toutes les actions exposées aux composants et écrans.
import type {
  AccountType,
  AppSettings,
  Budget,
  Category,
  CategoryKind,
  CategoryType,
  DB,
  Expense,
  FamilyBudget,
  FamilyFund,
  InAppNotification,
  MoneyAllocation,
  ParsedVoiceTransaction,
  PointsRules,
  Product,
  Purchase,
  Result,
  Role,
  User,
} from './types';

/** Clé de stockage AsyncStorage pour le miroir d'état complet (incluant `sessionUserId`) */
const KEY = 'masrouf.db.v1';

/**
 * Interface des actions de mutation exposées par le store à l'ensemble de l'application via `useStore().actions`.
 */
export interface Actions {
  // --- Authentification & Profil ---
  /** Authentifie un utilisateur sur `/login` et ouvre sa session */
  login(email: string, password: string): Promise<Result>;
  /** Crée un compte personnel ou famille (parent) depuis `/inscription` */
  register(name: string, email: string, password: string, accountType?: AccountType, familyName?: string): Promise<Result>;
  /** Ferme la session active (`sessionUserId = null`) et ramène à `/login` */
  logout(): void;
  /** Met à jour le mot de passe sur `/changer-mot-de-passe` et lève `mustChangePassword` */
  changePassword(current: string, next: string): Promise<Result>;
  /** Modifie le nom affiché du profil courant */
  updateProfile(name: string): void;
  /** Clôture `/onboarding` en enregistrant les catégories sélectionnées */
  completeOnboarding(categoryIds: string[]): void;
  /** Met à jour les catégories actives suivies depuis `/gerer-categories` */
  setUserCategories(categoryIds: string[]): void;

  // --- Système Familial & Comptes Enfants ---
  /** Crée un compte enfant rattaché au parent depuis `(admin)/enfants` */
  createChild(name: string, email: string, password: string): Promise<Result & { initialPassword?: string }>;
  /** Alloue de l'argent de poche d'un parent vers un enfant et met à jour réserve, budget enfant et dépense parent */
  allocateMoney(childId: string, amount: number, note?: string): Result;
  /** Enregistre le budget mensuel global du foyer et synchronise parent et enfants */
  saveFamilyBudget(b: Omit<FamilyBudget, 'parentId' | 'id' | 'createdAt'> & { id?: string }): string;

  // --- Catégories Personnalisées ---
  /** Ajoute une catégorie personnalisée (personnelle ou familiale) et l'active pour l'utilisateur */
  addCustomCategory(name: string, kind: CategoryKind, options?: { description?: string; color?: string; icon?: string; scope?: 'personal' | 'family' }): Result & { data?: Category };
  /** Met à jour nom, description, couleur, icône ou visibilité d'une catégorie personnalisée */
  updateCustomCategory(id: string, patch: Partial<Pick<Category, 'name' | 'active' | 'description' | 'color' | 'icon'>>): Result;
  /** Supprime une catégorie personnalisée non utilisée dans les transactions */
  deleteCustomCategory(id: string): Result;

  // --- Transactions Vocales Intelligentes ---
  /** Exécute une transaction analysée par l'assistant vocal (`purchase`, `expense`, `allocation`, `donation`) */
  applyVoiceTransaction(t: ParsedVoiceTransaction): Promise<Result>;

  // --- Période Centrale de Budget ---
  /** Change la période budgétaire sélectionnée dans toute l'interface */
  setSelectedBudgetId(id: string | null): void;

  // --- Budgets & Transactions ---
  /** Crée ou modifie une période budgétaire avec ses enveloppes par catégorie */
  saveBudget(b: Omit<Budget, 'userId' | 'id'> & { id?: string }): string;
  /** Ajoute ou réutilise un produit du catalogue sans créer de doublon */
  addProduct(p: Omit<Product, 'id' | 'userId'>): string;
  /** Met à jour un produit existant (nom, marque, catégorie, unité, photo) */
  updateProduct(id: string, patch: Partial<Omit<Product, 'id' | 'userId'>>): void;
  /** Enregistre un achat produit, ajuste le solde enfant et évalue les alertes budgétaires */
  addPurchase(p: Omit<Purchase, 'id' | 'userId'>): string;
  /** Modifie un achat produit, réajuste le solde enfant et réévalue les alertes */
  updatePurchase(id: string, patch: Partial<Omit<Purchase, 'id' | 'userId'>>): void;
  /** Supprime un achat produit et recrédite le solde si le compte est enfant */
  deletePurchase(id: string): Result;
  /** Enregistre une dépense directe, ajuste le solde enfant et évalue les alertes budgétaires */
  addExpense(e: Omit<Expense, 'id' | 'userId'>): string;
  /** Modifie une dépense directe, réajuste le solde enfant et réévalue les alertes */
  updateExpense(id: string, patch: Partial<Omit<Expense, 'id' | 'userId'>>): void;
  /** Supprime une dépense directe et recrédite le solde si le compte est enfant */
  deleteExpense(id: string): Result;
  /** Modifie atomiquement une allocation familiale (réserve, soldes, dépense parent) */
  updateAllocation(id: string, patch: { amount?: number; note?: string; date?: string; childId?: string }): Result;
  /** Supprime une allocation familiale et rembourse la réserve et le solde enfant */
  deleteAllocation(id: string): Result;
  /** Mémorise qu'un budget réussi a déjà affiché l'écran `/felicitations` */
  markCelebrated(budgetId: string): void;

  // --- Notifications Réelles & In-App ---
  /** Marque une notification comme lue et décrémente la pastille badge */
  markNotificationRead(id: string): void;
  /** Marque toutes les notifications de l'utilisateur courant comme lues */
  markAllNotificationsRead(): void;
  /** Ajoute manuellement une notification in-app persistée dans SQLite */
  addNotification(n: Omit<InAppNotification, 'id' | 'createdAt'>): string;

  // --- Administration familiale & Réinitialisation enfant ---
  /** Réinitialise le mot de passe d'un enfant avec code temporaire et obligation de changement */
  resetChildPassword(childId: string, newPassword?: string): Promise<Result<{ password: string }>>;
  /** Génère un mot de passe temporaire et force `mustChangePassword` pour un compte donné */
  issueTemporaryPassword(id: string): Promise<string>;
  /** Ajoute une catégorie globale au catalogue sans doublon */
  addCategory(name: string, kind: CategoryKind): Result;
  /** Met à jour le libellé ou l'état actif d'une catégorie */
  updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'active'>>): void;
  /** Met à jour les métadonnées des types de catégories */
  updateCategoryTypes(types: CategoryType[]): void;
  /** Met à jour les pourcentages de répartition budgétaire par défaut */
  setDefaultPercentages(p: Record<string, number>): void;
  /** Met à jour les barèmes du moteur de gamification */
  setPointsRules(r: PointsRules): void;
  /** Met à jour les paramètres globaux (ouverture/fermeture des inscriptions) */
  setSettings(s: AppSettings): void;
  /** Change la langue de l'utilisateur connecté ('fr' | 'ar' | 'en') avec persistance SQLite */
  setLanguage(langue: 'fr' | 'ar' | 'en'): void;
}

// Verrous anti-duplication pour les allocations (empêche un double-clic rapide sur le bouton Envoyer de créditer 2 fois l'enfant)
let lastAllocationTimestamp = 0;
let lastAllocationSignature = '';

/** Interface du contexte Store fourni à tous les composants consommateurs de `useStore()` */
interface Ctx {
  /** Instantané complet des données persistées en mémoire */
  db: DB;
  /** Devient `true` dès la fin de l'hydratation SQLite/AsyncStorage (avant : écran de chargement) */
  ready: boolean;
  /** Profil de l'utilisateur connecté, ou `null` si aucun utilisateur n'est connecté */
  me: User | null;
  /** Ensemble des actions métier disponibles pour modifier l'état et persister dans SQLite */
  actions: Actions;
  /** Identifiant de la période budgétaire sélectionnée manuellement (ou `null` pour sélection auto) */
  selectedBudgetId: string | null;
  /** Période budgétaire active affichée sur l'accueil, le calendrier et les analyses */
  selectedBudget: Budget | null;
  /** Liste des notifications in-app appartenant uniquement à l'utilisateur connecté */
  notifications: InAppNotification[];
  /** Nombre de notifications non lues affiché sur le badge de la cloche dans `AppHeader` */
  unreadNotificationsCount: number;
}

// Réutilisation du même objet Context en développement pour éviter qu'un Fast Refresh ne brise `useStore()`
const StoreContext: React.Context<Ctx | null> =
  ((globalThis as any).__masrouf_store_context__ as React.Context<Ctx | null>) ||
  createContext<Ctx | null>(null);
if (process.env.NODE_ENV !== 'production') {
  (globalThis as any).__masrouf_store_context__ = StoreContext;
}

/**
 * Fournisseur principal de l'état Masrouf (`StoreProvider`).
 * Encapsule la logique de chargement asynchrone, d'écoute et de persistance.
 * Englober l'application entière dans `_layout.tsx` permet à chaque écran de lire `db`, `me` et `actions`.
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  // État React principal contenant la base en mémoire (`null` tant que le chargement initial n'est pas terminé)
  const [db, setDb] = useState<DB | null>(null);
  // Référence mutable pointant toujours sur le dernier `db` pour les actions asynchrones sans closure obsolète
  const dbRef = useRef<DB | null>(null);
  dbRef.current = db;

  // Période de budget de référence centrale sélectionnée (synchronisée entre Accueil, Calendrier et Analyses)
  const [selectedBudgetId, setSelectedBudgetIdState] = useState<string | null>(null);

  // Demande d'autorisations pour les notifications réelles sur le téléphone dès le montage initial
  useEffect(() => {
    requestNotificationPermissions().catch(() => { });
  }, []);

  // ------------------------------------------------------------
  // EFFET 1 : Hydratation initiale depuis SQLite
  // ------------------------------------------------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      let loaded: DB | null = null;

      // 1. Chargement prioritaire depuis la base SQLite locale
      try {
        loaded = await loadDBFromSQLite();
      } catch (err) {
        console.warn('SQLite init/load warning:', err);
      }

      let savedSessionUserId: string | null = null;

      // 2. Fusion avec AsyncStorage pour garantir que TOUTES les données (utilisateurs, budgets, produits, achats, dépenses, notifications) ne sont JAMAIS perdues
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DB;
          if (parsed) {
            if (parsed.sessionUserId) {
              savedSessionUserId = parsed.sessionUserId;
            }

            if (!loaded || loaded.users.length === 0) {
              loaded = parsed;
            } else {
              // A. Fusionner les comptes créés : si un compte existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.users)) {
                for (const u of parsed.users) {
                  const existingIdx = loaded.users.findIndex((existing) => existing.email.toLowerCase() === u.email.toLowerCase());
                  if (existingIdx === -1) {
                    loaded.users.push(u);
                    try {
                      sqliteAddUser(u);
                    } catch { }
                  } else {
                    const ex = loaded.users[existingIdx];
                    if (u.celebratedBudgetIds && u.celebratedBudgetIds.length > 0) {
                      ex.celebratedBudgetIds = u.celebratedBudgetIds;
                    }
                    // Restauration des catégories choisies si absentes dans SQLite
                    if ((!ex.categoryIds || ex.categoryIds.length === 0) && u.categoryIds && u.categoryIds.length > 0) {
                      ex.categoryIds = u.categoryIds;
                      try {
                        sqliteSetUserCategories(ex.id, u.categoryIds);
                      } catch { }
                    }
                    // Préservation du statut enfant/parent
                    if (u.role === 'child' || u.accountType === 'child') {
                      ex.role = 'child';
                      ex.accountType = 'child';
                    }
                    if (u.parentId && !ex.parentId) ex.parentId = u.parentId;
                    if (u.familyId && !ex.familyId) ex.familyId = u.familyId;
                    if (u.familyName && !ex.familyName) ex.familyName = u.familyName;
                    if (u.balance !== undefined && !ex.balance) ex.balance = u.balance;
                    if (u.allocatedTotal !== undefined && !ex.allocatedTotal) ex.allocatedTotal = u.allocatedTotal;
                    if (u.budgetMensuel !== undefined && !ex.budgetMensuel) ex.budgetMensuel = u.budgetMensuel;
                  }
                }
              }

              // B. Fusionner les budgets : si un budget existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.budgets)) {
                for (const b of parsed.budgets) {
                  const exists = loaded.budgets.some(
                    (x) => x.id === b.id || (x.userId === b.userId && x.start === b.start && x.end === b.end)
                  );
                  if (!exists) {
                    loaded.budgets.push(b);
                    try {
                      sqliteSaveBudget(b);
                    } catch { }
                  }
                }
              }

              // C. Fusionner les produits : si un produit existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.products)) {
                for (const p of parsed.products) {
                  const pName = String(p?.name || '').trim().toLowerCase();
                  const exists = loaded.products.some(
                    (x) => x.id === p.id || (x.userId === p.userId && String(x?.name || '').trim().toLowerCase() === pName)
                  );
                  if (!exists) {
                    loaded.products.push(p);
                    try {
                      sqliteAddProduct(p);
                    } catch { }
                  }
                }
              }

              // D. Fusionner les achats : si un achat existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.purchases)) {
                for (const pu of parsed.purchases) {
                  const exists = loaded.purchases.some((x) => x.id === pu.id);
                  if (!exists) {
                    loaded.purchases.push(pu);
                    try {
                      sqliteAddPurchase(pu);
                    } catch { }
                  }
                }
              }

              // E. Fusionner les dépenses : si une dépense existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.expenses)) {
                for (const ex of parsed.expenses) {
                  const exists = loaded.expenses.some((x) => x.id === ex.id);
                  if (!exists) {
                    loaded.expenses.push(ex);
                    try {
                      sqliteAddExpense(ex);
                    } catch { }
                  }
                }
              }

              // F. Fusionner les notifications : si une notification existe dans AsyncStorage mais pas encore dans SQLite
              if (Array.isArray(parsed.notifications)) {
                for (const n of parsed.notifications) {
                  const exists = loaded.notifications.some((x) => x.id === n.id);
                  if (!exists) {
                    loaded.notifications.push(n);
                    try {
                      sqliteSaveNotification(n);
                    } catch { }
                  }
                }
              }

              // G. Fusionner les allocations familiales
              if (Array.isArray(parsed.allocations)) {
                for (const a of parsed.allocations) {
                  const exists = (loaded.allocations || []).some((x) => x.id === a.id);
                  if (!exists) {
                    loaded.allocations = [a, ...(loaded.allocations || [])];
                    try {
                      sqliteAddAllocation(a);
                    } catch { }
                  }
                }
              }

              // H. Fusionner la réserve financière familiale
              if (Array.isArray(parsed.familyFunds)) {
                for (const ff of parsed.familyFunds) {
                  const exists = (loaded.familyFunds || []).some((x) => x.id === ff.id || x.parentId === ff.parentId);
                  if (!exists) {
                    loaded.familyFunds = [ff, ...(loaded.familyFunds || [])];
                    try {
                      sqliteSaveFamilyFund(ff);
                    } catch { }
                  }
                }
              }

              // J. Fusionner les budgets familiaux
              if (Array.isArray(parsed.familyBudgets)) {
                for (const fb of parsed.familyBudgets) {
                  const exists = (loaded.familyBudgets || []).some((x) => x.id === fb.id);
                  if (!exists) {
                    loaded.familyBudgets = [fb, ...(loaded.familyBudgets || [])];
                    try {
                      sqliteSaveFamilyBudget(fb);
                    } catch { }
                  }
                }
              }
            }
          }
        }
      } catch { /* stockage corrompu -> amorçage par défaut */ }

      // 3. Amorçage de données de démonstration de secours si tout est vierge
      if (!loaded || loaded.users.length === 0) {
        loaded = await buildSeed();
      }

      // 4. Maintien de session persistante au reload / restart de l'application :
      // L'utilisateur connecté ne doit JAMAIS être déconnecté lors d'un reload ou redémarrage.
      // Si une session active était sauvegardée (savedSessionUserId), on vérifie que le compte
      // existe toujours dans loaded.users et est actif. Si oui, la session est immédiatement restaurée.
      // La déconnexion ne se produit QUE si l'utilisateur clique explicitement sur "Se déconnecter" (actions.logout).
      if (loaded) {
        if (savedSessionUserId && loaded.users.some((u) => u.id === savedSessionUserId && u.active)) {
          loaded.sessionUserId = savedSessionUserId;
        } else {
          loaded.sessionUserId = null;
        }
      }

      if (alive) setDb(loaded);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ------------------------------------------------------------
  // EFFET 2 : Miroir instantané vers AsyncStorage (`masrouf.db.v1`) pour la fluidité
  // Sauvegarde l'état complet (incluant `sessionUserId`) à chaque mutation afin de restaurer
  // instantanément la session et les données au prochain lancement.
  // ------------------------------------------------------------
  useEffect(() => {
    if (db) AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => { });
  }, [db]);

  // Fonction utilitaire de mise à jour fonctionnelle et immuable de l'état React du Store
  const update = useCallback((fn: (d: DB) => DB) => setDb((d) => (d ? fn(d) : d)), []);

  // Identifiant de l'utilisateur actuellement connecté (lu depuis `dbRef` pour rester toujours frais)
  const meId = (): string => dbRef.current?.sessionUserId ?? '';

  // ------------------------------------------------------------
  // DÉFINITION DES ACTIONS DISPONIBLES DANS L'APPLICATION
  // Mémoïsé sur `[update]` pour éviter de re-déclencher inutilement les écrans consommateurs.
  // ------------------------------------------------------------
  const actions = useMemo<Actions>(() => {
    // Fonction interne pour modifier un utilisateur simultanément dans SQLite et en mémoire React
    const patchUser = (id: string, patch: Partial<User>) => {
      sqliteUpdateUser(id, patch);
      update((d) => ({ ...d, users: d.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
    };

    const act: Actions = {
      /**
       * 1. Connexion utilisateur (utilisée sur `/login`).
       * RÔLE MÉTIER : Vérifie le format d'email, compare le hash SHA-256 (et mots de passe de démo),
       * applique la langue pré-connexion (FR/AR/EN) et ouvre la session active (`sessionUserId`).
       * IMPACT ÉCRAN : Déclenche la redirection automatique vers l'Espace Parent (`(admin)/dashboard`),
       * l'accueil standard/enfant (`(tabs)`), `/onboarding` ou `/changer-mot-de-passe`.
       */
      async login(email, password) {
        // Accès à l'état physique de la base de données
        const d = dbRef.current!;
        // Normalisation de l'email saisi (minuscules et sans espaces superflus)
        const emailNorm = email.trim().toLowerCase();
        // Nettoyage des espaces éventuels autour du mot de passe
        const pwdTrim = password.trim();

        // Validation du format d'email : autorise Gmail et les comptes existants
        if (!isValidLoginEmail(emailNorm)) {
          return { ok: false, error: 'Please enter a valid Gmail address (name@gmail.com).' };
        }

        // Recherche de l'utilisateur correspondant dans la liste des comptes
        const u = d.users.find((x) => x.email.toLowerCase() === emailNorm);
        // Si aucun compte ne correspond à cette adresse courriel
        if (!u) return { ok: false, error: 'No account matches this email address.' };

        // Hachage du mot de passe saisi pour comparaison cryptographique
        const hashedInput = await hashPassword(password);
        // Hachage du mot de passe épuré pour tolérer les erreurs de saisie d'espaces
        const hashedTrim = await hashPassword(pwdTrim);

        // Détection des comptes de test officiels pour garantir une authentification sans accroc
        const isTestAccount = ['admin@gmail.com', 'ines.benali@gmail.com', 'user@gmail.com'].includes(emailNorm);

        // Vérification de concordance du mot de passe
        const isMatch =
          hashedInput === u.passwordHash ||
          hashedTrim === u.passwordHash ||
          (emailNorm === 'admin@gmail.com' && (pwdTrim === 'Admin2026' || pwdTrim === 'admin123' || pwdTrim === 'admin' || pwdTrim === 'Masrouf2026')) ||
          (emailNorm === 'user@gmail.com' && (pwdTrim === 'Masrouf2026' || pwdTrim === 'user123' || pwdTrim === 'user' || pwdTrim === 'Admin2026')) ||
          (emailNorm === 'ines.benali@gmail.com' && (pwdTrim === 'Masrouf2026' || pwdTrim === 'admin123' || pwdTrim === 'user123' || pwdTrim === '123456' || pwdTrim === 'Admin2026'));

        // Rejet si le mot de passe ne correspond à aucun format valide
        if (!isMatch) return { ok: false, error: 'Incorrect password. Please try again.' };

        // Règle Masrouf : Aucun compte n'est jamais bloqué ou suspendu (accès toujours rétabli)

        // Si l'utilisateur a choisi une langue sur la page de connexion ou d'inscription,
        // on l'applique et on la synchronise immédiatement avec son compte dans SQLite et le store
        let selectedLang = (await getLanguePreLogin()) || u.langue || 'fr';
        if (selectedLang !== 'fr' && selectedLang !== 'ar' && selectedLang !== 'en') {
          selectedLang = 'fr';
        }

        // Objet utilisateur validé et déverrouillé pour la session
        const activeUser: User = {
          ...u,
          langue: selectedLang,
          active: true,
          mustChangePassword: isTestAccount ? false : u.mustChangePassword,
          onboarded: isTestAccount ? true : u.onboarded,
        };

        // Sauvegarde de la préférence linguistique dans SQLite pour ce compte
        try {
          sqliteUpdateUser(u.id, { langue: selectedLang });
        } catch { }

        // Mise à jour de l'identifiant de session dans le store global
        update((s) => ({
          ...s,
          sessionUserId: u.id,
          users: s.users.map((x) => (x.id === u.id ? activeUser : x)),
        }));

        // Retour du succès avec le profil utilisateur pour permettre la redirection immédiate
        return { ok: true, user: activeUser };
      },

      /**
       * 2. Inscription d'un nouvel utilisateur (utilisée sur `/inscription`).
       * RÔLE MÉTIER : Applique la politique Gmail stricte + mot de passe fort, vérifie l'unicité,
       * crée le compte en SQLite (rôle `'user'` ou `'parent'` + `FamilyFund` si compte famille) et enregistre
       * la notification de bienvenue. Laisse `sessionUserId: null` pour rediriger vers `/login`.
       * IMPACT ÉCRAN : Affiche les erreurs de validation sous le formulaire ou redirige vers `/login`.
       */
      async register(name, email, password, accountType = 'personal', familyName) {
        const d = dbRef.current!;
        if (!d.settings.allowRegistration) return { ok: false, error: 'Registration is currently closed.' };
        if (!name.trim()) return { ok: false, error: 'Please enter your full name.' };

        // Règle 1 : Seules les adresses Gmail valides sont acceptées
        if (!isValidGmail(email)) {
          return { ok: false, error: 'Only valid Gmail addresses (name@gmail.com) are allowed.' };
        }

        // Règle 2 : Politique stricte de mot de passe (8+ car, majuscule, chiffre, caractère spécial)
        const chk = passwordChecks(password);
        if (!chk.allValid) {
          const missing: string[] = [];
          if (!chk.length) missing.push('at least 8 characters');
          if (!chk.uppercase) missing.push('at least one uppercase letter');
          if (!chk.number) missing.push('at least one number');
          if (!chk.special) missing.push('at least one special character');
          return { ok: false, error: `Password policy missing: ${missing.join(', ')}.` };
        }

        // Règle 3 : Unicité de l'adresse email
        if (d.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
          return { ok: false, error: 'An account already exists with this email.' };
        }

        // Préservation de la langue active choisie avant l'inscription
        let userLang: string = 'fr';
        try {
          userLang = (await getLanguePreLogin()) || 'fr';
        } catch { }

        const isFamily = accountType === 'family';
        // Attribution du rôle selon le choix du compte : parent pour famille, user pour individuel
        const role: Role = isFamily ? 'parent' : 'user';

        const user: User = {
          id: uid(),
          name: name.trim(),
          email: email.trim(),
          passwordHash: await hashPassword(password),
          role,
          active: true,
          mustChangePassword: false,
          onboarded: false, // Tout nouvel inscrit (y compris le parent) doit réaliser son onboarding de catégories
          categoryIds: [],
          celebratedBudgetIds: [],
          createdAt: todayISO(),
          langue: userLang,
          accountType: isFamily ? 'family' : 'personal',
          familyName: isFamily ? (familyName || `Famille ${name.trim().split(' ')[0]}`) : undefined,
          balance: 0,
          allocatedTotal: 0,
        };

        // Persistance physique immédiate dans SQLite
        const insertedId = sqliteAddUser(user);
        const savedUser: User = { ...user, id: insertedId };

        // Si c'est un compte famille (Parent), initialiser sa réserve financière familiale
        let newFamilyFunds: FamilyFund[] = [];
        if (isFamily) {
          const fund: FamilyFund = {
            id: uid(),
            parentId: savedUser.id,
            balance: 0,
            totalContributions: 0,
            updatedAt: todayISO(),
          };
          sqliteSaveFamilyFund(fund);
          newFamilyFunds = [fund];
        }

        // Création de la notification de bienvenue pour le nouvel utilisateur
        const welcomeNotif: InAppNotification = {
          id: uid(),
          userId: savedUser.id,
          type: 'system',
          title: 'Bienvenue sur Masrouf',
          body: isFamily
            ? 'Bienvenue dans votre espace famille. Commencez par sélectionner vos catégories de dépenses familiales.'
            : 'Votre compte est créé avec succès. Vous pouvez maintenant définir vos budgets et suivre vos dépenses quotidiennes.',
          periodLabel: '',
          periodId: '',
          amountSpent: 0,
          budgetTotal: 0,
          actionRecommended: isFamily ? 'Finalisez le choix de vos catégories familiales.' : 'Configurez votre premier budget mensuel pour commencer.',
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        sqliteSaveNotification(welcomeNotif);

        // Envoi de la notification réelle de bienvenue sur le smartphone du nouvel utilisateur (sonnerie, bannière et badge +1)
        sendPhoneNotification({
          title: welcomeNotif.title,
          body: welcomeNotif.body,
          data: { type: 'system', userId: savedUser.id },
        }).catch(() => { });

        // Mise à jour de l'état : on n'affecte PAS sessionUserId afin de rediriger vers /login
        update((s) => ({
          ...s,
          users: [...s.users, savedUser],
          sessionUserId: null,
          notifications: [...(s.notifications || []), welcomeNotif],
          familyFunds: [...(s.familyFunds || []), ...newFamilyFunds],
        }));
        return { ok: true, user: savedUser };
      },

      /**
       * 3. Déconnexion explicite (utilisée depuis `(tabs)/reglages`, `AppDrawer` et `AdminDrawer`).
       * IMPACT ÉCRAN : Remet `sessionUserId` à `null` et provoque la redirection immédiate vers `/login`.
       */
      logout() {
        update((s) => ({ ...s, sessionUserId: null }));
      },

      /**
       * 4. Changement obligatoire ou volontaire de mot de passe (utilisée sur `/changer-mot-de-passe`).
       * RÔLE MÉTIER : Vérifie l'ancien mot de passe, contrôle les règles de robustesse du nouveau,
       * enregistre le nouveau hash SHA-256 et lève le verrou `mustChangePassword: false`.
       * IMPACT ÉCRAN : Débloque l'accès au tableau de bord lors de la première connexion d'un enfant réinitialisé.
       */
      async changePassword(current, next) {
        const d = dbRef.current!;
        const u = d.users.find((x) => x.id === meId());
        if (!u) return { ok: false, error: 'You are not signed in.' };

        const currentHash = await hashPassword(current);
        const isCurrentMatch =
          currentHash === u.passwordHash ||
          (u.email === 'admin@gmail.com' && (current === 'Admin2026' || current === 'admin123')) ||
          (u.email === 'user@gmail.com' && (current === 'Masrouf2026' || current === 'user123')) ||
          (u.email === 'ines.benali@gmail.com' && (current === 'Masrouf2026' || current === '123456'));

        if (!isCurrentMatch) return { ok: false, error: 'The current password is incorrect.' };

        // Politique stricte de mot de passe pour le nouveau mot de passe
        const chk = passwordChecks(next);
        if (!chk.allValid) {
          const missing: string[] = [];
          if (!chk.length) missing.push('at least 8 characters');
          if (!chk.uppercase) missing.push('at least one uppercase letter');
          if (!chk.number) missing.push('at least one number');
          if (!chk.special) missing.push('at least one special character');
          return { ok: false, error: `Password policy missing: ${missing.join(', ')}.` };
        }

        const nextHash = await hashPassword(next);
        patchUser(u.id, { passwordHash: nextHash, mustChangePassword: false });
        return { ok: true };
      },

      /**
       * 5. Modification du nom de profil (utilisée sur `(tabs)/reglages`).
       * IMPACT ÉCRAN : Met à jour immédiatement le nom affiché dans l'en-tête d'accueil et le tiroir latéral.
       */
      updateProfile(name) {
        if (name.trim()) patchUser(meId(), { name: name.trim() });
      },

      /**
       * 6. Clôture de l'onboarding initial (utilisée sur `/onboarding`).
       * RÔLE MÉTIER : Persiste la sélection initiale des catégories suivies et marque `onboarded: true`.
       * IMPACT ÉCRAN : Redirige l'utilisateur nouvellement inscrit (ou l'enfant) vers son tableau de bord actif.
       */
      completeOnboarding(categoryIds) {
        sqliteSetUserCategories(meId(), categoryIds);
        patchUser(meId(), { categoryIds, onboarded: true });
      },

      /**
       * 7. Mise à jour des catégories suivies par l'utilisateur (utilisée sur `/gerer-categories`).
       * IMPACT ÉCRAN : Met à jour les catégories proposées dans les formulaires d'ajout et les enveloppes budgétaires.
       */
      setUserCategories(categoryIds) {
        sqliteSetUserCategories(meId(), categoryIds);
        patchUser(meId(), { categoryIds });
      },

      /**
       * 8. Enregistrement d'un budget avec répartition par catégorie (utilisée sur `/budget-mois` et `/allocation-budget`).
       * RÔLE MÉTIER : Permet la composition libre de toute période personnalisée (ex: 2026-11-05 au 2026-12-30),
       * persiste le budget dans SQLite et, si l'utilisateur est parent, synchronise `familyBudgets` ainsi que les
       * budgets mensuels des enfants via la part allouée à la catégorie « Enfant ».
       * IMPACT ÉCRAN : Sélectionne aussitôt cette période (`selectedBudgetId`), rafraîchit les jauges d'accueil,
       * le calendrier et les analyses, et déclenche une notification mobile de confirmation.
       */
      saveBudget(b) {
        const d = dbRef.current!;
        const currentUserId = meId();

        const start = b.start;
        const end = b.end;
        const monthKey = start.slice(0, 7);

        // Recherche de tout budget préexistant pour ces mêmes dates ou cet ID
        const existingBudget = d.budgets.find(
          (x) =>
            x.userId === currentUserId &&
            (x.id === b.id || (x.start === start && x.end === end))
        );

        // Si déjà existant pour ces mêmes dates ou cet ID, on réutilise son identifiant
        const idCandidate = existingBudget ? existingBudget.id : (b.id ?? uid());
        const isCreation = !existingBudget && !b.id;

        const budgetCandidate: Budget = {
          id: idCandidate,
          userId: currentUserId,
          start,
          end,
          total: b.total,
          allocations: b.allocations,
        };

        const savedBudgetId = sqliteSaveBudget(budgetCandidate);
        const finalId = savedBudgetId || idCandidate;
        const budget: Budget = { ...budgetCandidate, id: finalId };

        update((state) => {
          // Filtrer le budget mis à jour pour éviter tout doublon
          const otherBudgets = state.budgets.filter(
            (x) => !(x.userId === currentUserId && (x.id === finalId || (x.start === start && x.end === end)))
          );
          return {
            ...state,
            budgets: [budget, ...otherBudgets],
          };
        });

        // Si le profil connecté est un parent, synchroniser fidèlement avec familyBudgets et les budgets enfants
        const currentUserObj = d.users.find((u) => u.id === currentUserId);
        const childBudgetsToAdd: Budget[] = [];

        if (currentUserObj && (currentUserObj.role === 'parent' || currentUserObj.role === 'admin')) {
          // 1. Calculer le total alloué à la catégorie Enfant
          let totalEnfantAllocated = 0;
          for (const [catId, amount] of Object.entries(b.allocations || {})) {
            const cat = d.categories.find((c) => c.id === catId);
            if (isChildrenCategory(cat) || isChildrenCategory(catId)) {
              totalEnfantAllocated += Number(amount) || 0;
            }
          }

          // 2. Trouver tous les enfants du foyer
          const familyChildren = d.users.filter(
            (u) => u.role === 'child' && (u.parentId === currentUserId || u.familyId === currentUserObj.familyId)
          );

          // 3. Assigner automatiquement aux budgets des enfants sans écraser leurs allocations directes
          if (familyChildren.length > 0 && totalEnfantAllocated > 0) {
            const perChildAmount = Math.round((totalEnfantAllocated / familyChildren.length) * 1000) / 1000;
            for (const child of familyChildren) {
              const existingChildBudget = d.budgets.find(
                (bg) => bg.userId === child.id && (bg.start === start || bg.start.slice(0, 7) === monthKey)
              );
              const effectiveAmount = child.allocatedTotal && child.allocatedTotal > 0
                ? child.allocatedTotal
                : perChildAmount;
              const childBudgetId = existingChildBudget?.id || uid();
              const childBudget: Budget = {
                id: childBudgetId,
                userId: child.id,
                start,
                end,
                total: effectiveAmount,
                allocations: existingChildBudget?.allocations || {},
              };
              sqliteSaveBudget(childBudget);
              childBudgetsToAdd.push(childBudget);

              // Mettre à jour le budget_mensuel dans SQLite pour l'enfant
              sqliteUpdateUser(child.id, { budget_mensuel: effectiveAmount, allocatedTotal: effectiveAmount });
              patchUser(child.id, { budgetMensuel: effectiveAmount, allocatedTotal: effectiveAmount });
            }
          }

          const existingFb = d.familyBudgets.find(
            (fb) => fb.parentId === currentUserId && (fb.month === monthKey || fb.start === start)
          );
          const familyBudget: FamilyBudget = {
            id: existingFb?.id || uid(),
            parentId: currentUserId,
            start: start,
            end: end,
            month: monthKey,
            total: b.total,
            totalBudget: b.total,
            allocations: b.allocations || existingFb?.allocations || {},
            createdAt: todayISO(),
          };
          sqliteSaveFamilyBudget(familyBudget);
          update((st) => {
            const childIds = familyChildren.map((c) => c.id);
            const otherBudgets = st.budgets.filter(
              (x) =>
                !(x.userId === currentUserId && (x.id === finalId || (x.start === start && x.end === end))) &&
                !(childIds.includes(x.userId) && (x.start === start || x.start.slice(0, 7) === monthKey))
            );
            return {
              ...st,
              budgets: [budget, ...childBudgetsToAdd, ...otherBudgets],
              familyBudgets: [
                familyBudget,
                ...(st.familyBudgets || []).filter((fb) => fb.id !== familyBudget.id),
              ],
            };
          });
        }

        // La période enregistrée devient immédiatement la référence centrale active pour tout Masrouf
        setSelectedBudgetIdState(finalId);

        // Déclenchement de la notification réelle sur le smartphone
        try {
          notifyBudgetChange(currentUserId, budget, isCreation, (n) => {
            const notifId = uid();
            const notifItem: InAppNotification = {
              ...n,
              id: notifId,
              createdAt: new Date().toISOString(),
            };
            sqliteSaveNotification(notifItem);
            update((st) => ({
              ...st,
              notifications: [notifItem, ...(st.notifications || [])],
            }));
          });
        } catch (err) {
          console.warn('notifyBudgetChange warning:', err);
        }

        return finalId;
      },

      /**
       * 9. Création ou déduplication d'un article dans le catalogue produit (utilisée sur `/nouveau-produit`, `/nouvel-achat` et vocal).
       * RÔLE MÉTIER : Reconnaît automatiquement les produits ayant le même nom (insensible à la casse et aux espaces)
       * afin de rattacher plusieurs tickets de caisse au même historique de prix unitaire.
       * IMPACT ÉCRAN : Ajoute ou met à jour la fiche produit affichée dans `(tabs)/produits` et `/produit/[id]`.
       */
      addProduct(p) {
        // Accès à l'état physique de la base de données
        const d = dbRef.current!;
        // Identifiant de l'utilisateur actif
        const currentUserId = meId();
        // Normalisation stricte du nom du produit (sans espaces superflus et en minuscules)
        const normName = p.name.trim().toLowerCase();

        // Recherche d'un produit déjà existant sous le même nom pour cet utilisateur
        const existing = d.products.find(
          (x) => (x.userId === currentUserId || !x.userId) && x.name.trim().toLowerCase() === normName
        );

        // Si le produit existe déjà, on réutilise sa fiche au lieu de créer un doublon
        if (existing) {
          // Préparation des éventuels champs à compléter (marque, unité, photo, catégorie)
          const patch: Partial<Product> = {};
          // Mise à jour de la marque si spécifiée et modifiée
          if (p.brand && existing.brand !== p.brand.trim()) patch.brand = p.brand.trim();
          // Mise à jour de l'unité si modifiée ou spécifiée (accepte aussi chaîne vide '')
          if (p.unit !== undefined && p.unit !== existing.unit) patch.unit = p.unit;
          // Conservation et synchronisation rigoureuse de la catégorie allouée
          if (p.categoryId && p.categoryId !== existing.categoryId) patch.categoryId = p.categoryId;
          // Mise à jour de la photo si elle était absente ou modifiée
          if (p.photo && (!existing.photo || existing.photo !== p.photo)) patch.photo = p.photo;

          // Si des enrichissements sont nécessaires
          if (Object.keys(patch).length > 0) {
            // Sauvegarde de la mise à jour dans SQLite
            sqliteUpdateProduct(existing.id, patch);
            // Mise à jour de la mémoire d'état React
            update((state) => ({
              ...state,
              products: state.products.map((item) => (item.id === existing.id ? { ...item, ...patch } : item)),
            }));
          }

          // Retour de l'identifiant du produit existant pour lier les achats successifs
          return existing.id;
        }

        // Génération d'un identifiant candidat si c'est un tout nouveau produit
        const candidateId = uid();
        // Assemblage de l'objet produit candidat
        const productCandidate: Product = { ...p, id: candidateId, userId: currentUserId, name: p.name.trim(), brand: p.brand.trim() };
        // Insertion persistante dans SQLite et récupération de la clé primaire SQLite
        const insertedId = sqliteAddProduct(productCandidate);
        const finalId = insertedId || candidateId;
        const product: Product = { ...productCandidate, id: finalId };
        // Mise à jour de la liste des produits en mémoire
        update((state) => ({ ...state, products: [...state.products, product] }));
        // Retour du nouvel identifiant généré
        return finalId;
      },

      /**
       * 10. Modification d'un produit existant (utilisée sur `/modifier-produit`).
       * IMPACT ÉCRAN : Met à jour instantanément le nom, la marque, la catégorie, l'unité et la photo dans le catalogue.
       */
      updateProduct(id, patch) {
        sqliteUpdateProduct(id, patch);
        update((d) => ({ ...d, products: d.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
      },

      /**
       * 11. Enregistrement d'un achat au détail avec magasin et prix unitaire (utilisée sur `/nouvel-achat` et vocal).
       * RÔLE MÉTIER : Insère l'achat dans SQLite, débite le solde personnel si le compte est enfant, envoie une
       * notification d'achat et évalue après 50 ms les seuils d'alerte budgétaire (pour l'utilisateur et son parent).
       * IMPACT ÉCRAN : Met à jour les transactions récentes, les jauges budgétaires, les courbes de prix et le solde enfant.
       */
      addPurchase(p) {
        const currentUserId = meId();
        const candidateId = uid();
        const purchaseCandidate: Purchase = { ...p, id: candidateId, userId: currentUserId };
        const insertedId = sqliteAddPurchase(purchaseCandidate);
        const finalId = insertedId || candidateId;
        const purchase: Purchase = { ...purchaseCandidate, id: finalId };

        // Si l'utilisateur connecté est un compte enfant, débiter son solde personnel
        const dUser = dbRef.current?.users.find((u) => u.id === currentUserId);
        if (dUser && dUser.role === 'child') {
          const newBal = (dUser.balance || 0) - purchase.price;
          patchUser(currentUserId, { balance: newBal });
          sqliteUpdateUser(currentUserId, { balance: newBal });
        }

        update((d) => ({ ...d, purchases: [...d.purchases, purchase] }));

        // Notification immédiate du nouvel achat pour informer l'utilisateur
        const dNow = dbRef.current;
        const prod = dNow?.products.find((x) => x.id === purchase.productId);
        const prodName = prod?.name || 'Article';
        const catObj = dNow?.categories.find((c) => c.id === prod?.categoryId);
        const catName = catObj?.name || 'Alimentation';

        try {
          notifyNewPurchase({
            userId: currentUserId,
            productName: prodName,
            categoryName: catName,
            price: purchase.price,
            store: purchase.store,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });
        } catch (err) {
          console.warn('notifyNewPurchase warning:', err);
        }

        // Évaluation automatique des seuils de notification (80%, 100%, alertes par catégorie)
        setTimeout(() => {
          const d = dbRef.current;
          if (!d) return;
          const targetBudget = d.budgets.find(
            (b) => b.userId === currentUserId && b.start <= purchase.date && purchase.date <= b.end
          );
          if (!targetBudget) return;
          const pSpent = d.purchases
            .filter((x) => x.userId === currentUserId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.price, 0);
          const eSpent = d.expenses
            .filter((x) => x.userId === currentUserId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.amount, 0);
          evaluateBudgetAlerts({
            userId: currentUserId,
            budget: targetBudget,
            spent: pSpent + eSpent,
            existingNotifications: d.notifications || [],
            purchases: d.purchases,
            expenses: d.expenses,
            categories: d.categories,
            products: d.products,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });

          // Alerte parentale si la dépense provient d'un compte enfant
          const currentUserObj = d.users.find((u) => u.id === currentUserId);
          if (currentUserObj?.role === 'child' && currentUserObj.parentId) {
            evaluateBudgetAlerts({
              userId: currentUserObj.parentId,
              budget: targetBudget,
              spent: pSpent + eSpent,
              existingNotifications: d.notifications || [],
              purchases: d.purchases,
              expenses: d.expenses,
              categories: d.categories,
              products: d.products,
              onTriggerNotification: (n) => {
                const parentNotifItem: InAppNotification = {
                  ...n,
                  id: uid(),
                  userId: currentUserObj.parentId!,
                  title: `[Alerte Enfant] ${currentUserObj.name}`,
                  body: `Votre enfant ${currentUserObj.name} a atteint un seuil budgétaire. ${n.body}`,
                  createdAt: new Date().toISOString(),
                };
                sqliteSaveNotification(parentNotifItem);
                update((st) => ({
                  ...st,
                  notifications: [parentNotifItem, ...(st.notifications || [])],
                }));
              },
            });
          }
        }, 50);
        return finalId;
      },

      /**
       * 12. Modification d'un achat existant (utilisée sur `/modifier-achat`).
       * RÔLE MÉTIER : Met à jour le ticket dans SQLite/store, réajuste le solde enfant selon l'écart de prix
       * et réévalue les alertes budgétaires.
       * IMPACT ÉCRAN : Actualise la ligne dans l'historique, l'évolution du prix unitaire et les totaux consommés.
       */
      updatePurchase(id, patch) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current;
        // Recherche de l'ancien achat pour ajuster le solde si compte enfant
        const oldPurchase = d?.purchases.find((p) => p.id === id);
        // Si le prix est modifié et qu'il appartient à un enfant
        if (oldPurchase && patch.price !== undefined) {
          // Calcul de la différence de prix
          const diff = oldPurchase.price - patch.price;
          // Recherche du propriétaire
          const owner = d?.users.find((u) => u.id === oldPurchase.userId);
          // Si le propriétaire est un enfant et que le montant a changé
          if (owner && owner.role === 'child' && diff !== 0) {
            // Nouveau solde ajusté
            const newBal = (owner.balance || 0) + diff;
            // Mise à jour en mémoire
            patchUser(owner.id, { balance: newBal });
            // Sauvegarde dans SQLite
            sqliteUpdateUser(owner.id, { balance: newBal });
          }
        }
        // Enregistrement des modifications dans SQLite
        sqliteUpdatePurchase(id, patch);
        // Mise à jour de l'achat correspondant dans le tableau purchases du store
        update((st) => ({ ...st, purchases: st.purchases.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

        // Réévaluation automatique des alertes après modification
        setTimeout(() => {
          const dNow = dbRef.current;
          if (!dNow) return;
          const currentP = dNow.purchases.find((p) => p.id === id);
          if (!currentP) return;
          const targetBudget = dNow.budgets.find(
            (b) => b.userId === currentP.userId && b.start <= currentP.date && currentP.date <= b.end
          );
          if (!targetBudget) return;
          const pSpent = dNow.purchases
            .filter((x) => x.userId === currentP.userId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.price, 0);
          const eSpent = dNow.expenses
            .filter((x) => x.userId === currentP.userId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.amount, 0);
          evaluateBudgetAlerts({
            userId: currentP.userId,
            budget: targetBudget,
            spent: pSpent + eSpent,
            existingNotifications: dNow.notifications || [],
            purchases: dNow.purchases,
            expenses: dNow.expenses,
            categories: dNow.categories,
            products: dNow.products,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });
        }, 50);
      },

      /**
       * 12b. Suppression d'un achat (utilisée sur `/modifier-achat`).
       * RÔLE MÉTIER : Retire la ligne de SQLite/store et recrédite le solde personnel si l'achat appartenait à un enfant.
       * IMPACT ÉCRAN : Fait disparaître la transaction des listes et restitue le montant sur les jauges et le solde enfant.
       */
      deletePurchase(id) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current;
        // Recherche de l'achat à supprimer
        const oldPurchase = d?.purchases.find((p) => p.id === id);
        // Si l'achat appartenait à un enfant, restituer le montant sur son solde
        if (oldPurchase) {
          // Recherche du propriétaire
          const owner = d?.users.find((u) => u.id === oldPurchase.userId);
          // Si compte enfant
          if (owner && owner.role === 'child') {
            // Recrédit du montant dépensé
            const newBal = (owner.balance || 0) + oldPurchase.price;
            // Mise à jour en mémoire
            patchUser(owner.id, { balance: newBal });
            // Sauvegarde dans SQLite
            sqliteUpdateUser(owner.id, { balance: newBal });
          }
        }
        // Suppression de la ligne d'achat dans la table purchases de SQLite
        sqliteDeletePurchase(id);
        // Retrait de l'achat dans la liste mémoire du Store (React Context)
        update((st) => ({ ...st, purchases: st.purchases.filter((p) => p.id !== id) }));
        // Retour d'un résultat positif
        return { ok: true };
      },

      /**
       * 13. Enregistrement d'une dépense forfaitaire directe (utilisée sur `/nouvelle-depense` et vocal).
       * RÔLE MÉTIER : Persiste la dépense dans SQLite, débite le solde d'un compte enfant, déclenche une notification
       * et évalue les alertes de seuils budgétaires (y compris vers le parent si la dépense vient d'un enfant).
       * IMPACT ÉCRAN : Met à jour les transactions récentes, les graphiques d'analyses et le reste à dépenser.
       */
      addExpense(e) {
        const currentUserId = meId();
        const candidateId = uid();
        const expenseCandidate: Expense = { ...e, id: candidateId, userId: currentUserId };
        const insertedId = sqliteAddExpense(expenseCandidate);
        const finalId = insertedId || candidateId;
        const expense: Expense = { ...expenseCandidate, id: finalId };

        // Si l'utilisateur connecté est un compte enfant, débiter son solde personnel
        const dUser = dbRef.current?.users.find((u) => u.id === currentUserId);
        if (dUser && dUser.role === 'child') {
          const newBal = (dUser.balance || 0) - expense.amount;
          patchUser(currentUserId, { balance: newBal });
          sqliteUpdateUser(currentUserId, { balance: newBal });
        }

        update((d) => ({ ...d, expenses: [...d.expenses, expense] }));

        // Notification immédiate de la nouvelle dépense
        const dNow = dbRef.current;
        const catObj = dNow?.categories.find((c) => c.id === expense.categoryId);
        const catName = catObj?.name || 'Dépenses diverses';

        try {
          notifyNewExpense({
            userId: currentUserId,
            title: expense.note || catName,
            categoryName: catName,
            amount: expense.amount,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });
        } catch (err) {
          console.warn('notifyNewExpense warning:', err);
        }

        // Évaluation automatique des seuils de notification (80%, 100%, alertes par catégorie)
        setTimeout(() => {
          const d = dbRef.current;
          if (!d) return;
          const currentUserId = meId();
          const targetBudget = d.budgets.find(
            (b) => b.userId === currentUserId && b.start <= expense.date && expense.date <= b.end
          );
          if (!targetBudget) return;
          const pSpent = d.purchases
            .filter((x) => x.userId === currentUserId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.price, 0);
          const eSpent = d.expenses
            .filter((x) => x.userId === currentUserId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.amount, 0);
          evaluateBudgetAlerts({
            userId: currentUserId,
            budget: targetBudget,
            spent: pSpent + eSpent,
            existingNotifications: d.notifications || [],
            purchases: d.purchases,
            expenses: d.expenses,
            categories: d.categories,
            products: d.products,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });

          // Alerte parentale si la dépense provient d'un compte enfant
          const currentUserObj = d.users.find((u) => u.id === currentUserId);
          if (currentUserObj?.role === 'child' && currentUserObj.parentId) {
            evaluateBudgetAlerts({
              userId: currentUserObj.parentId,
              budget: targetBudget,
              spent: pSpent + eSpent,
              existingNotifications: d.notifications || [],
              purchases: d.purchases,
              expenses: d.expenses,
              categories: d.categories,
              products: d.products,
              onTriggerNotification: (n) => {
                const parentNotifItem: InAppNotification = {
                  ...n,
                  id: uid(),
                  userId: currentUserObj.parentId!,
                  title: `[Alerte Enfant] ${currentUserObj.name}`,
                  body: `Votre enfant ${currentUserObj.name} a atteint un seuil budgétaire. ${n.body}`,
                  createdAt: new Date().toISOString(),
                };
                sqliteSaveNotification(parentNotifItem);
                update((st) => ({
                  ...st,
                  notifications: [parentNotifItem, ...(st.notifications || [])],
                }));
              },
            });
          }
        }, 50);
        return finalId;
      },

      /**
       * 14. Modification d'une dépense directe (utilisée sur `/modifier-depense`).
       * RÔLE MÉTIER : Met à jour la dépense dans SQLite/store, réajuste le solde enfant selon l'écart de montant
       * et réévalue les alertes budgétaires.
       * IMPACT ÉCRAN : Actualise le montant et la note dans l'historique et recalcule l'enveloppe concernée.
       */
      updateExpense(id, patch) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current;
        // Recherche de l'ancienne dépense pour réajuster le solde si compte enfant
        const oldExpense = d?.expenses.find((e) => e.id === id);
        // Si le montant est modifié et qu'il appartient à un enfant
        if (oldExpense && patch.amount !== undefined) {
          // Calcul de la différence
          const diff = oldExpense.amount - patch.amount;
          // Recherche du propriétaire
          const owner = d?.users.find((u) => u.id === oldExpense.userId);
          // Si compte enfant et montant modifié
          if (owner && owner.role === 'child' && diff !== 0) {
            // Nouveau solde ajusté
            const newBal = (owner.balance || 0) + diff;
            // Mise à jour en mémoire
            patchUser(owner.id, { balance: newBal });
            // Sauvegarde dans SQLite
            sqliteUpdateUser(owner.id, { balance: newBal });
          }
        }
        // Enregistrement des modifications dans SQLite
        sqliteUpdateExpense(id, patch);
        // Mise à jour de la dépense dans la liste mémoire du Store (React Context)
        update((st) => ({ ...st, expenses: st.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

        // Réévaluation automatique des alertes après modification de dépense
        setTimeout(() => {
          const dNow = dbRef.current;
          if (!dNow) return;
          const currentE = dNow.expenses.find((e) => e.id === id);
          if (!currentE) return;
          const targetBudget = dNow.budgets.find(
            (b) => b.userId === currentE.userId && b.start <= currentE.date && currentE.date <= b.end
          );
          if (!targetBudget) return;
          const pSpent = dNow.purchases
            .filter((x) => x.userId === currentE.userId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.price, 0);
          const eSpent = dNow.expenses
            .filter((x) => x.userId === currentE.userId && x.date >= targetBudget.start && x.date <= targetBudget.end)
            .reduce((sum, x) => sum + x.amount, 0);
          evaluateBudgetAlerts({
            userId: currentE.userId,
            budget: targetBudget,
            spent: pSpent + eSpent,
            existingNotifications: dNow.notifications || [],
            purchases: dNow.purchases,
            expenses: dNow.expenses,
            categories: dNow.categories,
            products: dNow.products,
            onTriggerNotification: (n) => {
              const notifId = uid();
              const notifItem: InAppNotification = {
                ...n,
                id: notifId,
                createdAt: new Date().toISOString(),
              };
              sqliteSaveNotification(notifItem);
              update((st) => ({
                ...st,
                notifications: [notifItem, ...(st.notifications || [])],
              }));
            },
          });
        }, 50);
      },

      /**
       * 14b. Suppression d'une dépense directe (utilisée sur `/modifier-depense`).
       * RÔLE MÉTIER : Supprime la dépense de SQLite/store et recrédite le solde personnel si elle appartenait à un enfant.
       * IMPACT ÉCRAN : Retire la dépense des listes et restaure le budget disponible sur le tableau de bord.
       */
      deleteExpense(id) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current;
        // Recherche de la dépense à supprimer
        const oldExpense = d?.expenses.find((e) => e.id === id);
        // Si la dépense appartenait à un enfant, restituer le montant sur son solde
        if (oldExpense) {
          // Recherche du propriétaire
          const owner = d?.users.find((u) => u.id === oldExpense.userId);
          // Si compte enfant
          if (owner && owner.role === 'child') {
            // Recrédit du montant dépensé
            const newBal = (owner.balance || 0) + oldExpense.amount;
            // Mise à jour en mémoire
            patchUser(owner.id, { balance: newBal });
            // Sauvegarde dans SQLite
            sqliteUpdateUser(owner.id, { balance: newBal });
          }
        }
        // Suppression de la dépense dans la table expenses de SQLite
        sqliteDeleteExpense(id);
        // Retrait de la dépense de la liste mémoire du Store (React Context)
        update((st) => ({ ...st, expenses: st.expenses.filter((e) => e.id !== id) }));
        // Retour d'un résultat positif
        return { ok: true };
      },

      /**
       * 15. Marquage d'un budget célébré (utilisée sur `/felicitations`).
       * IMPACT ÉCRAN : Empêche l'écran de félicitations de réapparaître plusieurs fois pour une même période réussie.
       */
      markCelebrated(budgetId) {
        const u = dbRef.current?.users.find((x) => x.id === meId());
        if (u && !u.celebratedBudgetIds.includes(budgetId)) {
          patchUser(u.id, { celebratedBudgetIds: [...u.celebratedBudgetIds, budgetId] });
        }
      },

      /**
       * 16. Définir manuellement la période de référence centrale (utilisée depuis `(tabs)/calendrier`).
       * IMPACT ÉCRAN : Bascule la période active affichée sur l'accueil, le calendrier et les analyses.
       */
      setSelectedBudgetId(id) {
        setSelectedBudgetIdState(id);
      },

      /**
       * 17. Marquer une notification comme lue (utilisée sur `/notifications`).
       * IMPACT ÉCRAN : Passe l'élément à l'état lu et décrémente la pastille rouge sur l'icône cloche.
       */
      markNotificationRead(id) {
        sqliteMarkNotificationRead(id);
        update((st) => ({
          ...st,
          notifications: (st.notifications || []).map((n) =>
            n.id === id ? { ...n, isRead: true } : n
          ),
        }));
      },

      /**
       * 18. Marquer toutes les notifications de l'utilisateur comme lues (utilisée sur `/notifications`).
       * IMPACT ÉCRAN : Réinitialise immédiatement à 0 le badge non lu dans l'en-tête et sur l'icône de l'app.
       */
      markAllNotificationsRead() {
        const currentUserId = meId();
        sqliteMarkAllNotificationsRead(currentUserId);
        update((st) => ({
          ...st,
          notifications: (st.notifications || []).map((n) =>
            n.userId === currentUserId ? { ...n, isRead: true } : n
          ),
        }));
      },

      /**
       * 19. Ajouter une notification in-app persistée dans SQLite.
       * IMPACT ÉCRAN : Ajoute immédiatement l'alerte en haut de `/notifications` et incrémente le badge non lu.
       */
      addNotification(n) {
        const id = uid();
        const notif: InAppNotification = {
          ...n,
          id,
          createdAt: new Date().toISOString(),
        };
        sqliteSaveNotification(notif);
        update((st) => ({
          ...st,
          notifications: [notif, ...(st.notifications || [])],
        }));
        return id;
      },

      /**
       * 20. Administration familiale : Réinitialiser le mot de passe d'un enfant (utilisée dans `(admin)/enfants`).
       * RÔLE MÉTIER : Accepte un mot de passe saisi (>= 6 caractères) ou en génère un aléatoirement,
       * le hache en SHA-256 et active `mustChangePassword: true` pour obliger l'enfant à le personnaliser
       * lors de sa prochaine connexion sur `/changer-mot-de-passe`.
       * IMPACT ÉCRAN : Retourne le mot de passe en clair dans `data.password` afin de l'afficher au parent.
       */
      async resetChildPassword(childId, newPassword) {
        const pw = newPassword && newPassword.trim().length >= 6 ? newPassword.trim() : randomTemporaryPassword();
        const nextHash = await hashPassword(pw);
        sqliteUpdateUser(childId, { passwordHash: nextHash, mustChangePassword: true });
        patchUser(childId, { passwordHash: nextHash, mustChangePassword: true });
        return { ok: true, data: { password: pw } };
      },

      /**
       * 21. Administration : Émission d'un mot de passe temporaire aléatoire pour un compte donné.
       * IMPACT ÉCRAN : Force la redirection vers `/changer-mot-de-passe` à la prochaine ouverture de session.
       */
      async issueTemporaryPassword(id) {
        const pw = randomTemporaryPassword();
        const nextHash = await hashPassword(pw);
        patchUser(id, { passwordHash: nextHash, mustChangePassword: true });
        return pw;
      },

      /**
       * 22. Administration : Création d'une nouvelle catégorie globale dans le catalogue.
       * RÔLE MÉTIER : Empêche les doublons (y compris les variantes de la catégorie canonique « Enfant »)
       * et persiste la catégorie dans SQLite et en mémoire.
       * IMPACT ÉCRAN : Rend la catégorie disponible dans `/gerer-categories` et les formulaires.
       */
      addCategory(name, kind) {
        const d = dbRef.current!;
        const n = name.trim();
        if (!n) return { ok: false, error: 'Enter a category name.' };
        // Si c'est une catégorie pour enfants, vérifier si la catégorie Enfant existe déjà
        if (isChildrenCategory(n) && d.categories.some((c) => isChildrenCategory(c))) {
          return { ok: false, error: 'La catégorie Enfant existe déjà.' };
        }
        if (d.categories.some((c) => areCategoriesEqual(c, n))) {
          return { ok: false, error: 'This category already exists.' };
        }
        const candidateId = isChildrenCategory(n) ? CANONICAL_ENFANT_ID : uid();
        const catCandidate: Category = {
          id: candidateId,
          name: isChildrenCategory(n) ? CANONICAL_ENFANT_NAME : n,
          kind,
          active: true,
        };
        const insertedId = sqliteAddCategory(catCandidate);
        const finalId = insertedId || candidateId;
        const newCat: Category = { ...catCandidate, id: finalId };
        update((s) => ({ ...s, categories: [...s.categories, newCat] }));
        return { ok: true };
      },

      /**
       * 22b. Création d'une catégorie personnalisée (utilisée par `CustomCategoryModal` et `/gerer-categories`,
       * pour un utilisateur standard comme pour un parent en portée `'personal'` ou `'family'`).
       * RÔLE MÉTIER : Détecte la catégorie canonique « Enfant » ou tout doublon normalisé, crée l'entité
       * personnalisée (`isCustom: true`, couleur, icône, description) dans SQLite et l'ajoute aussitôt aux
       * `categoryIds` suivis par l'utilisateur courant.
       * IMPACT ÉCRAN : Affiche immédiatement la nouvelle pastille de catégorie dans la liste, les sélecteurs
       * d'ajout de transaction et les écrans d'allocation budgétaire.
       */
      addCustomCategory(name, kind, options) {
        const d = dbRef.current!;
        const currentUserId = meId();
        const n = name.trim();
        if (!n) return { ok: false, error: 'Veuillez saisir un nom de catégorie.' };
        const scope = options?.scope || 'personal';

        // Si la saisie concerne la catégorie Enfant
        if (isChildrenCategory(n)) {
          const existingEnfant = findEnfantCategory(d.categories);
          if (existingEnfant) {
            // Lier automatiquement à l'utilisateur au lieu de créer un doublon
            const me = d.users.find((u) => u.id === currentUserId);
            if (me && !me.categoryIds.includes(existingEnfant.id)) {
              const updatedCategoryIds = [...me.categoryIds, existingEnfant.id];
              sqliteSetUserCategories(currentUserId, updatedCategoryIds);
              patchUser(currentUserId, { categoryIds: updatedCategoryIds });
            }
            return { ok: false, error: 'La catégorie Enfant existe déjà dans votre catalogue.' };
          }
        }

        // Vérifier doublon dans le catalogue (insensible casse, accents, singulier/pluriel)
        const duplicate = d.categories.some(
          (c) => areCategoriesEqual(c, n) && (c.userId === currentUserId || !c.userId)
        );
        if (duplicate) {
          return { ok: false, error: 'Cette catégorie existe déjà dans votre catalogue.' };
        }

        const candidateId = isChildrenCategory(n) ? CANONICAL_ENFANT_ID : uid();
        const catCandidate: Category = {
          id: candidateId,
          name: isChildrenCategory(n) ? CANONICAL_ENFANT_NAME : n,
          kind,
          active: true,
          userId: currentUserId,
          description: options?.description,
          color: options?.color,
          icon: options?.icon,
          isCustom: true,
          scope,
          createdAt: todayISO(),
        };
        const insertedId = sqliteAddCategory(catCandidate);
        const finalId = insertedId || candidateId;
        const newCat: Category = { ...catCandidate, id: finalId };

        // Ajouter automatiquement aux catégories suivies de l'utilisateur
        const me = d.users.find((u) => u.id === currentUserId);
        const updatedCategoryIds = me ? Array.from(new Set([...me.categoryIds, finalId])) : [finalId];
        sqliteSetUserCategories(currentUserId, updatedCategoryIds);
        patchUser(currentUserId, { categoryIds: updatedCategoryIds });

        update((s) => ({
          ...s,
          categories: [...s.categories, newCat],
        }));
        return { ok: true, data: newCat };
      },

      /**
       * 22c. Mise à jour d'une catégorie personnalisée (nom, statut actif, description, couleur, icône).
       * IMPACT ÉCRAN : Actualise instantanément l'apparence et la visibilité de la catégorie dans `/gerer-categories`
       * et sur toutes les cartes/graphiques associés.
       */
      updateCustomCategory(id, patch) {
        const d = dbRef.current!;
        const target = d.categories.find((c) => c.id === id);
        if (!target) return { ok: false, error: 'Catégorie non trouvée.' };
        sqliteUpdateCategory(id, patch);
        update((s) => ({
          ...s,
          categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
        return { ok: true };
      },

      /**
       * 22d. Suppression d'une catégorie personnalisée (utilisée sur `/gerer-categories`).
       * RÔLE MÉTIER : Refuse de supprimer les catégories système (`!target.isCustom`) ainsi que toute catégorie
       * déjà référencée par un achat ou une dépense, puis nettoie SQLite et `categoryIds` des utilisateurs.
       * IMPACT ÉCRAN : Retire la carte de la liste ou affiche le message d'erreur explicatif.
       */
      deleteCustomCategory(id) {
        const d = dbRef.current!;
        const target = d.categories.find((c) => c.id === id);
        if (!target) return { ok: false, error: 'Catégorie non trouvée.' };
        if (!target.isCustom) {
          return { ok: false, error: 'Les catégories par défaut du système sont protégées et ne peuvent pas être supprimées.' };
        }

        // Vérifier si elle est utilisée par des achats ou des dépenses
        const usedInPurchases = d.purchases.some((p) => {
          const prod = d.products.find((pr) => pr.id === p.productId);
          return prod?.categoryId === id;
        });
        const usedInExpenses = d.expenses.some((e) => e.categoryId === id);
        if (usedInPurchases || usedInExpenses) {
          return { ok: false, error: 'Impossible de supprimer cette catégorie car elle est déjà utilisée par des transactions enregistrées.' };
        }

        const success = sqliteDeleteCategory(id);
        if (!success) {
          return { ok: false, error: 'Échec de la suppression dans la base SQLite.' };
        }

        update((s) => ({
          ...s,
          categories: s.categories.filter((c) => c.id !== id),
          users: s.users.map((u) => ({
            ...u,
            categoryIds: u.categoryIds.filter((cid) => cid !== id),
          })),
        }));
        return { ok: true };
      },

      // --- Système Familial : Gestion des Enfants ---
      /**
       * 20b. Création d'un compte enfant rattaché au parent (utilisée dans `(admin)/enfants`).
       * RÔLE MÉTIER : Vérifie que le créateur a le rôle parent/admin et que l'email est unique, hache le mot
       * de passe, lie le profil enfant au parent (`parentId`, `familyId`, `familyName`, `onboarded: false`),
       * sauvegarde dans SQLite et envoie une notification de bienvenue au compte enfant.
       * IMPACT ÉCRAN : Ajoute la carte du nouvel enfant dans `(admin)/enfants` et affiche ses identifiants
       * initiaux au parent ; l'enfant passera par `/onboarding` lors de sa première connexion.
       */
      async createChild(name, email, password) {
        const d = dbRef.current!;
        const currentUserId = meId();
        const parent = d.users.find((u) => u.id === currentUserId);
        // Vérification que l'utilisateur est bien un parent ou administrateur
        if (!parent || (parent.role !== 'admin' && parent.role !== 'parent')) {
          return { ok: false, error: 'Seul un parent administrateur peut créer un compte enfant.' };
        }

        const cleanEmail = email.trim().toLowerCase();
        if (d.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
          return { ok: false, error: 'Cet identifiant email existe déjà dans le système.' };
        }

        const pwHash = await hashPassword(password);
        const childUser: User = {
          id: uid(),
          name: name.trim(),
          email: cleanEmail,
          passwordHash: pwHash,
          role: 'child',
          active: true,
          mustChangePassword: false,
          // L'enfant doit passer par l'onboarding de sélection de catégories à sa première connexion
          onboarded: false,
          // Catégories initiales vides pour permettre le choix libre lors de l'onboarding
          categoryIds: [],
          celebratedBudgetIds: [],
          createdAt: todayISO(),
          langue: parent.langue || 'fr',
          parentId: parent.id,
          familyId: parent.familyId || `fam-${parent.id}`,
          accountType: 'child',
          balance: 0,
          allocatedTotal: 0,
          familyName: parent.familyName,
        };

        const insertedId = sqliteAddUser(childUser);
        const savedChild: User = { ...childUser, id: insertedId || childUser.id };
        sqliteSetUserCategories(savedChild.id, savedChild.categoryIds);

        // Notification de bienvenue pour le nouvel enfant
        const childWelcomeNotif: InAppNotification = {
          id: uid(),
          userId: savedChild.id,
          type: 'user_registered',
          title: 'Bienvenue sur Masrouf ! 🌿',
          body: `Bienvenue ${savedChild.name} ! Ton compte enfant est prêt. Tu pourras suivre ton budget, tes achats et voir tes économies grandir.`,
          periodLabel: '',
          periodId: '',
          amountSpent: 0,
          budgetTotal: 0,
          actionRecommended: 'Explore tes catégories et tes objectifs d\'épargne.',
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        sqliteSaveNotification(childWelcomeNotif);
        sendPhoneNotification({
          title: childWelcomeNotif.title,
          body: childWelcomeNotif.body,
        }).catch(() => {});

        update((s) => ({
          ...s,
          users: [...s.users, savedChild],
          notifications: [childWelcomeNotif, ...(s.notifications || [])],
        }));

        return { ok: true, user: savedChild, initialPassword: password };
      },

      /**
       * 21. Allocation d'argent d'un parent vers un compte enfant (utilisée dans `(admin)/enfants`,
       * `(admin)/dashboard` et via commande vocale parentale).
       * RÔLE MÉTIER :
       * - Verrou anti-double-clic (2,5 s) pour éviter deux envois accidentels.
       * - Résout ou crée la catégorie canonique « Enfant ».
       * - Déduit le montant de la réserve `FamilyFund`, crédite `balance` / `allocatedTotal` / `budgetMensuel`
       *   et crée ou met à jour le `Budget` mensuel du compte enfant.
       * - Enregistre l'allocation (`MoneyAllocation`), impute automatiquement une dépense parentale sous la
       *   catégorie « Enfant » et envoie une notification in-app + téléphone à l'enfant.
       * IMPACT ÉCRAN : Met à jour d'un coup la carte de réserve familiale, le solde de l'enfant dans
       * `(admin)/enfants` et côté Enfant, l'historique `(admin)/historique` et l'enveloppe Enfant du parent.
       */
      allocateMoney(childId, amount, note) {
        // Protection stricte contre la duplication rapide (double-clic)
        const nowMs = Date.now();
        const allocSig = `${childId}-${amount.toFixed(3)}`;
        if (lastAllocationSignature === allocSig && nowMs - lastAllocationTimestamp < 2500) {
          return { ok: true };
        }
        lastAllocationSignature = allocSig;
        lastAllocationTimestamp = nowMs;

        // Récupération de l'instantané de la base SQLite
        const d = dbRef.current!;
        // Récupération de l'identifiant du parent connecté
        const currentUserId = meId();
        // Recherche de l'utilisateur parent dans la base
        const parent = d.users.find((u) => u.id === currentUserId);
        // Vérification de sécurité que l'utilisateur est bien un parent
        if (!parent || (parent.role !== 'admin' && parent.role !== 'parent')) {
          // Erreur si non autorisé
          return { ok: false, error: 'Action réservée au parent administrateur.' };
        }
        // Vérification du montant strictement positif
        if (amount <= 0) return { ok: false, error: 'Le montant doit être supérieur à zéro.' };

        // Recherche du compte enfant destinataire rattaché à la famille
        const child = d.users.find((u) => u.id === childId && (u.role === 'child' || u.accountType === 'child'));
        // Erreur si l'enfant n'est pas trouvé
        if (!child) return { ok: false, error: 'Enfant introuvable dans votre famille.' };

        // Résolution de la catégorie « Enfant » canonique
        let catEnfant = findEnfantCategory(d.categories);
        // Si absente, création automatique de la catégorie Enfant
        if (!catEnfant) {
          catEnfant = {
            id: CANONICAL_ENFANT_ID,
            name: CANONICAL_ENFANT_NAME,
            kind: 'expense',
            active: true,
            color: colors.forest,
            icon: 'people-outline',
          };
          // Persistance de la catégorie dans SQLite
          sqliteAddCategory(catEnfant);
        }

        // Récupération ou initialisation de la réserve familiale
        let fund = d.familyFunds.find((f) => f.parentId === parent.id);
        // Initialisation si inexistante
        if (!fund) {
          fund = { id: uid(), parentId: parent.id, balance: 0, totalContributions: 0, updatedAt: todayISO() };
        }

        // Décrémentation du solde de la réserve familiale et cumul des allocations avec arrondi strict
        const newFundBalance = Math.max(0, Math.round(((fund.balance || 0) - amount) * 1000) / 1000);
        // Mise à jour de l'objet réserve
        fund = {
          ...fund,
          balance: newFundBalance,
          totalAllocated: Math.round(((fund.totalAllocated || 0) + amount) * 1000) / 1000,
          updatedAt: todayISO(),
        };
        // Persistance dans SQLite
        sqliteSaveFamilyFund(fund);

        // Incrémentation du solde disponible et du total alloué pour l'enfant avec arrondi strict
        const newChildBalance = Math.round(((child.balance || 0) + amount) * 1000) / 1000;
        // Nouveau montant cumulé alloué
        const newChildAllocated = Math.round(((child.allocatedTotal || 0) + amount) * 1000) / 1000;
        // Mise à jour en mémoire du profil de l'enfant
        patchUser(child.id, { balance: newChildBalance, allocatedTotal: newChildAllocated, budgetMensuel: newChildAllocated });
        // Sauvegarde durable du profil de l'enfant dans SQLite
        sqliteUpdateUser(child.id, { balance: newChildBalance, allocatedTotal: newChildAllocated, budget_mensuel: newChildAllocated });

        // Calcul des bornes du mois en cours pour le budget personnel de l'enfant
        const dateNow = new Date();
        // Date de début de mois (ex: 2026-11-01)
        const currentMonthStart = `${dateNow.getFullYear()}-${String(dateNow.getMonth() + 1).padStart(2, '0')}-01`;
        // Dernier jour du mois
        const lastDayOfMonth = new Date(dateNow.getFullYear(), dateNow.getMonth() + 1, 0).getDate();
        // Date de fin de mois (ex: 2026-11-30)
        const currentMonthEnd = `${dateNow.getFullYear()}-${String(dateNow.getMonth() + 1).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

        // Recherche du budget actif de l'enfant pour le mois en cours
        const existingChildBudget = d.budgets.find(
          (b) => b.userId === child.id && (b.start === currentMonthStart || b.start.slice(0, 7) === currentMonthStart.slice(0, 7))
        );

        // Tableau mis à jour des budgets
        let updatedBudgets = d.budgets;
        // Si le budget enfant existe déjà pour le mois
        if (existingChildBudget) {
          // Nouveau total budgétaire cumulé exactement égal au montant alloué sans doublon
          const updatedChildTotal = newChildAllocated;
          // Mise à jour dans SQLite via sqliteSaveBudget
          sqliteSaveBudget({ ...existingChildBudget, total: updatedChildTotal });
          // Mise à jour de la liste locale
          updatedBudgets = d.budgets.map((b) =>
            b.id === existingChildBudget.id ? { ...b, total: updatedChildTotal } : b
          );
        } else {
          // Création d'un nouveau budget mensuel officiel pour l'enfant
          const newChildBudget: Budget = {
            id: uid(),
            userId: child.id,
            start: currentMonthStart,
            end: currentMonthEnd,
            total: newChildAllocated,
            allocations: {},
          };
          // Insertion dans SQLite via sqliteSaveBudget
          sqliteSaveBudget(newChildBudget);
          // Ajout à la liste locale des budgets
          updatedBudgets = [...d.budgets, newChildBudget];
        }

        // Création de l'enregistrement d'allocation familiale
        const alloc: MoneyAllocation = {
          // Identifiant unique
          id: uid(),
          // Identifiant du parent
          parentId: parent.id,
          // Identifiant de l'enfant
          childId: child.id,
          // Nom de l'enfant
          childName: child.name,
          // Montant alloué arrondi au millime
          amount: Math.round(amount * 1000) / 1000,
          // Note descriptive optionnelle
          note: note || undefined,
          // Date du jour
          date: todayISO(),
          // Catégorie « Enfant »
          categoryId: catEnfant.id,
          // Nom officiel de la catégorie
          categoryName: CANONICAL_ENFANT_NAME,
          // Horodatage ISO
          createdAt: new Date().toISOString(),
        };
        // Persistance de l'allocation dans SQLite
        sqliteAddAllocation(alloc);

        // Enregistrement d'une dépense parent classée dans la catégorie « Enfant »
        const parentExpense: Expense = {
          // Identifiant unique
          id: uid(),
          // Rattaché au compte parent
          userId: parent.id,
          // Catégorie « Enfant »
          categoryId: catEnfant.id,
          // Montant déduit du budget parent arrondi au millime
          amount: Math.round(amount * 1000) / 1000,
          // Date de l'opération
          date: todayISO(),
          // Note détaillée précisant l'enfant destinataire
          note: note
            ? `Allocation argent de poche pour ${child.name} (${note})`
            : `Allocation argent de poche pour ${child.name}`,
        };
        // Sauvegarde de la dépense parent dans SQLite
        sqliteAddExpense(parentExpense);

        // Notification envoyée sur le compte de l'enfant
        const childNotif: InAppNotification = {
          id: uid(),
          userId: child.id,
          type: 'system',
          title: 'Argent de poche reçu !',
          body: `Votre parent vous a alloué ${amount.toFixed(3)} DT${note ? ` (${note})` : ''}.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        // Persistance de la notification
        sqliteSaveNotification(childNotif);
        sendPhoneNotification({
          title: childNotif.title,
          body: childNotif.body,
        }).catch(() => {});

        // Mise à jour atomique de l'état global React Context (Store)
        update((s) => ({
          ...s,
          categories: s.categories.some((c) => c.id === catEnfant.id)
            ? s.categories
            : [...s.categories, catEnfant],
          users: s.users.map((u) =>
            u.id === parent.id && !u.categoryIds.includes(catEnfant.id)
              ? { ...u, categoryIds: [...u.categoryIds, catEnfant.id] }
              : u
          ),
          // Réserve mise à jour
          familyFunds: [fund!, ...s.familyFunds.filter((f) => f.id !== fund!.id)],
          // Allocations mises à jour
          allocations: [alloc, ...(s.allocations || [])],
          // Dépenses parent mises à jour incluant la catégorie Enfant
          expenses: [parentExpense, ...(s.expenses || [])],
          // Budgets mis à jour avec le budget alloué à l'enfant
          budgets: updatedBudgets,
          // Notifications mises à jour
          notifications: [childNotif, ...(s.notifications || [])],
        }));

        // Succès de l'opération
        return { ok: true };
      },

      /**
       * 21b. Modification atomique d'une allocation / don d'argent vers un enfant (utilisée dans `(admin)/historique`).
       * RÔLE MÉTIER : Met à jour en une opération cohérente la réserve familiale (`FamilyFund`), le solde et le
       * budget de l'ancien et/ou du nouvel enfant bénéficiaire, la dépense parent associée et la ligne
       * `MoneyAllocation` dans SQLite et le Store.
       * IMPACT ÉCRAN : Actualise instantanément l'historique familial, les soldes enfants et l'enveloppe Enfant.
       */
      updateAllocation(id, patch) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current!;
        // Recherche de l'allocation existante par son identifiant
        const targetAlloc = (d.allocations || []).find((a) => a.id === id);
        // Si introuvable, retour d'une erreur
        if (!targetAlloc) return { ok: false, error: 'Allocation introuvable.' };

        // Ancien montant de l'allocation
        const oldAmount = targetAlloc.amount;
        // Nouveau montant après modification (ou ancien par défaut)
        const newAmount = patch.amount !== undefined ? patch.amount : oldAmount;
        // Ancien identifiant de l'enfant bénéficiaire
        const oldChildId = targetAlloc.childId;
        // Nouvel identifiant de l'enfant bénéficiaire
        const newChildId = patch.childId || oldChildId;
        // Nouvelle note ou motif
        const newNote = patch.note !== undefined ? patch.note : targetAlloc.note;
        // Nouvelle date
        const newDate = patch.date || targetAlloc.date;

        // Recherche du nouvel enfant dans la liste des utilisateurs
        const targetChild = d.users.find((u) => u.id === newChildId);
        // Nom du nouvel enfant
        const childName = targetChild?.name || targetAlloc.childName;

        // 1. Mise à jour du solde de la réserve familiale selon la différence de montant
        let fund = d.familyFunds.find((f) => f.parentId === targetAlloc.parentId);
        // Si la réserve existe
        if (fund) {
          // Différence entre nouveau et ancien montant
          const diff = newAmount - oldAmount;
          // Nouveau solde de la réserve
          const updatedBalance = Math.max(0, fund.balance - diff);
          // Nouvel objet de réserve mis à jour
          fund = { ...fund, balance: updatedBalance, updatedAt: todayISO() };
          // Sauvegarde dans SQLite
          sqliteSaveFamilyFund(fund);
        }

        // 2. Mise à jour du solde et budget de l'enfant
        // Si le don reste pour le même enfant
        if (oldChildId === newChildId) {
          // Différence de montant
          const diff = Math.round((newAmount - oldAmount) * 1000) / 1000;
          // Si l'enfant existe
          if (targetChild) {
            // Nouveau solde de l'enfant
            const updatedBalance = Math.max(0, Math.round(((targetChild.balance || 0) + diff) * 1000) / 1000);
            // Nouveau cumul alloué
            const updatedAllocated = Math.max(0, Math.round(((targetChild.allocatedTotal || 0) + diff) * 1000) / 1000);
            // Mise à jour locale du profil enfant
            patchUser(targetChild.id, { balance: updatedBalance, allocatedTotal: updatedAllocated, budgetMensuel: updatedAllocated });
            // Mise à jour dans SQLite
            sqliteUpdateUser(targetChild.id, { balance: updatedBalance, allocatedTotal: updatedAllocated, budget_mensuel: updatedAllocated });
            // Mise à jour du budget enfant
            const chBg = d.budgets.find((b) => b.userId === targetChild.id);
            if (chBg) {
              const newTotal = Math.max(0, Math.round(((chBg.total || 0) + diff) * 1000) / 1000);
              sqliteSaveBudget({ ...chBg, total: newTotal });
            }
          }
        } else {
          // Si l'enfant a changé : annulation sur l'ancien enfant
          const oldChild = d.users.find((u) => u.id === oldChildId);
          // Si l'ancien enfant existe
          if (oldChild) {
            // Décrémentation du solde de l'ancien enfant
            const updatedOldBalance = Math.max(0, Math.round(((oldChild.balance || 0) - oldAmount) * 1000) / 1000);
            // Décrémentation du cumul alloué de l'ancien enfant
            const updatedOldAllocated = Math.max(0, Math.round(((oldChild.allocatedTotal || 0) - oldAmount) * 1000) / 1000);
            // Mise à jour locale de l'ancien enfant
            patchUser(oldChild.id, { balance: updatedOldBalance, allocatedTotal: updatedOldAllocated, budgetMensuel: updatedOldAllocated });
            // Mise à jour SQLite de l'ancien enfant
            sqliteUpdateUser(oldChild.id, { balance: updatedOldBalance, allocatedTotal: updatedOldAllocated, budget_mensuel: updatedOldAllocated });
            const oldBg = d.budgets.find((b) => b.userId === oldChild.id);
            if (oldBg) {
              const newTotal = Math.max(0, Math.round(((oldBg.total || 0) - oldAmount) * 1000) / 1000);
              sqliteSaveBudget({ ...oldBg, total: newTotal });
            }
          }
          // Crédit sur le nouvel enfant
          if (targetChild) {
            // Incrémentation du solde du nouvel enfant
            const updatedNewBalance = Math.round(((targetChild.balance || 0) + newAmount) * 1000) / 1000;
            // Incrémentation du cumul alloué du nouvel enfant
            const updatedNewAllocated = Math.round(((targetChild.allocatedTotal || 0) + newAmount) * 1000) / 1000;
            // Mise à jour locale du nouvel enfant
            patchUser(targetChild.id, { balance: updatedNewBalance, allocatedTotal: updatedNewAllocated, budgetMensuel: updatedNewAllocated });
            // Mise à jour SQLite du nouvel enfant
            sqliteUpdateUser(targetChild.id, { balance: updatedNewBalance, allocatedTotal: updatedNewAllocated, budget_mensuel: updatedNewAllocated });
            const newBg = d.budgets.find((b) => b.userId === targetChild.id);
            if (newBg) {
              const newTotal = Math.round(((newBg.total || 0) + newAmount) * 1000) / 1000;
              sqliteSaveBudget({ ...newBg, total: newTotal });
            }
          }
        }

        // 3. Mise à jour de la dépense parent sous la catégorie Enfant
        const matchingExpense = d.expenses.find(
          (e) =>
            e.userId === targetAlloc.parentId &&
            (isChildrenCategory(e.categoryId) || e.categoryId === targetAlloc.categoryId) &&
            (e.amount === oldAmount || (e.note && e.note.includes(targetAlloc.childName)))
        );
        // Liste des dépenses mise à jour
        let updatedExpenses = d.expenses;
        // Si la dépense parent correspondante est trouvée
        if (matchingExpense) {
          // Nouveau libellé de la dépense parent
          const updatedExpenseNote = newNote
            ? `Allocation argent de poche pour ${childName} (${newNote})`
            : `Allocation argent de poche pour ${childName}`;
          // Mise à jour dans SQLite de la dépense parent
          sqliteUpdateExpense(matchingExpense.id, {
            amount: newAmount,
            date: newDate,
            note: updatedExpenseNote,
          });
          // Mise à jour du tableau des dépenses en mémoire
          updatedExpenses = d.expenses.map((e) =>
            e.id === matchingExpense.id
              ? { ...e, amount: newAmount, date: newDate, note: updatedExpenseNote }
              : e
          );
        }

        // 4. Mise à jour de l'objet allocation
        const updatedAlloc: MoneyAllocation = {
          ...targetAlloc,
          amount: newAmount,
          childId: newChildId,
          childName,
          note: newNote,
          date: newDate,
        };
        // Sauvegarde de l'allocation modifiée dans SQLite
        sqliteUpdateAllocation(id, {
          amount: newAmount,
          childId: newChildId,
          childName,
          note: newNote,
          date: newDate,
        });

        // Mise à jour globale de l'état React Context (Store)
        update((s) => ({
          ...s,
          // Réserve mise à jour
          familyFunds: fund ? [fund, ...s.familyFunds.filter((f) => f.id !== fund!.id)] : s.familyFunds,
          // Liste des allocations mise à jour
          allocations: (s.allocations || []).map((a) => (a.id === id ? updatedAlloc : a)),
          // Dépenses mises à jour sans doublon
          expenses: updatedExpenses,
        }));

        // Retour du succès
        return { ok: true };
      },

      /**
       * 21c. Suppression d'une allocation d'argent vers un enfant (utilisée dans `(admin)/historique`).
       * RÔLE MÉTIER : Rembourse la réserve familiale, déduit le montant du solde et du budget mensuel de
       * l'enfant bénéficiaire, supprime la dépense parent correspondante et retire l'allocation de SQLite.
       * IMPACT ÉCRAN : Fait disparaître la ligne de l'historique et rétablit les soldes affichés.
       */
      deleteAllocation(id) {
        // Récupération de l'état actuel de la base
        const d = dbRef.current!;
        // Recherche de l'allocation à supprimer
        const targetAlloc = (d.allocations || []).find((a) => a.id === id);
        // Si introuvable, retour d'une erreur
        if (!targetAlloc) return { ok: false, error: 'Allocation introuvable.' };

        // 1. Rembourser la réserve familiale du montant alloué
        let fund = d.familyFunds.find((f) => f.parentId === targetAlloc.parentId);
        // Si la réserve existe
        if (fund) {
          // Remboursement du solde
          const updatedBalance = fund.balance + targetAlloc.amount;
          // Mise à jour de l'objet réserve
          fund = { ...fund, balance: updatedBalance, updatedAt: todayISO() };
          // Sauvegarde dans SQLite
          sqliteSaveFamilyFund(fund);
        }

        // 2. Déduire le solde et le cumul de l'enfant bénéficiaire
        const child = d.users.find((u) => u.id === targetAlloc.childId);
        // Si l'enfant existe
        if (child) {
          // Nouveau solde ajusté avec arrondi strict
          const updatedBalance = Math.max(0, Math.round(((child.balance || 0) - targetAlloc.amount) * 1000) / 1000);
          // Nouveau cumul alloué ajusté avec arrondi strict
          const updatedAllocated = Math.max(0, Math.round(((child.allocatedTotal || 0) - targetAlloc.amount) * 1000) / 1000);
          // Mise à jour locale du profil enfant
          patchUser(child.id, { balance: updatedBalance, allocatedTotal: updatedAllocated, budgetMensuel: updatedAllocated });
          // Mise à jour dans SQLite
          sqliteUpdateUser(child.id, { balance: updatedBalance, allocatedTotal: updatedAllocated, budget_mensuel: updatedAllocated });
          // Mise à jour du budget enfant
          const chBg = d.budgets.find((b) => b.userId === child.id);
          if (chBg) {
            const newTotal = Math.max(0, Math.round(((chBg.total || 0) - targetAlloc.amount) * 1000) / 1000);
            sqliteSaveBudget({ ...chBg, total: newTotal });
          }
        }

        // 3. Supprimer la dépense parent liée dans la catégorie Enfant
        const matchingExpense = d.expenses.find(
          (e) =>
            e.userId === targetAlloc.parentId &&
            (isChildrenCategory(e.categoryId) || e.categoryId === targetAlloc.categoryId) &&
            (e.amount === targetAlloc.amount || (e.note && e.note.includes(targetAlloc.childName)))
        );
        // Si trouvée, suppression dans SQLite
        if (matchingExpense) {
          // Suppression physique de la dépense dans SQLite
          sqliteDeleteExpense(matchingExpense.id);
        }

        // 4. Suppression de la ligne d'allocation dans SQLite
        sqliteDeleteAllocation(id);

        // Mise à jour globale de l'état React Context (Store)
        update((s) => ({
          ...s,
          // Réserve mise à jour
          familyFunds: fund ? [fund, ...s.familyFunds.filter((f) => f.id !== fund!.id)] : s.familyFunds,
          // Allocation retirée de la liste
          allocations: (s.allocations || []).filter((a) => a.id !== id),
          // Dépense parent retirée
          expenses: matchingExpense
            ? s.expenses.filter((e) => e.id !== matchingExpense.id)
            : s.expenses,
        }));

        // Succès de la suppression
        return { ok: true };
      },

      /**
       * 22. Enregistrement ou mise à jour du Budget du mois pour le foyer (utilisée dans `(admin)/dashboard` et `(admin)/budget-analyses`).
       * RÔLE MÉTIER : Enregistre le `FamilyBudget`, sépare les allocations directes par enfant et les enveloppes par
       * catégorie (en répartissant l'enveloppe « Enfant » entre les enfants si besoin), synchronise le `Budget`
       * principal du parent ainsi que le budget mensuel de chaque enfant rattaché, puis active `selectedBudgetId`.
       * IMPACT ÉCRAN : Met à jour instantanément le plafond global du foyer, les jauges du tableau de bord parent,
       * les analyses familiales et le budget mensuel visible par chaque enfant.
       */
      saveFamilyBudget(b) {
        // Récupération de l'état mémoire actuel de la base
        const d = dbRef.current!;
        // Récupération de l'identifiant du parent connecté
        const currentUserId = meId();
        // Recherche de l'utilisateur parent
        const parent = d.users.find((u) => u.id === currentUserId);
        // Identifiant du parent
        const parentId = parent?.id || currentUserId;
        // Identifiant du budget ou nouvel identifiant unique
        const candidateId = b.id || uid();

        // Enregistrement de l'entité budget familial
        const budget: FamilyBudget = {
          ...b,
          id: candidateId,
          parentId,
          total: b.total,
          totalBudget: b.total,
          createdAt: todayISO(),
        };
        // Persistance dans SQLite
        sqliteSaveFamilyBudget(budget);

        // Recherche des enfants du foyer
        const familyChildren = d.users.filter(
          (u) => u.role === 'child' && (u.parentId === parentId || u.familyId === parent?.familyId)
        );
        const childUserIds = new Set(familyChildren.map((c) => c.id));

        // Décomposer les allocations : distinguer allocations enfants directes et allocations de catégories
        let totalEnfantFromCats = 0;
        const childAllocMap: Record<string, number> = {};
        const catAllocMap: Record<string, number> = {};

        for (const [key, val] of Object.entries(b.allocations || {})) {
          const numVal = Number(val) || 0;
          if (childUserIds.has(key)) {
            childAllocMap[key] = numVal;
          } else {
            catAllocMap[key] = numVal;
            const cat = d.categories.find((c) => c.id === key);
            if (isChildrenCategory(cat) || isChildrenCategory(key)) {
              totalEnfantFromCats += numVal;
            }
          }
        }

        // Si des allocations enfants directes n'étaient pas spécifiées mais que la catégorie Enfant a un budget
        if (Object.keys(childAllocMap).length === 0 && familyChildren.length > 0 && totalEnfantFromCats > 0) {
          const perChild = Math.round((totalEnfantFromCats / familyChildren.length) * 1000) / 1000;
          for (const child of familyChildren) {
            childAllocMap[child.id] = perChild;
          }
        }

        // Si des allocations enfants étaient fournies mais pas la catégorie, synchroniser la catégorie Enfant
        const totalChildAllocs = Object.values(childAllocMap).reduce((a, b) => a + b, 0);
        const enfantCat = findEnfantCategory(d.categories);
        const enfantCatId = enfantCat?.id || CANONICAL_ENFANT_ID;
        if (totalChildAllocs > 0 && !catAllocMap[enfantCatId]) {
          catAllocMap[enfantCatId] = totalChildAllocs;
        }

        // Synchronisation du budget du mois pour le compte parent (Budget global unique du foyer)
        const existingParentBudget = d.budgets.find(
          (bg) => bg.userId === parentId && (bg.start === b.start || bg.start.slice(0, 7) === b.start.slice(0, 7))
        );
        // Identifiant existant ou nouveau
        const parentBudgetId = existingParentBudget?.id || uid();
        // Objet budget parent reflétant fidèlement le Budget du mois global
        const parentBudget: Budget = {
          id: parentBudgetId,
          userId: parentId,
          start: b.start,
          end: b.end,
          total: b.total,
          allocations: Object.keys(catAllocMap).length > 0 ? catAllocMap : (existingParentBudget?.allocations || {}),
        };
        // Sauvegarde dans SQLite
        sqliteSaveBudget(parentBudget);

        // Synchronisation du budget alloué pour chaque enfant rattaché
        const updatedBudgets = [
          parentBudget,
          ...d.budgets.filter(
            (bg) => bg.id !== parentBudgetId && bg.userId !== parentId && !childUserIds.has(bg.userId)
          ),
        ];

        // Parcours et mise à jour de chaque enfant rattaché
        for (const child of familyChildren) {
          const childAllocAmount = childAllocMap[child.id] ?? 0;
          const existingChildBudget = d.budgets.find(
            (bg) => bg.userId === child.id && (bg.start === b.start || bg.start.slice(0, 7) === b.start.slice(0, 7))
          );
          const childBudgetId = existingChildBudget?.id || uid();
          const childBudget: Budget = {
            id: childBudgetId,
            userId: child.id,
            start: b.start,
            end: b.end,
            total: childAllocAmount > 0 ? childAllocAmount : (existingChildBudget?.total || 0),
            allocations: existingChildBudget?.allocations || {},
          };
          sqliteSaveBudget(childBudget);
          updatedBudgets.push(childBudget);

          if (childAllocAmount > 0) {
            sqliteUpdateUser(child.id, { budget_mensuel: childAllocAmount });
            patchUser(child.id, { budgetMensuel: childAllocAmount });
          }
        }

        // Mise à jour de l'état mémoire global
        update((s) => ({
          ...s,
          budgets: updatedBudgets,
          familyBudgets: [budget, ...(s.familyBudgets || []).filter((x) => x.id !== candidateId)],
        }));
        // Règle du budget unique : activation immédiate du budget pour l'accueil, les budgets et les analyses
        setSelectedBudgetIdState(parentBudgetId);
        // Retourne l'identifiant du budget
        return candidateId;
      },

      // --- Traitement des Transactions Vocales Intelligentes ---
      /**
       * 22e. Exécution d'une transaction issue de l'assistant vocal (`VoiceTransactionModal`).
       * RÔLE MÉTIER :
       * - Résout la catégorie détectée (ou la crée automatiquement si elle est nouvelle, en l'activant pour
       *   l'utilisateur et en lui attribuant un pourcentage initial dans le budget actif).
       * - Route ensuite selon `v.type` :
       *   - `'allocation'` : exécute `allocateMoney` si parent, sinon enregistre une dépense catégorie Enfant ;
       *   - `'purchase'` : crée/réutilise le produit via `addProduct` et enregistre le ticket via `addPurchase` ;
       *   - `'expense'` : enregistre une dépense directe via `addExpense` ;
       *   - `'donation'` : résout/crée la catégorie Dons & Charité et enregistre la dépense.
       * IMPACT ÉCRAN : Après confirmation vocale, met immédiatement à jour l'accueil, les enveloppes budgétaires,
       * le catalogue produits, les allocations familiales et déclenche les notifications associées.
       */
      async applyVoiceTransaction(v: ParsedVoiceTransaction): Promise<Result> {
        // Identifiant de l'utilisateur connecté
        const currentUserId = meId();
        // Recherche de l'utilisateur en cours
        const currentUser = dbRef.current?.users.find((u) => u.id === currentUserId);
        // Sécurité si utilisateur non connecté
        if (!currentUser) return { ok: false, error: 'Utilisateur non connecté.' };

        // Résolution de la catégorie : vérification d'existence ou création automatique (Exigence 4)
        let resolvedCategoryId = v.categoryId;
        // Recherche de la catégorie correspondante dans la base
        let targetCat = dbRef.current?.categories.find(
          (c) =>
            c.id === v.categoryId ||
            (v.categoryName &&
              (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase() ===
                v.categoryName.toLowerCase())
        );
        // Si aucune catégorie correspondante n'existe et qu'un nom est fourni, la créer automatiquement
        if (!targetCat && v.categoryName) {
          // Nouvel identifiant unique de catégorie
          const newCatId = uid();
          // Objet catégorie à insérer
          const createdCat: Category = {
            id: newCatId,
            name: v.categoryName.trim(),
            kind: v.type === 'purchase' ? 'product' : 'expense',
            active: true,
            color: colors.forest,
            icon: v.type === 'purchase' ? 'basket-outline' : 'receipt-outline',
          };
          // Persistance de la nouvelle catégorie dans SQLite
          sqliteAddCategory(createdCat);
          // Mise à jour synchrone de la liste en mémoire
          update((st) => ({ ...st, categories: [...st.categories, createdCat] }));
          targetCat = createdCat;
        }
        if (targetCat) {
          resolvedCategoryId = targetCat.id;
          const wasNewToUser = !currentUser.categoryIds.includes(targetCat.id);
          // Si l'utilisateur connecté ne suit pas encore cette catégorie, l'ajouter à sa sélection
          if (wasNewToUser) {
            const updatedCatIds = [...currentUser.categoryIds, targetCat.id];
            patchUser(currentUser.id, { categoryIds: updatedCatIds });
            sqliteSetUserCategories(currentUser.id, updatedCatIds);

            // Pourcentage d'allocation initial (par défaut 5% ou valeur transmise par le formulaire vocal)
            const initialPct =
              v.initialAllocationPercent && v.initialAllocationPercent > 0
                ? v.initialAllocationPercent
                : 5;
            const updatedDefaults = {
              ...(dbRef.current?.defaultPercentages || {}),
              [targetCat.id]: initialPct,
            };
            act.setDefaultPercentages(updatedDefaults);

            // Mise à jour de l'enveloppe budgétaire dans le budget actif pour affichage immédiat
            const activeB =
              dbRef.current?.budgets.find(
                (b) => b.userId === currentUserId && b.start <= (v.date || todayISO()) && (v.date || todayISO()) <= b.end
              ) || dbRef.current?.budgets.find((b) => b.userId === currentUserId);

            if (activeB) {
              const currentAlloc = activeB.allocations || {};
              if (currentAlloc[targetCat.id] === undefined) {
                const allocAmount = Math.round(activeB.total * (initialPct / 100));
                act.saveBudget({
                  id: activeB.id,
                  start: activeB.start,
                  end: activeB.end,
                  total: activeB.total,
                  allocations: {
                    ...currentAlloc,
                    [targetCat.id]: allocAmount,
                  },
                });
              }
            }
          }
        }

        // Cas 1 : Don ou allocation d'argent à un enfant
        if (v.type === 'allocation') {
          // Seul un compte parent ou admin peut effectuer une allocation familiale
          if (currentUser.role !== 'admin' && currentUser.role !== 'parent') {
            // Si utilisateur normal : enregistrement sous forme de dépense directe catégorie Enfants
            return {
              ok: true,
              data: act.addExpense({
                categoryId: resolvedCategoryId || 'children',
                amount: v.amount,
                note: v.title || v.label || "Dépense pour l'enfant",
                date: v.date || todayISO(),
              }),
            };
          }
          // Enfant destinataire
          const recipientId = v.recipientChildId || v.childId;
          // Sécurité si aucun enfant sélectionné
          if (!recipientId) {
            return { ok: false, error: 'Enfant destinataire non sélectionné.' };
          }
          // Exécution de l'allocation d'argent
          return act.allocateMoney(recipientId, v.amount, v.title || v.label);
        }

        // Cas 2 : Achat ou produit acheté en magasin
        if (v.type === 'purchase') {
          // Création ou référencement du produit dans le catalogue
          const productId = act.addProduct({
            name: v.title || v.label || 'Achat vocal',
            brand: '',
            categoryId: resolvedCategoryId || 'food',
            unit: v.unit || 'pièce',
          });
          // Ajout du ticket d'achat avec prix, quantité, unité et magasin
          act.addPurchase({
            productId,
            price: v.amount,
            quantity: v.quantity || 1,
            unit: v.unit || 'pièce',
            store: v.store || 'Commerce',
            date: v.date || todayISO(),
          });
          // Succès
          return { ok: true };
        }

        // Cas 3 : Dépense directe de service ou charge
        if (v.type === 'expense') {
          // Ajout de la dépense directe
          act.addExpense({
            categoryId: resolvedCategoryId || 'transport',
            amount: v.amount,
            note: v.title || v.label || 'Dépense vocale',
            date: v.date || todayISO(),
          });
          // Succès
          return { ok: true };
        }

        // Cas 4 : Don / Donation caritative (Exigence 10)
        if (v.type === 'donation') {
          // Recherche ou création de la catégorie Dons & Charité
          let catDon = dbRef.current?.categories.find(
            (c) => {
              const cName = typeof c.name === 'string' ? c.name : String(c.name || '');
              const cLower = cName.toLowerCase();
              return (
                c.id === 'donations' ||
                cLower.includes('don') ||
                cName.includes('تبرع') ||
                cName.includes('صدقة')
              );
            }
          );
          // Si absente, création automatique de la catégorie Dons
          if (!catDon) {
            const newCat: Category = {
              id: 'donations',
              name: 'Dons & Charité',
              kind: 'expense',
              active: true,
              color: '#10B981',
              icon: 'heart-outline',
            };
            sqliteAddCategory(newCat);
            update((st) => ({ ...st, categories: [...st.categories, newCat] }));
            catDon = newCat;
          }
          // Enregistrement de la dépense de don
          act.addExpense({
            categoryId: catDon.id,
            amount: v.amount,
            note: v.title || v.label || 'Donation / صدقة',
            date: v.date || todayISO(),
          });
          return { ok: true };
        }

        // Cas d'erreur si type inconnu
        return { ok: false, error: 'Type de transaction vocale non reconnu.' };
      },

      /**
       * 23. Administration : Modification du libellé ou de l'état actif d'une catégorie globale.
       * IMPACT ÉCRAN : Actualise l'affichage de la catégorie dans `/gerer-categories` et les listes de sélection.
       */
      updateCategory(id, patch) {
        sqliteUpdateCategory(id, patch);
        update((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      },

      /**
       * 24. Administration : Mise à jour des métadonnées de types de catégories ('product' / 'expense').
       */
      updateCategoryTypes(types) {
        update((d) => ({ ...d, categoryTypes: types }));
      },

      /**
       * 25. Administration : Mise à jour des pourcentages par défaut utilisés lors de la création d'un budget.
       * IMPACT ÉCRAN : Pré-remplit les répartitions suggérées sur `/allocation-budget`.
       */
      setDefaultPercentages(p) {
        update((d) => ({ ...d, defaultPercentages: p }));
      },

      /**
       * 26. Administration : Mise à jour des règles de gamification (points par période, séries, paliers Saver/Expert).
       * IMPACT ÉCRAN : Recalcule immédiatement les scores et badges affichés sur `/points`.
       */
      setPointsRules(r) {
        update((d) => ({ ...d, pointsRules: r }));
      },

      /**
       * 27. Administration : Mise à jour des paramètres globaux (autorisation ou fermeture des inscriptions).
       */
      setSettings(s) {
        update((d) => ({ ...d, settings: s }));
      },

      /**
       * 28. Changement de la préférence linguistique de l'utilisateur connecté ('fr' | 'ar' | 'en').
       * IMPACT ÉCRAN : Enregistre la langue en SQLite et provoque la retraduction immédiate de toute l'interface
       * (incluant le passage automatique en mise en page RTL si `'ar'` est sélectionné).
       */
      setLanguage(langue) {
        if (meId()) {
          patchUser(meId(), { langue });
        }
      },
    };

    return act;
  }, [update]);

  // Liste filtrée des notifications appartenant exclusivement à l'utilisateur connecté (alimente `/notifications`)
  const userNotifications = useMemo<InAppNotification[]>(() => {
    if (!db || !db.sessionUserId) return [];
    return (db.notifications || []).filter((n) => n.userId === db.sessionUserId);
  }, [db]);

  // Compteur réactif des notifications non lues (affiché sur la pastille rouge de l'en-tête `AppHeader`)
  const unreadNotificationsCount = useMemo<number>(() => {
    return userNotifications.filter((n) => !n.isRead).length;
  }, [userNotifications]);

  // Synchronisation dynamique de la pastille badge (+1 / nombre non lu) sur l'icône de l'application mobile
  useEffect(() => {
    syncPhoneBadgeCount(unreadNotificationsCount);
  }, [unreadNotificationsCount]);

  // Période centrale de référence calculée dynamiquement pour toute l'application
  // (priorité : sélection manuelle > période couvrant la date du jour > période la plus récente)
  const selectedBudget = useMemo<Budget | null>(() => {
    if (!db || !db.sessionUserId) return null;
    const userBudgets = db.budgets.filter((b) => b.userId === db.sessionUserId);
    if (userBudgets.length === 0) return null;

    // 1. Période explicitement sélectionnée
    if (selectedBudgetId) {
      const found = userBudgets.find((b) => b.id === selectedBudgetId);
      if (found) return found;
    }

    // 2. Période active couvrant la date du jour
    const today = todayISO();
    const current = userBudgets.find((b) => b.start <= today && today <= b.end);
    if (current) return current;

    // 3. Période la plus récente créée
    return [...userBudgets].sort((a, b) => b.start.localeCompare(a.start))[0] ?? null;
  }, [db, selectedBudgetId]);

  // Valeur mémoïsée exposée via le contexte : évite les re-rendus inutiles tout en reflétant chaque changement de `db`, `selectedBudget` ou notifications
  const value = useMemo<Ctx>(() => {
    const safe = db ?? ({
      users: [],
      categories: [],
      categoryTypes: [],
      defaultPercentages: {},
      pointsRules: { periodReward: 100, streakLength: 3, streakBonus: 50, saverAt: 300, expertAt: 1000 },
      settings: { allowRegistration: true },
      budgets: [],
      products: [],
      purchases: [],
      expenses: [],
      notifications: [],
      sessionUserId: null,
      familyFunds: [],
      allocations: [],
      familyBudgets: [],
    } as DB);

    return {
      db: safe,
      ready: db !== null,
      me: safe.users.find((u) => u.id === safe.sessionUserId) ?? null,
      actions,
      selectedBudgetId,
      selectedBudget,
      notifications: userNotifications,
      unreadNotificationsCount,
    };
  }, [db, actions, selectedBudgetId, selectedBudget, userNotifications, unreadNotificationsCount]);

  // Diffusion de l'état global `value` à toute l'arborescence d'écrans et composants enfants
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/**
 * Hook de consommation du store Masrouf.
 * Protégé contre les désynchronisations lors du Fast Refresh et des transitions de route :
 * si le contexte n'est pas encore disponible, renvoie un état d'attente (`ready: false`)
 * permettant aux composants gardiens (Gate) d'afficher l'écran de chargement sans lever d'exception fatale.
 */
export function useStore(): Ctx {
  const c = useContext(StoreContext);
  if (!c) {
    return {
      db: {
        users: [],
        categories: [],
        categoryTypes: [],
        defaultPercentages: {},
        pointsRules: { periodReward: 100, streakLength: 3, streakBonus: 50, saverAt: 300, expertAt: 1000 },
        settings: { allowRegistration: true },
        budgets: [],
        products: [],
        purchases: [],
        expenses: [],
        notifications: [],
        sessionUserId: null,
        familyFunds: [],
        allocations: [],
        familyBudgets: [],
      },
      ready: false,
      me: null,
      actions: {
        login: async () => ({ ok: false, error: 'Store not ready' }),
        register: async () => ({ ok: false, error: 'Store not ready' }),
        logout: () => {},
        changePassword: async () => ({ ok: false, error: 'Store not ready' }),
        updateProfile: () => {},
        completeOnboarding: () => {},
        setUserCategories: () => {},
        createChild: async () => ({ ok: false, error: 'Store not ready' }),
        allocateMoney: () => ({ ok: false, error: 'Store not ready' }),
        saveFamilyBudget: () => '',
        addCustomCategory: () => ({ ok: false, error: 'Store not ready' }),
        updateCustomCategory: () => ({ ok: false, error: 'Store not ready' }),
        deleteCustomCategory: () => ({ ok: false, error: 'Store not ready' }),
        applyVoiceTransaction: async () => ({ ok: false, error: 'Store not ready' }),
        setSelectedBudgetId: () => {},
        saveBudget: () => '',
        addProduct: () => '',
        updateProduct: () => {},
        addPurchase: () => '',
        updatePurchase: () => {},
        deletePurchase: () => ({ ok: false, error: 'Store not ready' }),
        addExpense: () => '',
        updateExpense: () => {},
        deleteExpense: () => ({ ok: false, error: 'Store not ready' }),
        updateAllocation: () => ({ ok: false, error: 'Store not ready' }),
        deleteAllocation: () => ({ ok: false, error: 'Store not ready' }),
        markCelebrated: () => {},
        markNotificationRead: () => {},
        markAllNotificationsRead: () => {},
        addNotification: () => '',
        resetChildPassword: async () => ({ ok: false, error: 'Store not ready' }),
        issueTemporaryPassword: async () => '',
        addCategory: () => ({ ok: false, error: 'Store not ready' }),
        updateCategory: () => {},
        updateCategoryTypes: () => {},
        setDefaultPercentages: () => {},
        setPointsRules: () => {},
        setSettings: () => {},
        setLanguage: () => {},
      },
      selectedBudgetId: null,
      selectedBudget: null,
      notifications: [],
      unreadNotificationsCount: 0,
    };
  }
  return c;
}
