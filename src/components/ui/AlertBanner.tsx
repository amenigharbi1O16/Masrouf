/**
 * FICHIER : src/components/ui/AlertBanner.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-053
 * COMPOSANT : AlertBanner (Bannière d'Alerte et d'Information Contextuelle)
 *
 * MISSION DU FICHIER :
 * Fournir un bandeau d'alerte et d'information contextuelle réutilisable à 4 tonalités
 * visuelles (`success`, `info`, `warning`, `danger`), doté d'une icône vectorielle dédiée
 * et d'une adaptation bidirectionnelle automatique (LTR / RTL).
 *
 * RÔLE DU COMPOSANT :
 * Composant atomique d'alerte et d'information visuelle à 4 tonalités (`Tone`) :
 * 1. `success` : vert menthe doux avec coche verte (`checkmark-circle`).
 * 2. `info` : vert menthe avec bulle d'information (`information-circle`).
 * 3. `warning` : or ambré doux avec icône d'alerte (`alert-circle`).
 * 4. `danger` : rose corail doux avec triangle d'avertissement (`warning`).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Uniformise les retours visuels importants sur tous les écrans (confirmations d'action,
 * alertes de seuil budgétaire, erreurs de validation ou conseils contextuels) tout en
 * garantissant l'accessibilité (`accessibilityRole="alert"`) et la prise en charge de l'arabe.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Cartouche coloré à coins arrondis (radius 16), avec icône IonIcons 22px à gauche (ou à droite en RTL),
 * titre en gras (14px) et détail descriptif optionnel en taille 12px, parfaitement lisible.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : définition et rendu du composant fonctionnel `AlertBanner`.
 * - `react-native` (`View`, `Text`, `StyleSheet`) : structure du cartouche coloré, affichage du titre/détail et compilation des styles.
 * - `@expo/vector-icons` (`Ionicons`) : icône vectorielle de statut (`checkmark-circle`, `information-circle`, `alert-circle`, `warning`).
 * - `@/constants/theme` (`colors`, `radius`) : couleurs sémantiques (`mint`, `green`, `goldSoft`, `coralSoft`) et arrondi `radius.card`.
 * - `@/utils/i18n` (`useTranslation`) : drapeau `isRTL` pour inverser le flux horizontal et l'alignement du texte en arabe.
 */

// Librairie d'icônes vectorielles : affiche le pictogramme d'état 22px au début de la bannière
import { Ionicons } from '@expo/vector-icons';
// Noyau React : permet de déclarer le composant fonctionnel JSX AlertBanner
import React from 'react';
// Primitives React Native : View pour le cartouche et le conteneur texte, Text pour titre/détail, StyleSheet pour les styles natifs
import { StyleSheet, Text, View } from 'react-native';
// Constantes de thème : fournit les couleurs écologiques/alertes (mint, green, goldSoft, coralSoft) et l'arrondi de carte (radius.card)
import { colors, radius } from '@/constants/theme';
// Système d'internationalisation : expose isRTL pour inverser la rangée (row-reverse) et aligner le texte à droite en arabe
import { useTranslation } from '@/utils/i18n';

/**
 * Tonalités supportées par la bannière d'alerte.
 */
export type Tone = 'success' | 'warning' | 'danger' | 'info';

/** Configuration visuelle par tonalité : couleur de fond, couleur de premier plan et icône associée */
const TONES: Record<
  Tone,
  { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  // Vert menthe et vert émeraude avec coche pour les confirmations et succès
  success: { bg: colors.mint, fg: colors.green, icon: 'checkmark-circle' },
  // Vert menthe doux avec bulle d'information pour les notifications contextuelles
  info: { bg: colors.mint, fg: colors.green, icon: 'information-circle' },
  // Fond doré ambré et texte brun foncé pour les avertissements et seuils d'alerte (80%)
  warning: { bg: colors.goldSoft, fg: '#8A5A12', icon: 'alert-circle' },
  // Fond rose corail adouci et texte rouge sombre pour les erreurs critiques et dépassements
  danger: { bg: colors.coralSoft, fg: '#9B3B35', icon: 'warning' },
};

/**
 * Propriétés du composant AlertBanner.
 */
interface AlertBannerProps {
  // Titre principal de l'alerte affiché en gras (ex: "Budget dépassé", "Opération réussie")
  title: string;
  // Détail explicatif textuel optionnel (ex: montant exact du dépassement, conseil)
  detail?: string;
  // Tonalité visuelle déterminant les couleurs et l'icône ('success' | 'warning' | 'danger' | 'info')
  tone?: Tone;
}

/**
 * MISSION DU COMPOSANT :
 * Rendre une bannière d'alerte contextuelle lisible, accessible et adaptée au sens de lecture.
 *
 * RÔLE DANS L'APPLICATION :
 * Associe la tonalité demandée (`TONES[tone]`) au sens de lecture (`isRTL`) pour afficher
 * un message d'état immédiat (`accessibilityRole="alert"`).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un cartouche arrondi coloré contenant une icône 22px, un titre gras et, s'il est fourni,
 * un sous-texte descriptif en dessous.
 */
export function AlertBanner({
  title,
  detail,
  tone = 'success',
}: AlertBannerProps) {
  // Extraction de la configuration chromatique et de l'icône selon la tonalité demandée
  const t = TONES[tone];
  // Hook d'internationalisation pour adapter l'orientation en mode RTL (arabe)
  const { isRTL } = useTranslation();

  return (
    // Boîte principale avec couleur de fond dynamique et inversion de flux selon RTL
    <View
      style={[
        styles.box,
        {
          backgroundColor: t.bg,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        },
      ]}
      accessibilityRole="alert"
    >
      {/* Icône thématique vectorielle IonIcons de 22px alignée avec le titre (décalage de 1px en haut) */}
      <Ionicons
        name={t.icon}
        size={22}
        color={t.fg}
        style={{ marginTop: 1 }}
      />
      {/* Conteneur textuel flexible (flex: 1) regroupant le titre et la description sur le reste de la largeur */}
      <View style={{ flex: 1 }}>
        {/* Titre en gras héritant de la couleur de premier plan et aligné selon RTL/LTR */}
        <Text
          style={[
            styles.title,
            { color: t.fg, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {title}
        </Text>
        {/* Paragraphe descriptif optionnel de 12px affiché uniquement si `detail` est non vide */}
        {detail ? (
          <Text
            style={[
              styles.detail,
              { color: t.fg, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Styles graphiques de la bannière d'alerte (compilés par StyleSheet) */
const styles = StyleSheet.create({
  // Cartouche principal : espacement interne de 14px, coins arrondis (radius.card = 16px) et écart de 10px entre icône et texte
  box: {
    gap: 10,
    padding: 14,
    borderRadius: radius.card,
  },
  // Typographie du titre principal (14px, semi-bold 600, interligne 20px)
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  // Typographie du texte de détail secondaire (12px, interligne 17px, espacé de 2px sous le titre)
  detail: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
});
