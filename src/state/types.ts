/**
 * FICHIER : src/state/types.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-064
 * MODULE : Types Métier et Interfaces de Données TypeScript
 *
 * MISSION DU FICHIER :
 * Centraliser la totalité des contrats de données TypeScript (types union et interfaces)
 * utilisés à travers le Store React, la passerelle SQLite, les sélecteurs analytiques,
 * l'amorçage initial (seed) et l'ensemble des écrans et composants de Masrouf.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * - Garantit la cohérence stricte des structures de données entre SQLite (`sqlite-bridge.ts`),
 *   le miroir AsyncStorage (`store.tsx`), les calculs purs (`selectors.ts`) et l'UI.
 * - Prévient les erreurs de champs manquants ou mal typés lors des opérations familiales,
 *   des transactions vocales, de la gamification et du suivi budgétaire en millimes/DT.
 *
 * IMPACT SUR L'INTERFACE / CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Ce fichier n'affiche aucun élément visuel direct (aucun composant JSX), mais chaque
 *   propriété définie ici pilote directement ce qui apparaît à l'écran : libellés et couleurs
 *   des catégories, cartes de solde enfant, barres de progression budgétaire, alertes in-app,
 *   historique d'allocations familiales et formulaires de confirmation vocale.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 * - Aucun import externe ou interne : fichier 100 % déclaratif en TypeScript pur
 *   (zéro dépendance circulaire, importable depuis n'importe quelle couche).
 *
 * RÔLE DU MODULE :
 * Définit la structure des données métier de l'application Masrouf et le typage strict
 * des entités persistées dans SQLite / le Store :
 * - `Role` : rôles réels ('user' utilisateur standard, 'parent' parent gestionnaire familial, 'child' enfant, plus alias historique 'admin').
 * - `CategoryKind` : nature de la catégorie ('product' pour article physique, 'expense' pour charge pure).
 * - `User` : profil utilisateur (identifiants, hachage de mot de passe, statut actif, mot de passe temporaire, catégories suivies, lien familial `parentId`/`familyId`).
 * - `Category` : catégorie budgétaire du catalogue global.
 * - `Budget` : période budgétaire avec dates de début/fin, plafond total et enveloppes allouées.
 * - `Product` : article physique suivi (nom, marque, catégorie, unité par défaut, photo).
 * - `Purchase` : transaction d'achat liée à un produit physique (quantité, prix total, unité, magasin, date).
 * - `Expense` : dépense directe sans produit (montant, catégorie, note explicative, date).
 * - `CategoryType` : métadonnées des types de catégories.
 * - `PointsRules` : barèmes du moteur de gamification (récompense, bonus de série, paliers).
 * - `AppSettings` : paramètres globaux de l'application (autorisation des inscriptions).
 * - `DB` : instantané complet de l'état mémoire de la base de données SQLite locale.
 * - `Result` : retour standardisé des actions (succès `ok: boolean` ou message d'erreur).
 */

/**
 * Rôles d'utilisateurs supportés par Masrouf :
 * - 'parent' : Parent gestionnaire de l'espace familial et de son budget personnel.
 * - 'child' : Enfant avec compte indépendant rattaché à son parent (budget alloué).
 * - 'user' : Utilisateur individuel standard.
 * - 'admin' : Alias de rétro-compatibilité pour parent.
 *
 * IMPACT SUR L'INTERFACE :
 * Conditionne les onglets de navigation visibles, l'accès à l'Espace Famille (création
 * d'enfants, réserve familiale, allocations) ou l'affichage du solde personnel enfant.
 */
export type Role = 'parent' | 'child' | 'user' | 'admin';

/**
 * Type de compte sélectionné à l'inscription :
 * - 'personal' : Compte individuel standard.
 * - 'family' : Compte famille (Parent).
 * - 'child' : Compte enfant rattaché à un parent.
 *
 * IMPACT SUR L'INTERFACE :
 * Pilote le sélecteur de type de compte sur l'écran d'inscription (affichage conditionnel
 * du champ "Nom de famille") et détermine l'écran d'accueil présenté après connexion.
 */
export type AccountType = 'personal' | 'family' | 'child';

