// ============================================================
// FICHIER : src/utils/i18n.ts
// RÔLE DANS L'APPLICATION :
//   Moteur d'internationalisation et de localisation (i18n) complet pour Masrouf.
//   Permet une expérience multilingue fluide dans trois langues :
//   - Français (fr) : LTR (gauche à droite), langue de référence par défaut.
//   - Arabe (ar) : RTL (droite à gauche), écriture arabe avec réorganisation visuelle.
//   - Anglais (en) : LTR (gauche à droite), langue internationale.
//
// MISSION DU FICHIER :
//   Fournir le contexte React global (`LanguageProvider`), le hook `useTranslation()`
//   et les fonctions utilitaires pures (`translate`, `traduireNomCategorie`, `traduireNiveau`)
//   pour traduire et orienter l'ensemble de l'application de manière synchrone.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Centralise tous les dictionnaires JSON, assure un repli automatique vers le français
//   si une clé manque, synchronise la langue avec SQLite (`updateLangue`) et `languageStorage.ts`,
//   et permet à chaque écran/composant de réagir instantanément au changement de langue.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme un interprète assermenté trilingue présent en permanence :
//   dès que vous changez de langue sur le tableau de bord ou dans le tiroir de
//   navigation, l'interprète traduit instantanément chaque panneau, chaque bouton
//   et chaque notification, tout en réorientant le sens de lecture si nécessaire.
//
// IMPACT SUR L'INTERFACE / IMPACT DANS L'INTERFACE UTILISATEUR :
//   1. Tous les libellés textuels visibles (titres, boutons, alertes, formulaires)
//      sont traduits à la volée via la fonction `t('cle')`.
//   2. Les catégories de dépenses et produits (ex: 'Alimentation') s'affichent
//      automatiquement en 'Food' ou en 'تغذية'.
//   3. Le sens de lecture s'adapte avec l'I18nManager pour offrir une ergonomie
//      droite-à-gauche naturelle aux utilisateurs arabophones.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `react` : `createContext`, `useCallback`, `useContext`, `useEffect`, `useMemo`, `useState`.
//   - `react-native` : `Alert`, `I18nManager`, `Platform`.
//   - `expo-secure-store` : importé ici (`SecureStore`), mais la persistance effective passe par `languageStorage.ts`.
//   - Fichiers JSON locaux : `../i18n/fr.json`, `../i18n/ar.json`, `../i18n/en.json`.
//   - Modules internes : `@/state/store` (`useStore`), `../db/queries` (`updateLangue`),
//     `./categoryMatching` (`isChildrenCategory`), `./languageStorage`.
// ============================================================

// Primitives React pour créer et consommer le contexte global de langue
// Aide à re-rendre instantanément tous les textes, boutons et menus affichés à l'écran lors d'un changement de langue
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
// Modules natifs React Native : `I18nManager` et `Platform` participent à la gestion RTL/LTR
// (déléguée à `appliquerDirectionLangue` dans `languageStorage.ts` pour inverser la mise en page à l'écran),
// et `Alert` est importé depuis `react-native` pour d'éventuelles alertes natives liées à la langue
import { Alert, I18nManager, Platform } from 'react-native';
// Module Expo de stockage chiffré sur appareil : importé ici en tant que dépendance d'origine,
// mais dans cette architecture la persistance effective avant connexion (`getLanguePreLogin` / `setLanguePreLogin`)
// passe par `languageStorage.ts` (qui encapsule `expo-secure-store` sur mobile et `localStorage` sur Web)
import * as SecureStore from 'expo-secure-store';

// Importation des 3 fichiers de ressources de traduction JSON (textes affichés sur tous les écrans)
// Dictionnaire français (langue par défaut et de repli)
import fr from '../i18n/fr.json';
// Dictionnaire arabe (affiché avec mise en page droite-à-gauche RTL)
import ar from '../i18n/ar.json';
// Dictionnaire anglais (langue internationale)
import en from '../i18n/en.json';

// Accès au magasin global (`me`, `actions.setLanguage`) pour lire et synchroniser la langue du profil connecté à l'écran
import { useStore } from '@/state/store';
// Requête SQLite persistant en base locale la langue préférée de l'utilisateur connecté
import { updateLangue } from '../db/queries';
// Utilitaire de détection canonique de la catégorie Enfant (FR/EN/AR) afin d'afficher un libellé unifié à l'écran
import { isChildrenCategory } from './categoryMatching';

