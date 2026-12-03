/**
 * FICHIER : src/components/Chips.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-043
 * COMPOSANT : Chips (Barre Horizontale de Pastilles Filtrantes)
 *
 * MISSION DU FICHIER :
 * Fournir un sélecteur horizontal compact sous forme de pastilles cliquables (« chips »),
 * permettant de choisir une option parmi une liste (filtre de période, de catégorie, de type, etc.).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Réutilisé sur les écrans de listes, analyses, produits ou calendrier afin d'offrir un filtrage
 * instantané en un tap, compatible avec le défilement horizontal et la langue arabe (RTL).
 *
 * RÔLE DU COMPOSANT :
 * Fournit une barre de sélection horizontale à défilement libre (`ScrollView horizontal`)
 * permettant à l'utilisateur de basculer instantanément de filtre ou de catégorie.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Présente une rangée horizontale défilable (sans barre de défilement visible) de pastilles pilules
 * arrondies (hauteur 36px, rayon 18px, espacées de 8px), ordonnées de droite à gauche en arabe :
 * - État inactif : fond blanc, fine bordure grise (`colors.border`), texte vert forêt foncé (`colors.forest`).
 * - État actif : fond plein vert vif (`colors.green`), bordure verte, texte blanc semi-gras.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : support JSX du composant fonctionnel.
 * - `react-native` (`Pressable`, `ScrollView`, `StyleSheet`, `Text`) : barre horizontale défilable,
 *   pastilles cliquables avec accessibilité `selected`, libellés et styles pilule.
 * - `@/constants/theme` (`colors`) : couleurs `white`, `border`, `green` et `forest`.
 * - `@/utils/i18n` (`useTranslation`) : fournit `isRTL` pour inverser l'ordre horizontal des pastilles en arabe.
 */

// Support React pour le rendu JSX
import React from 'react';
// Briques React Native : `ScrollView` crée le rail horizontal défilable, `Pressable` rend chaque pastille cliquable, `Text` affiche son libellé, `StyleSheet` définit la forme pilule
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
// Constantes de thème : fournit les couleurs blanc, bordure grise, vert actif et vert forêt du texte
import { colors } from '@/constants/theme';
// Hook de traduction : fournit `isRTL` pour inverser l'ordre des pastilles (`row-reverse`) quand l'application est en arabe
import { useTranslation } from '@/utils/i18n';

/**
 * Interface d'une option de pastille.
 */
interface ChipOption {
  /** Valeur technique de filtrage associée à l'option */
  value: string;
  /** Libellé textuel affiché dans la pastille */
  label: string;
}

/**
 * Propriétés du composant Chips.
 */
interface ChipsProps {
  /** Liste de toutes les pastilles disponibles pour le choix */
  options: ChipOption[];
  /** Valeur technique actuellement sélectionnée */
  value: string;
  /** Callback notifiant le parent du choix d'une nouvelle pastille */
  onChange: (v: string) => void;
}

/**
 * Barre de pastilles filtrantes défilables horizontalement.
 */
export function Chips({ options, value, onChange }: ChipsProps) {
  // Détection du sens de lecture droite-à-gauche pour ordonner les pastilles en arabe
  const { isRTL } = useTranslation();

  return (
    // Rail horizontal défilable librement sans indicateur visuel de scroll
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, flexDirection: isRTL ? 'row-reverse' : 'row' }}
    >
      {/* Génère une pastille tactile pour chaque option */}
      {options.map((o) => {
        // Indique si cette pastille correspond à la valeur active sélectionnée
        const on = o.value === value;
        return (
          // Pastille pilule interactive annonçant son état sélectionné aux lecteurs d'écran
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.chip, on && styles.on]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            {/* Libellé de la pastille (vert forêt au repos, blanc lorsque sélectionnée) */}
            <Text style={[styles.text, on && { color: colors.white }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// Feuille de styles des pastilles pilules
const styles = StyleSheet.create({
  // Conteneur individuel de pastille avec forme pilule
  chip: {
    // Marge interne latérale garantissant un espacement aéré du texte
    paddingHorizontal: 14,
    // Hauteur standard de 36px adaptée aux cibles tactiles
    height: 36,
    // Rayon de bordure semi-circulaire (moitié de 36px)
    borderRadius: 18,
    // Fond blanc au repos
    backgroundColor: colors.white,
    // Bordure fine de délimitation
    borderWidth: 1,
    // Couleur de bordure grise discrète
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Style spécifique lorsque la pastille est active
  on: {
    // Fond vert énergique indiquant la sélection active
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  // Typographie du texte de la pastille
  text: {
    // Taille de police 13px
    fontSize: 13,
    // Graisse semi-grasse
    fontWeight: '600',
    // Couleur vert forêt
    color: colors.forest,
  },
});