/**
 * Nature fondamentale d'une catégorie :
 * - 'product' : article physique avec quantité, unité et historique de prix unitaire.
 * - 'expense' : dépense directe forfaitaire sans produit (loyer, transport, facture).
 *
 * IMPACT SUR L'INTERFACE :
 * Affiche le formulaire complet (produit, marque, quantité, unité, magasin, photo) pour
 * 'product', ou le formulaire simplifié (montant, note, date) pour 'expense'.
 */
export type CategoryKind = 'product' | 'expense';

/**
 * Entité Utilisateur stockée dans la table `users` / `user`.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente le nom et le badge de rôle affichés sur l'accueil, la redirection vers
 * l'onboarding ou le changement obligatoire de mot de passe, le solde disponible d'un
 * enfant et la langue active de l'interface (FR / AR avec support RTL / EN).
 */
export interface User {
  /** Identifiant unique du profil utilisateur (ex: "u-ines", "u-admin", "c-salma") */
  id: string;
  /** Nom complet de l'utilisateur affiché sur l'accueil */
  name: string;
  /** Adresse électronique unique servant d'identifiant */
  email: string;
  /** Empreinte SHA-256 salée du mot de passe */
  passwordHash: string;
  /** Rôle d'accès : "user" | "parent" | "child" (et alias historique "admin") */
  role: Role;
  /** Statut d'activation : true = compte actif (aucune suspension active en production) */
  active: boolean;
  /** Vrai si l'utilisateur doit renouveler son mot de passe temporaire */
  mustChangePassword: boolean;
  /** Vrai si l'utilisateur a terminé l'onboarding initial */
  onboarded: boolean;
  /** Identifiants des catégories activées par l'utilisateur */
  categoryIds: string[];
  /** Identifiants des périodes de budget réussies ayant déjà affiché l'écran félicitations */
  celebratedBudgetIds: string[];
  /** Date de création du compte au format ISO */
  createdAt: string;
  /** Préférence de langue d'interface optionnelle ("fr", "ar", "en") */
  langue?: string;

  // --- Propriétés d'architecture familiale ---
  /** Type de compte explicite */
  accountType?: AccountType;
  /** Identifiant du parent si l'utilisateur est un enfant */
  parentId?: string;
  /** Identifiant de la cellule familiale */
  familyId?: string;
  /** Solde personnel disponible en Dinars Tunisiens (spécifique aux enfants) */
  balance?: number;
  /** Montant cumulé total des allocations reçues (pour les enfants) */
  allocatedTotal?: number;
  /** Nom de la famille ou nom de foyer (ex: "Famille Ben Ali") */
  familyName?: string;
  /** Budget mensuel attribué (ex: pour un enfant ou plafond personnel) */
  budgetMensuel?: number;
  /** Alias snake_case synchronisé avec la colonne SQLite `budget_mensuel` */
  budget_mensuel?: number;
}

/**
 * Entité Catégorie stockée dans la table `categories` / `category`.
 *
 * IMPACT SUR L'INTERFACE :
 * Affichée dans la grille d'onboarding, les sélecteurs de catégories lors d'un ajout
 * d'achat/dépense, les enveloppes budgétaires et les graphiques de répartition.
 */
export interface Category {
  /** Identifiant unique de la catégorie (slug texte ou ID numérique SQLite sérialisé) */
  id: string;
  /** Nom de référence de la catégorie */
  name: string;
  /** Nature de la catégorie : "product" ou "expense" */
  kind: CategoryKind;
  /** Statut de visibilité : true = catégorie active, false = archivée/masquée */
  active: boolean;

  // --- Champs pour les catégories personnalisées ---
  /** Identifiant du créateur (NULL / undefined pour les catégories système de base) */
  userId?: string;
  /** Description pédagogique ou note explicative */
  description?: string;
  /** Couleur hexadécimale associée dans l'interface */
  color?: string;
  /** Nom de l'icône Ionicons associée */
  icon?: string;
  /** Indique si la catégorie a été créée sur mesure par l'utilisateur ou le parent */
  isCustom?: boolean;
  /** Portée de la catégorie : "personal" pour l'espace personnel, "family" pour l'espace famille */
  scope?: 'personal' | 'family';
  /** Date de création ISO */
  createdAt?: string;
}