// ------------------------------------------------------------
// TYPES ET DÉFINITIONS DES LANGUES (RÉ-EXPORTÉS DEPUIS languageStorage POUR ÉVITER LE CYCLE)
// ------------------------------------------------------------
// Ré-exportation du type officiel de langue et de configuration pour les composants sélecteurs de langue
export type { Langue, LangueConfig } from './languageStorage';
// Ré-exportation des constantes (`LANGUES_DISPONIBLES` affichées dans le sélecteur) et fonctions partagées
export {
  LANGUES_DISPONIBLES,
  PRE_LOGIN_LANG_KEY,
  getLanguePreLogin,
  setLanguePreLogin,
  appliquerDirectionLangue,
  getModuleLangue,
  setModuleLangue,
} from './languageStorage';
// Importation locale depuis `languageStorage.ts` des helpers qui gèrent la persistance effective
// (`expo-secure-store` / `localStorage`), la direction RTL (`I18nManager`) et le cache module synchrone
import {
  Langue,
  getLanguePreLogin,
  setLanguePreLogin,
  appliquerDirectionLangue,
  getModuleLangue,
  setModuleLangue,
} from './languageStorage';

// Table de correspondance des ressources de traduction
const traductions: Record<Langue, Record<string, string>> = { fr, ar, en };

/**
 * Dictionnaire multilingue complet des catégories système.
 * Permet de traduire instantanément les noms des 28 catégories prédéfinies
 * stockées sous leur clé française dans la table SQLite 'category'.
 */
const NOMS_CATEGORIES_LOCALISES: Record<string, Record<Langue, string>> = {
  'Alimentation': { fr: 'Alimentation', en: 'Food', ar: 'تغذية' },
  'Vêtements et chaussures': { fr: 'Vêtements et chaussures', en: 'Clothing and shoes', ar: 'ملابس وأحذية' },
  'Hygiène et soins': { fr: 'Hygiène et soins', en: 'Personal care', ar: 'عناية شخصية' },
  'Maison et équipement': { fr: 'Maison et équipement', en: 'Home and equipment', ar: 'منزل وتجهيزات' },
  'Matériel informatique': { fr: 'Matériel informatique', en: 'Computer equipment', ar: 'أجهزة إلكترونية' },
  'Santé et médicaments': { fr: 'Santé et médicaments', en: 'Health and medicines', ar: 'صحة وأدوية' },
  'Maison et entretien': { fr: 'Maison et entretien', en: 'Home and cleaning', ar: 'صيانة منزلية' },
  'Beauté et coiffure': { fr: 'Beauté et coiffure', en: 'Beauty and hair', ar: 'تجميل وحلاقة' },
  'Animaux': { fr: 'Animaux', en: 'Pets', ar: 'حيوانات أليفة' },

  'Transport': { fr: 'Transport', en: 'Transport', ar: 'نقل ومواصلات' },
  'Factures': { fr: 'Factures', en: 'Bills', ar: 'فواتير' },
  'Éducation': { fr: 'Éducation', en: 'Education', ar: 'تعليم' },
  'Loisirs': { fr: 'Loisirs', en: 'Entertainment', ar: 'ترفيه' },
  'Enfant': { fr: 'Enfant', en: 'Children', ar: 'أطفال' },
  'Enfants': { fr: 'Enfant', en: 'Children', ar: 'أطفال' },
  'Children': { fr: 'Enfant', en: 'Children', ar: 'أطفال' },
  'Child': { fr: 'Enfant', en: 'Children', ar: 'أطفال' },
  'Aide familiale': { fr: 'Aide familiale', en: 'Family support', ar: 'مساعدة عائلية' },
  'Épargne': { fr: 'Épargne', en: 'Savings', ar: 'ادخار' },
  'Dons': { fr: 'Dons', en: 'Donations', ar: 'تبرعات' },
  'Frais bancaires': { fr: 'Frais bancaires', en: 'Bank fees', ar: 'رسوم بنكية' },
  'Autres': { fr: 'Autres', en: 'Other', ar: 'أخرى' },
  'Restaurants et cafés': { fr: 'Restaurants et cafés', en: 'Restaurants and cafés', ar: 'مطاعم ومقاهي' },
  'Téléphone et internet': { fr: 'Téléphone et internet', en: 'Phone and internet', ar: 'هاتف وإنترنت' },
  'Loyer': { fr: 'Loyer', en: 'Rent', ar: 'إيجار' },
  'Formations et cours en ligne': { fr: 'Formations et cours en ligne', en: 'Online courses and training', ar: 'دورات تدريبية' },
  'Sport et abonnements': { fr: 'Sport et abonnements', en: 'Sports and subscriptions', ar: 'رياضة واشتراكات' },
  'Voyages': { fr: 'Voyages', en: 'Travel', ar: 'سفر ورحلات' },
  'Cadeaux et fêtes': { fr: 'Cadeaux et fêtes', en: 'Gifts and celebrations', ar: 'هدايا ومناسبات' },
  'Dettes et remboursements': { fr: 'Dettes et remboursements', en: 'Debts and repayments', ar: 'ديون وتسديدات' },
  'Imprévus': { fr: 'Imprévus', en: 'Unexpected', ar: 'طوارئ' },
};

