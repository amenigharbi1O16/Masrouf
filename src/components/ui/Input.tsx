/**
 * FICHIER : src/components/ui/Input.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-056
 * COMPOSANT : Input (Champ de Saisie Textuel Stylisé)
 *
 * MISSION DU FICHIER :
 * Fournir le composant de saisie standardisé de l'application Masrouf :
 * 1. Intègre le libellé flottant en haut (taille 11px, couleur grise discrète `colors.muted`).
 * 2. Champ de saisie `TextInput` en dessous (taille 16px, police grasse vert forêt `colors.forest`).
 * 3. Prise en charge des claviers spécialisés (décimal pour les dinars, email, mot de passe masqué).
 * 4. Gestion automatique de l'alignement RTL (ferré à droite en langue arabe, à gauche en français/anglais).
 * 5. Affiche une bordure rouge corail et un message d'erreur si la validation échoue, ou un conseil d'aide sous la boîte.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il garantit une ergonomie de saisie constante et rassurante sur tous les formulaires
 * (budget, courses, dépenses, login, inscription, recherche).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Une boîte blanche élégante aux coins arrondis (hauteur minimale de 80px avec bordure fine).
 * - Le libellé en petit au-dessus et le texte tapé en grand et lisible au centre.
 * - Le texte d'exemple (placeholder) grisé `#9AA9A3`.
 * - Une bordure rouge corail vif (#DC7770) si une erreur est détectée avec le message en rouge en dessous.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : définition du composant fonctionnel JSX `Input`.
 * - `react-native` (`View`, `Text`, `TextInput`, `KeyboardTypeOptions`, `StyleSheet`) : boîte blanche bordée, libellé et aides textuelles, champ de saisie clavier natif, typage des claviers mobiles et styles.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs (`white`, `border`, `coral`, `muted`, `forest`) et arrondi `radius.control`.
 * - `@/utils/i18n` (`useTranslation`) : détection `isRTL` pour aligner libellé, saisie et messages d'erreur/aide à droite en arabe.
 */

// Noyau React : permet de déclarer le composant fonctionnel JSX Input
import React from 'react';
// Primitives React Native : View pour l'enveloppe et la boîte bordée, Text pour libellé/erreur/aide, TextInput pour la saisie native, KeyboardTypeOptions pour typer le clavier virtuel, StyleSheet pour les styles
import {
  KeyboardTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
// Constantes de thème : fournit les couleurs de boîte/bordure/erreur/texte (white, border, coral, muted, forest) et l'arrondi standard (radius.control)
import { colors, radius } from '@/constants/theme';
// Système d'internationalisation : fournit isRTL pour adapter l'alignement et le sens d'écriture (rtl/ltr) du libellé, du champ et des notes
import { useTranslation } from '@/utils/i18n';

/**
 * Propriétés attendues par le composant Input.
 */
interface Props {
  /** Libellé flottant affiché en petit au-dessus de la valeur (ex: "Nom", "Email") */
  label: string;
  /** Valeur textuelle courante contrôlée du champ de saisie */
  value: string;
  /** Callback déclenché à chaque frappe clavier pour notifier le composant parent */
  onChangeText?: (t: string) => void;
  /** Texte indicatif d'exemple affiché quand le champ est vide */
  placeholder?: string;
  /** Masque les caractères saisis par des puces sécurisées pour les mots de passe */
  secure?: boolean;
  /** Type de clavier virtuel mobile (numeric, email-address, decimal-pad, etc.) */
  keyboardType?: KeyboardTypeOptions;
  /** Règle de mise en majuscule automatique (désactivée par défaut pour les emails) */
  autoCapitalize?: 'none' | 'sentences' | 'words';
  /** Indique si le champ est modifiable ou figé en lecture seule avec opacité réduite */
  editable?: boolean;
  /** Message d'erreur de validation affiché sous la boîte avec bordure corail */
  error?: string;
  /** Note d'information discrète affichée sous la boîte si aucune erreur n'est présente */
  hint?: string;
  /** Active le focus automatique */
  autoFocus?: boolean;
}

/**
 * MISSION DU COMPOSANT :
 * Rendre un champ de formulaire structuré avec libellé supérieur et gestion des erreurs.
 *
 * RÔLE DANS L'APPLICATION :
 * Encapsule la primitive `TextInput` de React Native avec le design et le comportement bilingue de Masrouf.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La boîte blanche contenant le libellé supérieur, le champ de saisie et la note d'aide ou d'erreur.
 */
export function Input({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  autoCapitalize = 'none',
  editable = true,
  error,
  hint,
  autoFocus = false,
}: Props) {
  // Détection du sens d'écriture actif (RTL pour l'arabe)
  const { isRTL } = useTranslation();

  return (
    // Conteneur racine regroupant la boîte de saisie et l'éventuel message d'erreur ou d'aide en dessous
    <View>
      {/* Boîte conteneur du champ de saisie (bordure corail en cas d'erreur, opacité 0.6 si lecture seule) */}
      <View
        style={[
          styles.box,
          // Bordure rouge corail si une erreur est présente
          !!error && { borderColor: colors.coral },
          // Atténuation d'opacité si le champ est verrouillé en lecture seule
          !editable && { opacity: 0.6 },
        ]}
      >
        {/* Libellé supérieur discret (11px gris ardoise) aligné à droite en RTL ou à gauche en LTR */}
        <Text
          style={[
            styles.label,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
          ]}
        >
          {label}
        </Text>

        {/* Champ de saisie textuelle natif sans autocorrection, avec placeholder grisé #9AA9A3 et direction RTL/LTR */}
        <TextInput
          style={[
            styles.input,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9AA9A3"
          secureTextEntry={secure}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          editable={editable}
          autoFocus={autoFocus}
        />
      </View>

      {/* Message contextuel sous la boîte : erreur rouge prioritaire ou note d'aide grise (rien si aucun des deux) */}
      {error ? (
        /* Texte d'erreur rouge corail affiché sous la boîte */
        <Text
          style={[
            styles.error,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
          ]}
        >
          {error}
        </Text>
      ) : hint ? (
        /* Texte d'aide discret gris ardoise affiché sous la boîte en l'absence d'erreur */
        <Text
          style={[
            styles.hint,
            {
              textAlign: isRTL ? 'right' : 'left',
              writingDirection: isRTL ? 'rtl' : 'ltr',
            },
          ]}
        >
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

// Feuilles de styles StyleSheet optimisées
const styles = StyleSheet.create({
  // Boîte conteneur rectangulaire blanche
  box: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    minHeight: 80,
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 6,
  },
  // Typographie du libellé supérieur
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.muted,
  },
  // Typographie du texte de saisie
  input: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '500',
    color: colors.forest,
    paddingVertical: 4,
    minHeight: 36,
  },
  // Texte d'erreur en rouge corail
  error: {
    fontSize: 12,
    color: colors.coral,
    marginTop: 4,
    marginHorizontal: 4,
  },
  // Texte d'aide explicatif en gris ardoise
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
    marginHorizontal: 4,
  },
});