/**
 * Entité Période de Budget stockée dans la table `budgets`.
 *
 * IMPACT SUR L'INTERFACE :
 * Sert de référence aux jauges de consommation, à l'indicateur de reste à dépenser,
 * aux sélecteurs de période du calendrier et aux barres de progression par enveloppe.
 */
export interface Budget {
  /** Identifiant unique de la période budgétaire */
  id: string;
  /** Identifiant de l'utilisateur propriétaire de ce budget */
  userId: string;
  /** Date de début de la période au format ISO (`YYYY-MM-DD`) */
  start: string; // Format ISO : YYYY-MM-DD
  /** Date de fin de la période au format ISO (`YYYY-MM-DD`) */
  end: string;   // Format ISO : YYYY-MM-DD
  /** Plafond budgétaire global alloué sur la période en DT */
  total: number; // Montant global en dinars tunisiens
  /** Répartition par enveloppe : identifiant de catégorie -> montant alloué en DT */
  allocations: Record<string, number>; // Répartition par enveloppe : categoryId -> montant
}

/**
 * Entité Produit stockée dans la table `products`.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente le catalogue d'articles, les vignettes photo, la suggestion automatique lors
 * de la saisie d'un achat et les écrans de détail d'évolution des prix unitaires.
 */
export interface Product {
  /** Identifiant unique du produit dans le catalogue */
  id: string;
  /** Identifiant du créateur/propriétaire du produit */
  userId: string;
  /** Nom commercial du produit (ex: "Lait demi-écrémé 1L") */
  name: string;
  /** Marque du fabricant (ex: "Délice") */
  brand: string;
  /** Identifiant de la catégorie de rattachement */
  categoryId: string;
  /** Unité physique de référence pour le prix unitaire */
  unit: string;
  /** Chemin URI local de la photo capturée pour le produit */
  photo?: string;
}

/**
 * Entité Achat de Produit stockée dans la table `purchases`.
 *
 * IMPACT SUR L'INTERFACE :
 * Apparaît dans le fil des transactions récentes, l'historique d'un produit, les calculs
 * de prix unitaire et le suivi d'inflation personnelle entre magasins.
 */
export interface Purchase {
  /** Identifiant unique du ticket d'achat */
  id: string;
  /** Identifiant de l'utilisateur ayant effectué l'achat */
  userId: string;
  /** Identifiant du produit acheté (référence vers `Product.id`) */
  productId: string;
  /** Montant total payé en Dinars Tunisiens */
  price: number; // Montant total payé en DT
  /** Quantité achetée dans l'unité spécifiée */
  quantity: number;
  /** Unité de mesure de cet achat (ex: "kg", "L", "pc") */
  unit: string;
  /** Enseigne ou magasin où l'achat a eu lieu */
  store: string;
  /** Date de l'achat au format ISO (`YYYY-MM-DD`) */
  date: string; // Format ISO : YYYY-MM-DD
}

/**
 * Entité Dépense Directe stockée dans la table `expenses`.
 *
 * IMPACT SUR L'INTERFACE :
 * Affichée dans la liste des transactions récentes avec le nom de la catégorie et la note
 * saisie, ainsi que dans les graphiques de dépenses par catégorie.
 */
export interface Expense {
  /** Identifiant unique de la dépense */
  id: string;
  /** Identifiant de l'utilisateur ayant saisi la dépense */
  userId: string;
  /** Identifiant de la catégorie budgétaire associée */
  categoryId: string;
  /** Montant de la dépense en Dinars Tunisiens */
  amount: number; // Montant en DT
  /** Observation textuelle libre sur la dépense */
  note: string;
  /** Date de la dépense au format ISO (`YYYY-MM-DD`) */
  date: string; // Format ISO : YYYY-MM-DD
}

/**
 * Entité Métadonnées de Type de Catégorie.
 *
 * IMPACT SUR L'INTERFACE :
 * Sert à afficher les libellés et descriptions pédagogiques des deux natures ('product'
 * vs 'expense') dans les écrans de gestion des catégories.
 */
