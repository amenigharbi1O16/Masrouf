// ============================================================
// FICHIER : src/utils/languageStorage.ts
// MISSION DU FICHIER :
//   Module indépendant de gestion, d'orientation directionnelle (LTR/RTL)
//   et de persistance du choix de langue de l'utilisateur avant et pendant sa session.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Ce module est extrait pour briser le cycle de dépendances circulaires
//   (Require cycle) entre le store global (store.tsx) et le moteur de traduction (i18n.ts).
//   Il sert de registre central neutre accessible aussi bien aux composants React
//   qu'aux fonctions utilitaires pures (formatage, PDF, etc.).
//
// ANALOGIE DE LA VIE RÉELLE :
//   Comme un badge d'identification linguistique neutre :
//   plutôt que le magasin central et l'interprète s'interrogent mutuellement en boucle,
//   ils consultent tous deux ce registre indépendant pour savoir en quelle langue parler.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   - Permet de mémoriser durablement la langue choisie (Français, Arabe, Anglais)
//     dès l'écran de bienvenue/connexion et au redémarrage de l'application.
//   - Oriente dynamiquement le sens de l'interface (LTR pour Français/Anglais,
//     RTL pour l'Arabe : alignement des textes à droite et inversion du tiroir latéral)
//     sans avertissement "Require cycle" dans la console Metro.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `react-native` (`I18nManager`, `Platform`) : inversion globale de mise en page RTL et détection Web/Mobile.
//   - `expo-secure-store` : sauvegarde chiffrée native du choix de langue sur Android et iOS.
// ============================================================

// `I18nManager` : maintenu verrouillé en LTR côté moteur natif afin d'éviter la double inversion avec la gestion RTL JS ; `Platform` : distingue Web (`localStorage` + attribut `html[lang]`) et mobile (`SecureStore`)
import { I18nManager, Platform } from 'react-native';
// `expo-secure-store` : coffre-fort chiffré natif sur mobile pour persister la langue choisie avant connexion afin que l'écran d'accueil s'affiche immédiatement dans la bonne langue au prochain lancement
import * as SecureStore from 'expo-secure-store';

// Type représentant les trois langues officielles supportées par Masrouf
export type Langue = 'fr' | 'ar' | 'en';

// Structure de description d'une langue avec son nom natif et son orientation RTL
export interface LangueConfig {
  // Code identifiant de la langue (fr, ar, en)
  code: Langue;
  // Nom de la langue dans sa propre langue (ex: Français, العربية, English)
  nomNatif: string;
  // Indique si la langue s'écrit de droite à gauche (vrai pour l'arabe)
  isRTL: boolean;
}

// Liste officielle des trois langues proposées à l'utilisateur dans l'interface
export const LANGUES_DISPONIBLES: LangueConfig[] = [
  // Option 1 : Français (de gauche à droite)
  { code: 'fr', nomNatif: 'Français', isRTL: false },
  // Option 2 : Arabe (de droite à gauche avec inversion d'interface)
  { code: 'ar', nomNatif: 'العربية', isRTL: true },
  // Option 3 : Anglais (de gauche à droite)
  { code: 'en', nomNatif: 'English', isRTL: false },
];

// Clé de stockage sécurisé pour sauvegarder la langue choisie avant toute connexion
export const PRE_LOGIN_LANG_KEY = 'masrouf_langue_pre_login';

// Variable de module réactive mémorisant en mémoire vive la langue active
let moduleLangue: Langue = 'fr';

/**
 * MISSION DE LA FONCTION : getModuleLangue
 *   Lit la valeur actuelle de la langue active stockée en mémoire synchrone.
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet aux fonctions utilitaires hors composants React d'accéder à la langue.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Fournit la langue pour formater les devises (DT), dates et libellés.
 */
export function getModuleLangue(): Langue {
  // Renvoie le code de langue mémorisé (fr, ar, en)
  return moduleLangue;
}

/**
 * MISSION DE LA FONCTION : setModuleLangue
 *   Met à jour la variable de mémoire vive de la langue active.
 *
 * RÔLE DANS L'APPLICATION :
 *   Synchronise immédiatement l'état global lorsqu'un changement de langue survient.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Prépare la mise à jour des prochains libellés textuels affichés.
 */
