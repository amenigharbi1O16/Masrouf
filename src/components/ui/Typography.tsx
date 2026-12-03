/**
 * FICHIER : src/components/ui/Typography.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-059
 * COMPOSANT : Typographie Atomique (Eyebrow, SectionTitle, Body, Hint)
 *
 * MISSION DU FICHIER :
 * Fournir les quatre briques typographiques réutilisables de Masrouf (`Eyebrow`, `SectionTitle`,
 * `Body`, `Hint`) avec alignement RTL/LTR automatique selon la langue active.
 *
 * RÔLE DU COMPOSANT :
 * Définit la hiérarchie typographique standardisée de l'application Masrouf :
 * 1. `Eyebrow` : surtitre en petits caractères grisés (`colors.muted`, taille 14, interlignage 20).
 * 2. `SectionTitle` : titre de section en vert forêt profond (`colors.forest`, taille 18, semi-gras 600, interlignage 26).
 * 3. `Body` : corps de texte de paragraphe descriptif (`colors.muted`, taille 14, interlignage 20).
 * 4. `Hint` : mention d'aide ou conseil discret (`colors.muted`, taille 12, interlignage 17).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Évite de dupliquer les tailles de police, interlignages, couleurs et règles d'alignement
 * arabe/français/anglais dans chaque écran et chaque carte de l'application.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Assure une lisibilité harmonieuse et une échelle typographique uniforme sur tous les écrans,
 * avec alignement automatique à droite en arabe et à gauche en français/anglais.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : définition des composants fonctionnels et typage `React.ReactNode` pour le contenu enfant.
 * - `react-native` (`Text`, `StyleProp`, `TextStyle`) : affichage natif des textes et typage des surcharges de style.
 * - `@/constants/theme` (`colors`) : couleurs typographiques `colors.muted` et `colors.forest`.
 * - `@/utils/i18n` (`useTranslation`) : drapeau `isRTL` pour basculer `textAlign` et `writingDirection`.
 */

// Noyau React : permet de déclarer les 4 composants fonctionnels et de typer `children` avec `React.ReactNode`
import React from 'react';
// Primitives React Native : Text rend chaque niveau typographique à l'écran ; StyleProp et TextStyle typent les surcharges de style optionnelles
import { StyleProp, Text, TextStyle } from 'react-native';
// Constantes de thème : fournit colors.muted (textes secondaires/aides) et colors.forest (titres de section)
import { colors } from '@/constants/theme';
// Système d'internationalisation : expose isRTL pour aligner automatiquement les textes à droite en arabe (rtl) ou à gauche (ltr)
import { useTranslation } from '@/utils/i18n';

/**
 * Propriétés standard pour les éléments typographiques.
 */
type TypographyProps = {
  /** Contenu textuel ou nœuds React affichés dans le composant typographique */
  children: React.ReactNode;
  /** Styles externes optionnels fusionnés après les styles par défaut du composant */
  style?: StyleProp<TextStyle>;
};

/**
 * Surtitre décoratif ou indicateur d'étape.
 * Apparaît au-dessus des titres de section pour contextualiser la période ou l'étape (ex: "NOVEMBRE 2026").
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un texte discret 14px gris ardoise aligné selon le sens de lecture actif.
 */
export const Eyebrow = ({ children, style }: TypographyProps) => {
  // Détection du sens RTL pour aligner le texte à droite en arabe
  const { isRTL } = useTranslation();
  return (
    // Texte 14px gris ardoise discret
    <Text
      style={[
        {
          fontSize: 14,
          lineHeight: 20,
          color: colors.muted,
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

/**
 * Titre de section standard d'écran.
 * Met en valeur les grands blocs de contenu (ex: "Vos catégories", "Transactions récentes").
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un titre 18px semi-gras vert forêt (`colors.forest`) aligné selon RTL/LTR.
 */
export const SectionTitle = ({ children, style }: TypographyProps) => {
  // Détection du sens RTL pour aligner le texte à droite en arabe
  const { isRTL } = useTranslation();
  return (
    // Titre 18px semi-bold 600 en vert forêt (#112B28)
    <Text
      style={[
        {
          fontSize: 18,
          lineHeight: 26,
          fontWeight: '600',
          color: colors.forest,
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

/**
 * Corps de texte pour paragraphes et descriptions.
 * Utilisé pour les explications de formulaires, consignes et détails de cartes.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un paragraphe lisible 14px gris ardoise (`colors.muted`) aligné selon RTL/LTR.
 */
export const Body = ({ children, style }: TypographyProps) => {
  // Détection du sens RTL pour aligner le texte à droite en arabe
  const { isRTL } = useTranslation();
  return (
    // Texte courant 14px regular avec interlignage confortable de 20px
    <Text
      style={[
        {
          fontSize: 14,
          lineHeight: 20,
          color: colors.muted,
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};

/**
 * Note explicative ou conseil discret de bas de formulaire.
 * Donne une astuce d'utilisation ou une précision sans surcharger l'interface.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Une note compacte 12px gris ardoise (`colors.muted`) alignée selon RTL/LTR.
 */
export const Hint = ({ children, style }: TypographyProps) => {
  // Détection du sens RTL pour aligner le texte à droite en arabe
  const { isRTL } = useTranslation();
  return (
    // Petit texte 12px discret avec interlignage fin de 17px
    <Text
      style={[
        {
          fontSize: 12,
          lineHeight: 17,
          color: colors.muted,
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
};