export interface CategoryType {
  /** Nature de la catégorie : "product" ou "expense" */
  kind: CategoryKind;
  /** Libellé lisible affiché à l'écran (ex: "Products", "Expenses") */
  label: string;
  /** Description explicative du fonctionnement de ce type de catégorie */
  description: string;
}

/**
 * Paramètres configurables du moteur de points et gamification.
 *
 * IMPACT SUR L'INTERFACE :
 * Détermine la progression des points, les badges ('Beginner', 'Saver', 'Expert') et
 * les bonus de série affichés sur l'écran Récompenses et sur l'accueil.
 */
export interface PointsRules {
  /** Points attribués pour chaque période de budget clôturée sous le plafond */
  periodReward: number; // Points attribués pour chaque période de budget respectée
  /** Nombre de périodes consécutives réussies nécessaires pour débloquer le bonus */
  streakLength: number; // Nombre de périodes consécutives nécessaires pour le bonus
  /** Points bonus accordés à chaque palier de série réussie */
  streakBonus: number;  // Points bonus attribués lors d'une série réussie
  /** Seuil minimal de points pour obtenir le niveau Économe ('Saver') */
  saverAt: number;      // Seuil de points requis pour atteindre le niveau Économe
  /** Seuil minimal de points pour obtenir le niveau Expert ('Expert') */
  expertAt: number;     // Seuil de points requis pour atteindre le niveau Expert
}

/**
 * Réglages généraux de l'application.
 *
 * IMPACT SUR L'INTERFACE :
 * Contrôle l'affichage et l'autorisation du formulaire de création de compte sur l'écran d'inscription.
 */
export interface AppSettings {
  /** Vrai si l'ouverture de nouveaux comptes est autorisée dans l'application */
  allowRegistration: boolean; // Autorise ou bloque les nouvelles créations de compte
}

/**
 * Types des notifications et alertes système ou de consommation.
 *
 * IMPACT SUR L'INTERFACE :
 * Permet d'associer une icône, une couleur de sévérité (avertissement 50%/80%, dépassement 100%,
 * confirmation d'opération ou info système) dans le centre de notifications.
 */
export type NotificationType =
  | 'alert_80'
  | 'alert_100'
  | 'alert_50'
  | 'category_alert_80'
  | 'category_alert_100'
  | 'period_end'
  | 'budget_change'
  | 'new_purchase'
  | 'new_expense'
  | 'budget_allocation'
  | 'user_registered'
  | 'system';

/**
 * Entité Notification interne et alerte réelle smartphone stockée dans SQLite.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente le compteur de badge non lu sur la cloche d'en-tête et la liste détaillée
 * des alertes consultables dans l'écran Notifications.
 */
export interface InAppNotification {
  /** Identifiant unique de la notification */
  id: string;
  /** Identifiant de l'utilisateur destinataire */
  userId: string;
  /** Nature et niveau d'alerte de la notification */
  type: NotificationType;
  /** Titre principal affiché en gras dans la carte de notification et la bannière mobile */
  title: string;
  /** Corps descriptif détaillant le seuil atteint ou l'action effectuée */
  body: string;
  /** Libellé lisible de la période budgétaire concernée (optionnel) */
  periodLabel?: string;
  /** Identifiant de la période budgétaire associée (optionnel) */
  periodId?: string;
  /** Identifiant de la catégorie concernée par une alerte d'enveloppe (optionnel) */
  categoryId?: string;
  /** Nom lisible de la catégorie concernée (optionnel) */
  categoryName?: string;
  /** Montant déjà consommé au moment du déclenchement de l'alerte (optionnel) */
  amountSpent?: number;
  /** Plafond budgétaire de référence pour cette alerte (optionnel) */
  budgetTotal?: number;
  /** Conseil ou action recommandée affichée sous le message principal (optionnel) */
  actionRecommended?: string;
  /** Indique si l'utilisateur a déjà ouvert ou marqué cette notification comme lue */
  isRead: boolean;
  /** Horodatage de création au format ISO */
  createdAt: string; // Format ISO : YYYY-MM-DDTHH:mm:ss.sssZ
}

/**
 * Entité Réserve Financière Familiale stockée dans SQLite.
 *
 * IMPACT SUR L'INTERFACE :
 * Affiche le solde restant et le suivi des fonds alloués dans l'Espace Famille du parent.
 */
