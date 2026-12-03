// ============================================================
// FICHIER : src/utils/security.ts
// MISSION DU FICHIER :
//   Moteur centralisé de sécurité cryptographique, de contrôle de robustesse des mots de passe,
//   de validation stricte des adresses Gmail et de génération de mots de passe temporaires.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   - Hachage irréversible SHA-256 avec sel applicatif pour ne jamais stocker de mot de passe en clair.
//   - Évaluation en temps réel des 4 critères de sécurité (≥ 8 caractères, 1 majuscule, 1 chiffre, 1 caractère spécial).
//   - Production des libellés d'exigences manquantes traduits via `t(...)`.
//   - Validation syntaxique stricte des adresses courriel Gmail (`@gmail.com`).
//   - Génération de mots de passe temporaires lisibles pour les comptes enfants créés ou réinitialisés par le Parent.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme un serrurier et un broyeur de documents confidentiels réunis :
//   dès que vous lui donnez votre clé secrète, il ne la conserve jamais telle quelle,
//   il la transforme en une empreinte digitale infalsifiable et vérifie
//   que votre clé est suffisamment solide pour résister aux cambrioleurs.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   - Met à jour en direct les indicateurs visuels de robustesse sous les champs de mot de passe
//     (coches vertes / grises ou rouges pour chaque règle satisfaite ou manquante).
//   - Affiche les messages d'erreur guidés et bloque la soumission des formulaires d'inscription,
//     connexion ou changement de mot de passe lorsque l'email n'est pas un Gmail valide ou le mot de passe trop faible.
//   - Affiche le mot de passe temporaire généré dans la modale de gestion des enfants (`enfants.tsx`).
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `expo-crypto` : calcul asynchrone du condensat cryptographique SHA-256 natif (`digestStringAsync`).
// ============================================================

// `expo-crypto` : fournit l'API cryptographique native `SHA256` via `digestStringAsync` pour transformer chaque mot de passe en empreinte irréversible avant stockage en base SQLite (aucun rendu visuel direct)
import * as Crypto from 'expo-crypto';

/**
 * MISSION DE LA FONCTION : hashPassword
 *   Calcule l'empreinte cryptographique SHA-256 salée d'un mot de passe saisi en clair.
 *   Le préfixe applicatif `masrouf:` empêche les attaques par dictionnaires précalculés (rainbow tables).
 *
 * RÔLE DANS L'APPLICATION :
 *   Appelée à chaque inscription, connexion et changement de mot de passe pour ne JAMAIS
 *   stocker ni transmettre de mot de passe en clair dans la base SQLite.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Opération d'arrière-plan sans rendu direct. Protège l'utilisateur en cas de vol de l'appareil.
 *
 * @param password Mot de passe en clair saisi par l'utilisateur.
 */
export async function hashPassword(password: string): Promise<string> {
  // Préfixe le mot de passe avec le sel applicatif `masrouf:` puis calcule le hash hexadécimal SHA-256
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `masrouf:${password}`);
}

/**
 * Interface décrivant le bilan détaillé des critères de validation d'un mot de passe.
 * Utilisée par les formulaires pour animer les coches de conformité sous les champs de saisie.
 */
export interface PasswordChecks {
  // Vrai si le mot de passe contient au moins 8 caractères
  length: boolean;
  // Vrai si le mot de passe contient au moins une lettre majuscule (A-Z)
  uppercase: boolean;
  // Vrai si le mot de passe contient au moins un chiffre (0-9)
  number: boolean;
  // Vrai si le mot de passe contient au moins un caractère spécial (non alphanumérique)
  special: boolean;
  // Vrai si le champ de confirmation est identique (ou non fourni)
  match: boolean;
  // Vrai uniquement si les 4 règles de complexité (length, uppercase, number, special) sont réunies
  allValid: boolean;
}

/**
 * MISSION DE LA FONCTION : passwordChecks
 *   Évalue les 4 critères obligatoires de sécurité d'un mot de passe :
 *   1. Longueur minimale de 8 caractères
 *   2. Au moins une lettre majuscule (A-Z)
 *   3. Au moins un chiffre (0-9)
 *   4. Au moins un caractère spécial (!@#$%...)
 *   Et la concordance exacte avec le champ de confirmation.
 *
 * RÔLE DANS L'APPLICATION :
 *   Fournit l'état en temps réel aux formulaires d'inscription et de réinitialisation.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Indicateurs interactifs de conformité avec coches vertes instantanées avant soumission.
 *
 * @param password Mot de passe à vérifier.
 * @param confirm Mot de passe de confirmation (optionnel).
 */