/**
 * MISSION DE LA FONCTION : traduireNomCategorie
 *   Convertit le nom clé d'une catégorie (ex: 'Alimentation') vers le texte localisé
 *   dans la langue courante (ex: 'تغذية' en arabe ou 'Food' en anglais).
 *
 * DANS QUOI ELLE AIDE :
 *   Évite de dupliquer les traductions de catégories dans SQLite tout en gardant
 *   intactes les catégories personnalisées créées librement par l'utilisateur.
 *
 * IMPACT SUR L'INTERFACE :
 *   Affiche les titres des cartes de catégories, pastilles de dépenses et sélecteurs
 *   dans la langue choisie par l'utilisateur.
 */
export function traduireNomCategorie(nom: string, langue: Langue): string {
  const safeNom = typeof nom === 'string' ? nom : String(nom ?? '');
  if (isChildrenCategory(safeNom)) {
    return langue === 'ar' ? 'أطفال' : langue === 'en' ? 'Children' : 'Enfant';
  }
  const match = NOMS_CATEGORIES_LOCALISES[safeNom];
  if (match && match[langue]) {
    return match[langue];
  }
  return safeNom;
}

/**
 * MISSION DE LA FONCTION : traduireNiveau
 *   Traduit un nom de niveau de gamification (Beginner/Débutant, Saver/Économe, Expert) dans la langue active.
 *
 * IMPACT SUR L'INTERFACE :
 *   Affiche le badge de progression de l'utilisateur dans la bonne langue sur le profil et l'écran défis.
 */
export function traduireNiveau(niveau: string, langue: Langue): string {
  const n = (niveau || '').toLowerCase();
  if (n === 'beginner' || n === 'débutant' || n === 'debutant' || n === 'apprenti') {
    return langue === 'ar' ? 'مبتدئ' : langue === 'en' ? 'Beginner' : 'Débutant';
  }
  if (n === 'saver' || n === 'économe' || n === 'econome') {
    return langue === 'ar' ? 'مقتصد' : langue === 'en' ? 'Saver' : 'Économe';
  }
  if (n === 'expert') {
    return langue === 'ar' ? 'خبير' : 'Expert';
  }
  return niveau;
}

/**
 * MISSION DE LA FONCTION : translate
 *   Recherche la valeur d'une clé textuelle dans le fichier de langue actif, avec
 *   remplacement dynamique de paramètres ({nom}, {montant}, etc.) et repli automatique
 *   sur le français si la clé manque dans la langue active.
 *
 * DANS QUOI ELLE AIDE :
 *   Fournit le moteur pur de traduction utilisable aussi bien dans les composants React
 *   (via `t`) que dans des utilitaires ou services hors arbre React.
 *
 * IMPACT SUR L'INTERFACE :
 *   Garantit qu'aucun texte affiché à l'écran ne reste vide même si une traduction arabe
 *   ou anglaise est absente pour une clé donnée.
 */