export function setModuleLangue(nouvelleLangue: Langue): void {
  // Affecte la nouvelle langue en mémoire
  moduleLangue = nouvelleLangue;
}

/**
 * MISSION DE LA FONCTION : appliquerDirectionLangue
 *   Synchronise le sens d'affichage sans redémarrage natif tout en évitant toute double inversion Yoga/CSS.
 *
 * RÔLE DANS L'APPLICATION :
 *   L'ensemble des écrans, tiroirs et modales de Masrouf pilote le RTL réactivement via `useTranslation().isRTL`.
 *   Côté moteur natif (`I18nManager`), forcer `forceRTL(true)` provoque au redémarrage une double inversion
 *   (Yoga inverse `row-reverse` -> LTR et ramène le tiroir à gauche). On maintient donc `I18nManager` en LTR
 *   côté natif et on met à jour `document.documentElement.lang` sur Web.
 */
export function appliquerDirectionLangue(langue: Langue): void {
  try {
    // Garde le moteur natif déterministe en LTR : `isRTL` JS inverse proprement et instantanément toute l'UI
    if (Platform.OS !== 'web' && I18nManager.isRTL) {
      I18nManager.allowRTL(false);
      I18nManager.forceRTL(false);
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = langue;
      // Garder `dir="ltr"` sur <html> afin que CSS `flexDirection: 'row-reverse'` inverse correctement en RTL sans double retournement
      document.documentElement.dir = 'ltr';
    }
  } catch (e) {
    // Avertissement discret si la plateforme ne supporte pas l'ajustement dynamique
    console.warn('[languageStorage] Ajustement direction non supporté sur cette plateforme :', e);
  }
}

/**
 * MISSION DE LA FONCTION : getLanguePreLogin
 *   Récupère de manière sécurisée la langue choisie par l'utilisateur avant sa connexion.
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet à l'écran de bienvenue, de connexion et d'inscription d'apparaître
 *   directement dans la langue préférée de l'utilisateur sans repasser par le français par défaut.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Affiche les formulaires d'accueil dans la langue préalablement sélectionnée.
 */
export async function getLanguePreLogin(): Promise<Langue> {
  try {
    // Variable recevant la valeur brute persistée
    let val: string | null = null;
    // Sur navigateur Web, lecture depuis localStorage
    if (Platform.OS === 'web') {
      // Vérification de la disponibilité de la fenêtre de navigation
      if (typeof window !== 'undefined' && window.localStorage) {
        // Lecture de la clé de stockage
        val = window.localStorage.getItem(PRE_LOGIN_LANG_KEY);
      }
    } else {
      // Sur smartphone Android ou iOS, lecture du coffre sécurisé natif
      val = await SecureStore.getItemAsync(PRE_LOGIN_LANG_KEY);
    }
    // Validation que la valeur lue correspond bien à l'une des trois langues autorisées
    if (val === 'fr' || val === 'ar' || val === 'en') {
      // Renvoie la langue persistée
      return val;
    }
  } catch {
    // En cas d'erreur de lecture, aucune interruption
  }
  // Repli par défaut sur le français si aucune valeur valide n'a été enregistrée
  return 'fr';
}

/**
 * MISSION DE LA FONCTION : setLanguePreLogin
 *   Enregistre de manière durable la langue choisie dans le stockage sécurisé de l'appareil.
 *
 * RÔLE DANS L'APPLICATION :
 *   Garantit que la sélection de langue persiste même après fermeture ou rechargement de l'application.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Permet aux prochains écrans et sessions de conserver fidèlement la langue choisie.
 */
export async function setLanguePreLogin(langue: Langue): Promise<void> {
  try {
    // Sur navigateur Web, écriture dans localStorage
    if (Platform.OS === 'web') {
      // Vérification de l'environnement navigateur
      if (typeof window !== 'undefined' && window.localStorage) {
        // Écriture de la clé
        window.localStorage.setItem(PRE_LOGIN_LANG_KEY, langue);
      }
    } else {
      // Sur smartphone Android ou iOS, écriture dans SecureStore
      await SecureStore.setItemAsync(PRE_LOGIN_LANG_KEY, langue);
    }
  } catch {
    // Tolérance d'échec pour ne jamais bloquer l'interface
  }
}