export function passwordChecks(password: string, confirm?: string): PasswordChecks {
  // Sécurise contre undefined/null en garantissant une chaîne
  const p = password || '';
  // Critère 1 : 8 caractères minimum
  const length = p.length >= 8;
  // Critère 2 : présence d'au moins une majuscule ASCII
  const uppercase = /[A-Z]/.test(p);
  // Critère 3 : présence d'au moins un chiffre
  const number = /[0-9]/.test(p);
  // Critère 4 : présence d'au moins un symbole hors lettres/chiffres
  const special = /[^A-Za-z0-9]/.test(p);
  // Concordance avec le champ de confirmation (toujours vrai si confirm est omis)
  const match = confirm === undefined ? true : p.length > 0 && p === confirm;
  // Synthèse globale des 4 exigences de solidité
  const allValid = length && uppercase && number && special;
  // Retourne l'objet complet consommé par l'interface
  return {
    length,
    uppercase,
    number,
    special,
    match,
    allValid,
  };
}

/**
 * MISSION DE LA FONCTION : getMissingPasswordRequirements
 *   Identifie explicitement la liste des critères de mot de passe non encore satisfaits
 *   afin d'afficher un retour explicite et guidé à l'utilisateur.
 *
 * RÔLE DANS L'APPLICATION :
 *   Traduit les critères manquants via la fonction `t` pour guider l'utilisateur lors d'un refus de soumission.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Liste des règles manquantes affichée dans les messages d'erreur ou alertes sous le champ mot de passe.
 */
export function getMissingPasswordRequirements(
  password: string,
  t: (k: string) => string
): string[] {
  // Évalue l'ensemble des règles sur le mot de passe saisi
  const c = passwordChecks(password);
  // Tableau accumulant uniquement les libellés traduits des critères non respectés
  const missing: string[] = [];
  if (!c.length) missing.push(t('regle_8_chars'));
  if (!c.uppercase) missing.push(t('regle_majuscule'));
  if (!c.number) missing.push(t('regle_chiffre'));
  if (!c.special) missing.push(t('regle_special'));
  return missing;
}

/**
 * MISSION DE LA FONCTION : isStrongPassword
 *   Retourne `true` uniquement si le mot de passe satisfait aux 4 exigences de sécurité :
 *   au moins 8 caractères, une majuscule, un chiffre et un caractère spécial.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Conditionne l'activation ou la validation finale des formulaires de création/changement de mot de passe.
 */
export const isStrongPassword = (p: string): boolean => {
  // Délègue le calcul à `passwordChecks` et renvoie son indicateur global `allValid`
  const c = passwordChecks(p);
  return c.allValid;
};

/**
 * Expression régulière stricte pour valider les adresses Gmail uniquement :
 * Format standard : nom@gmail.com (insensible à la casse)
 */
export const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;

/**
 * MISSION DE LA FONCTION : isValidGmail
 *   Vérifie qu'une adresse email suit strictement le format Gmail requis (nom@gmail.com).
 *   Utilisée de façon uniforme sur l'ensemble de l'application Masrouf.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Déclenche l'affichage d'un message d'erreur sous le champ email si le domaine diffère de `@gmail.com`.
 */
export function isValidGmail(email: string): boolean {
  // Rejette immédiatement les valeurs vides ou non textuelles
  if (!email || typeof email !== 'string') return false;
  // Supprime les espaces superflus avant de tester la regex Gmail
  return GMAIL_REGEX.test(email.trim());
}

/**
 * MISSION DE LA FONCTION : isValidLoginEmail
 *   Valide une adresse pour la connexion : n'autorise strictement que les adresses Gmail valides
 *   (incluant admin@gmail.com, user@gmail.com, ines.benali@gmail.com et tout compte name@gmail.com).
 *   Tous les anciens emails avec .tn ou d'autres domaines sont strictement refusés.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Empêche la connexion et affiche l'erreur de format sur l'écran de login si l'email n'est pas valide.
 */
export function isValidLoginEmail(email: string): boolean {
  // Vérifie le type et délègue à la règle stricte Gmail
  if (!email || typeof email !== 'string') return false;
  return isValidGmail(email);
}

/**
 * MISSION DE LA FONCTION : isEmail
 *   Vérifie le format d'email : applique strictement la validation Gmail partout dans l'application.
 *
 * RÔLE DANS L'APPLICATION :
 *   Alias rétro-compatible utilisé par les écrans d'inscription, profil et création d'enfant.
 */
export const isEmail = (s: string): boolean => isValidGmail(s);

/**
 * MISSION DE LA FONCTION : randomTemporaryPassword
 *   Génère un mot de passe temporaire robuste de 10 caractères aléatoires, exempt de caractères
 *   confus (pas de zéro '0', pas de lettre 'O', pas de 'I', pas de 'l').
 *
 * RÔLE DANS L'APPLICATION :
 *   Utilisée par le Parent lors de la création d'un compte Enfant (mot de passe temporaire
 *   si besoin) ou la réinitialisation du mot de passe d'un enfant.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Affiché dans la fenêtre modale d'identifiants de `src/app/(admin)/enfants.tsx`.
 */
export function randomTemporaryPassword(): string {
  // Alphabet lisible excluant '0', 'O', 'I', 'l' et '1' pour éviter toute erreur de recopie à l'écran
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  // Tire 8 caractères aléatoires dans l'alphabet sécurisé
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  // Ajoute un suffixe numérique à 2 chiffres (10 à 98) pour garantir la présence de chiffres
  return out + String(Math.floor(10 + Math.random() * 89));
}