export function translate(
  cle: string,
  langue: Langue,
  params?: Record<string, string | number>
): string {
  // 1. Recherche dans la langue demandée par l'utilisateur
  let texte = traductions[langue]?.[cle];

  // 2. Repli de sécurité garanti sur le français si la clé est absente ou vide
  if (!texte || texte.trim().length === 0) {
    texte = traductions['fr']?.[cle];
  }

  // 3. Repli de dernier recours absolu : renvoie la clé brute si absente de tous les fichiers
  if (!texte) {
    return cle;
  }

  // 4. Interpolation dynamique des paramètres {nomParam}
  if (params) {
    for (const [paramKey, val] of Object.entries(params)) {
      texte = texte.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(val));
    }
  }

  return texte;
}

// ------------------------------------------------------------
// CONTEXTE ET FOURNISSEUR GLOBAL DE LANGUE (REACT CONTEXT)
// ------------------------------------------------------------

/**
 * Contrat du contexte React de localisation exposé à toute l'application via `useTranslation()`.
 */
export interface LanguageContextType {
  /** Code ISO de la langue actuellement active ('fr', 'ar', 'en') */
  langue: Langue;
  /** Indicateur booléen vrai si la langue active s'écrit de droite à gauche (arabe) */
  isRTL: boolean;
  /** Fonction asynchrone basculant la langue de l'application et propageant le changement */
  changerLangue: (nouvelleLangue: Langue) => Promise<void>;
  /** Fonction de traduction d'une clé i18n avec interpolation dynamique de paramètres */
  t: (cle: string, params?: Record<string, string | number>) => string;
  /** Traduit le libellé d'une catégorie financière dans la langue courante */
  traduireCategorie: (nom: string) => string;
  /** Traduit le nom d'un palier de points (Débutant, Économe, Expert) */
  traduireNiveau: (niveau: string) => string;
}

/**
 * Contexte React global portant la langue active et les helpers de traduction.
 * Mis en cache sur `globalThis` en développement pour survivre au Fast Refresh sans perte d'état.
 */
export const LanguageContext: React.Context<LanguageContextType | null> =
  ((globalThis as any).__masrouf_lang_context__ as React.Context<LanguageContextType | null>) ||
  createContext<LanguageContextType | null>(null);
if (process.env.NODE_ENV !== 'production') {
  (globalThis as any).__masrouf_lang_context__ = LanguageContext;
}