export interface FamilyFund {
  /** Identifiant unique de la réserve familiale */
  id: string;
  /** Identifiant du parent gestionnaire propriétaire de la réserve */
  parentId: string;
  /** Solde disponible restant dans la réserve familiale en DT */
  balance: number;
  /** Montant total des contributions versées dans la réserve */
  totalContributions: number;
  /** Cumul optionnel des montants ajoutés manuellement à la réserve */
  totalAdded?: number;
  /** Cumul optionnel des montants déjà distribués aux enfants */
  totalAllocated?: number;
  /** Date de dernière mise à jour au format ISO */
  updatedAt: string;
}

/**
 * Entité Don d'argent / Allocation d'argent d'un parent vers un enfant.
 *
 * IMPACT SUR L'INTERFACE :
 * Affichée dans l'historique des transferts de l'Espace Famille (côté parent) et dans
 * les mouvements d'argent de poche reçus (côté enfant).
 */
export interface MoneyAllocation {
  /** Identifiant unique de l'opération d'allocation */
  id: string;
  /** Identifiant du parent émetteur */
  parentId: string;
  /** Identifiant du compte enfant bénéficiaire */
  childId: string;
  /** Nom affiché de l'enfant bénéficiaire */
  childName: string;
  /** Montant alloué en Dinars Tunisiens */
  amount: number;
  /** Note ou motif facultatif affiché sur la ligne d'historique (ex: "Fournitures") */
  note?: string;
  /** Date de l'allocation au format ISO (`YYYY-MM-DD`) */
  date: string;
  /** Identifiant de la catégorie associée (généralement la catégorie canonique 'Enfant') */
  categoryId?: string;
  /** Libellé affiché de la catégorie associée */
  categoryName?: string;
  /** Horodatage complet de création au format ISO */
  createdAt: string;
}

/**
 * Entité Période de Budget Familial géré par le parent dans son Espace Famille.
 *
 * IMPACT SUR L'INTERFACE :
 * Alimente le tableau de bord du foyer dans l'Espace Famille et synchronise le budget
 * principal du parent ainsi que les enveloppes mensuelles des enfants rattachés.
 */
export interface FamilyBudget {
  /** Identifiant unique du budget familial */
  id: string;
  /** Identifiant du parent gestionnaire */
  parentId: string;
  /** Date de début de la période familiale (`YYYY-MM-DD`) */
  start: string;
  /** Date de fin de la période familiale (`YYYY-MM-DD`) */
  end: string;
  /** Préfixe mensuel optionnel au format `YYYY-MM` */
  month?: string;
  /** Plafond global du foyer pour la période en DT */
  total: number;
  /** Alias optionnel du budget total utilisé par certaines vues familiales */
  totalBudget?: number;
  /** Répartition des montants alloués par catégorie ou par identifiant d'enfant */
  allocations: Record<string, number>;
  /** Date de création au format ISO */
  createdAt: string;
}

/**
 * Résultat de l'analyse sémantique d'une commande vocale de transaction.
 *
 * IMPACT SUR L'INTERFACE :
 * Pré-remplit la fiche de validation vocale (titre, montant, catégorie, magasin, quantité)
 * et déclenche, si besoin, les bandeaux de clarification ou le sélecteur d'enfant.
 */