/**
 * MISSION DU COMPOSANT : LanguageProvider
 *   Fournisseur global d'internationalisation réactive.
 *   Enveloppe l'application entière pour garantir qu'un clic sur une langue
 *   bascule DIRECTEMENT et SYNCHRONIQUEMENT tous les écrans, tiroirs, formulaires
 *   et composants sans délai ni besoin de recharger l'application.
 *
 * DANS QUOI IL AIDE :
 *   Initialise la langue depuis le profil connecté ou la persistance locale,
 *   synchronise les changements vers `languageStorage.ts`, SQLite et le store global,
 *   et diffuse `t`, `isRTL`, `traduireCategorie` et `traduireNiveau`.
 *
 * IMPACT SUR L'INTERFACE :
 *   Provoque la mise à jour immédiate de tous les libellés visibles et du drapeau RTL/LTR
 *   sur l'ensemble des écrans enfants enveloppés par ce provider.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Lecture du profil connecté et des actions du store pour synchroniser la langue utilisateur
  const { me, actions } = useStore();
  // État réactif local de la langue active (priorité au profil connecté, sinon mémoire module)
  const [langue, setLangueState] = useState<Langue>(() => {
    if (me?.langue && (me.langue === 'fr' || me.langue === 'ar' || me.langue === 'en')) {
      return me.langue;
    }
    return getModuleLangue();
  });
  const manualSwitchRef = React.useRef(false);

  // 1. Initialisation réactive au montage : restaure la langue enregistrée (SQLite ou SecureStore/localStorage)
  useEffect(() => {
    let active = true;
    (async () => {
      // Priorité 1 : préférence de l'utilisateur connecté dans SQLite
      if (me?.langue && (me.langue === 'fr' || me.langue === 'ar' || me.langue === 'en')) {
        if (active && !manualSwitchRef.current) {
          setLangueState(me.langue);
          setModuleLangue(me.langue);
          appliquerDirectionLangue(me.langue);
        }
        return;
      }
      // Priorité 2 : préférence persistée en local (SecureStore / localStorage)
      const saved = await getLanguePreLogin();
      if (active && saved && !manualSwitchRef.current) {
        setLangueState(saved);
        setModuleLangue(saved);
        appliquerDirectionLangue(saved);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Synchronisation quand l'utilisateur change ou se connecte
  useEffect(() => {
    if (me?.langue && (me.langue === 'fr' || me.langue === 'ar' || me.langue === 'en')) {
      if (me.langue !== langue) {
        setLangueState(me.langue);
        setModuleLangue(me.langue);
        appliquerDirectionLangue(me.langue);
      }
    }
  }, [me?.langue]);

  // 3. Bascule fluide, immédiate et globale de la langue
  const changerLangue = useCallback(
    async (nouvelleLangue: Langue) => {
      manualSwitchRef.current = true;
      // Étape 1 : Mise à jour synchrone de l'état React global -> tous les écrans se re-rendent directement
      setModuleLangue(nouvelleLangue);
      setLangueState(nouvelleLangue);

      // Étape 2 : Application du sens de lecture
      appliquerDirectionLangue(nouvelleLangue);

      // Étape 3 : Persistance locale asynchrone (SecureStore sur mobile, localStorage sur web)
      try {
        await setLanguePreLogin(nouvelleLangue);
      } catch { }

      // Étape 4 : Si un utilisateur est connecté, synchronisation immédiate SQLite et store
      if (me) {
        try {
          updateLangue(Number(me.id) || 1, nouvelleLangue);
        } catch { }
        try {
          actions.setLanguage(nouvelleLangue);
        } catch { }
      }
    },
    [me, actions]
  );

  // Calcul réactif de l'indicateur RTL : vrai uniquement si l'arabe est sélectionné
  const isRTL = langue === 'ar';

  // Mémoïsation de l'objet de contexte pour éviter les rendus inutiles des consommateurs
  const value = useMemo<LanguageContextType>(
    () => ({
      langue,
      isRTL,
      changerLangue,
  /** Fonction de traduction d'une clé i18n avec interpolation dynamique de paramètres */
      t: (cle: string, params?: Record<string, string | number>) => translate(cle, langue, params),
      traduireCategorie: (nom: string) => traduireNomCategorie(nom, langue),
      traduireNiveau: (niveau: string) => traduireNiveau(niveau, langue),
    }),
    [langue, isRTL, changerLangue]
  );

  // Rendu JSX sans balise JSX directe : fournit le contexte `value` à toute la hiérarchie `children`
  return React.createElement(LanguageContext.Provider, { value }, children);
}

/**
 * MISSION DE LA FONCTION : useTranslation
 *   Hook React personnalisé fournissant tous les outils de traduction et de gestion
 *   de langue à n'importe quel composant de l'application.
 *   Consomme le LanguageContext global pour une synchronisation directe dans 100% de l'application.
 *
 * DANS QUOI ELLE AIDE :
 *   Permet à n'importe quel écran ou composant d'accéder en une ligne à `t`, `langue`,
 *   `isRTL`, `changerLangue`, `traduireCategorie` et `traduireNiveau`, avec repli sûr hors Provider.
 *
 * IMPACT SUR L'INTERFACE :
 *   Chaque composant appelant `useTranslation()` se re-rend automatiquement dès que
 *   l'utilisateur change la langue dans le sélecteur ou les paramètres.
 */
export function useTranslation(): LanguageContextType {
  const ctx = useContext(LanguageContext);
  if (ctx) {
    return ctx;
  }
  // Repli sécurisé pour exécution hors LanguageProvider (ex: tests automatisés)
  const fallbackLangue = getModuleLangue();
  const isRTL = fallbackLangue === 'ar';
  return {
    langue: fallbackLangue,
    isRTL,
    changerLangue: async (nouvelleLangue: Langue) => {
      setModuleLangue(nouvelleLangue);
      appliquerDirectionLangue(nouvelleLangue);
      await setLanguePreLogin(nouvelleLangue);
    },
  /** Fonction de traduction d'une clé i18n avec interpolation dynamique de paramètres */
    t: (cle: string, params?: Record<string, string | number>) => translate(cle, getModuleLangue(), params),
    traduireCategorie: (nom: string) => traduireNomCategorie(nom, getModuleLangue()),
    traduireNiveau: (niveau: string) => traduireNiveau(niveau, getModuleLangue()),
  };
}