export interface ParsedVoiceTransaction {
  /** Nature détectée de la commande vocale ('purchase', 'expense', 'allocation' ou 'donation') */
  type: 'purchase' | 'expense' | 'allocation' | 'donation';
  /** Libellé principal extrait de la phrase dictée */
  title: string;
  /** Libellé secondaire ou alternatif proposé dans le formulaire de confirmation */
  label?: string;
  /** Montant numérique détecté en Dinars Tunisiens */
  amount: number;
  /** Identifiant de catégorie suggéré par l'analyseur sémantique */
  categoryId: string;
  /** Nom lisible de la catégorie suggérée (permet la création automatique si absente) */
  categoryName?: string;
  /** Date de la transaction extraite ou date du jour par défaut (`YYYY-MM-DD`) */
  date: string;
  /** Identifiant de l'enfant destinataire détecté pour une allocation parentale */
  recipientChildId?: string;
  /** Alias optionnel de l'identifiant de l'enfant bénéficiaire */
  childId?: string;
  /** Nom du destinataire extrait de la commande vocale */
  recipientName?: string;
  /** Alias optionnel du nom de l'enfant bénéficiaire */
  childName?: string;
  /** Indice de confiance de l'analyse NLP (entre 0 et 1) */
  confidence?: number;
  /** Transcription brute exacte prononcée par l'utilisateur */
  rawText: string;
  /** Enseigne ou magasin détecté lors d'un achat vocal */
  store?: string;
  /** Quantité détectée pour un achat d'article */
  quantity?: number;
  /** Unité physique détectée (ex: "kg", "L", "pièce") */
  unit?: string;
  /** Vrai si la catégorie est incertaine afin d'inviter l'utilisateur à vérifier */
  isUncertainCategory?: boolean;
  /** Vrai si une allocation vocale nécessite de choisir manuellement l'enfant à l'écran */
  needsChildSelection?: boolean;
  /** Vrai si la phrase dictée est ambiguë et exige une confirmation manuelle */
  needsClarification?: boolean;
  /** Raison textuelle de l'ambiguïté affichée dans l'assistant vocal */
  clarificationReason?: string;
  /** Langue détectée dans la commande vocale ('ar', 'fr' ou 'en') */
  detectedLanguage?: 'ar' | 'fr' | 'en';
  /** Pourcentage d'enveloppe budgétaire initiale proposé si la catégorie est nouvelle */
  initialAllocationPercent?: number;
}

/**
 * Schéma complet de l'état mémoire en miroir de la base SQLite locale.
 *
 * IMPACT SUR L'INTERFACE :
 * Représente l'instantané `db` exposé par `useStore()` à tous les écrans de l'application
 * et sauvegardé en miroir dans AsyncStorage (`masrouf.db.v1`).
 */
export interface DB {
  /** Liste complète des profils utilisateurs locaux (standards, parents et enfants) */
  users: User[];
  /** Catalogue complet des catégories budgétaires (système et personnalisées) */
  categories: Category[];
  /** Métadonnées descriptives des types de catégories ('product' et 'expense') */
  categoryTypes: CategoryType[];
  /** Clé de répartition budgétaire par défaut (% par catégorie) utilisée à la création d'un budget */
  defaultPercentages: Record<string, number>;
  /** Règles actives de calcul des points, séries et paliers de gamification */
  pointsRules: PointsRules;
  /** Paramètres globaux de l'application (ouverture des inscriptions) */
  settings: AppSettings;
  /** Ensemble des périodes budgétaires enregistrées par les utilisateurs */
  budgets: Budget[];
  /** Catalogue des produits physiques suivis pour la comparaison de prix unitaires */
  products: Product[];
  /** Historique des achats détaillés rattachés aux produits */
  purchases: Purchase[];
  /** Historique des dépenses directes sans produit */
  expenses: Expense[];
  /** File complète des notifications in-app et alertes budgétaires persistées */
  notifications: InAppNotification[];
  /** Identifiant de l'utilisateur actuellement connecté, ou `null` si déconnecté */
  sessionUserId: string | null;

  // --- Données du Système Familial Centralisé ---
  /** Réserves financières familiales rattachées aux comptes parents */
  familyFunds: FamilyFund[];
  /** Historique des allocations / dons d'argent envoyés des parents vers les enfants */
  allocations: MoneyAllocation[];
  /** Périodes budgétaires familiales créées dans l'Espace Famille */
  familyBudgets: FamilyBudget[];
}

/**
 * Type de retour universel des opérations d'écriture et d'authentification.
 *
 * IMPACT SUR L'INTERFACE :
 * Permet aux écrans de formulaires (connexion, inscription, ajout enfant, catégorie,
 * transaction vocale) d'afficher immédiatement un message d'erreur clair ou de rediriger.
 */
export interface Result<T = any> {
  // Indique si l'opération a réussi
  ok: boolean;
  // Message explicatif en cas d'échec
  error?: string;
  // Profil utilisateur renvoyé en cas de connexion réussie
  user?: User;
  // Données associées au résultat
  data?: T;
}
