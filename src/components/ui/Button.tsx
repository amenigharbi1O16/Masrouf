/**
 * FICHIER : src/components/ui/Button.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-054
 * COMPOSANT : Button (Bouton d'Action Atomique)
 *
 * MISSION DU FICHIER :
 * Fournir le composant de bouton universel de Masrouf, utilisé pour toutes les actions interactives :
 * - Gère 3 variantes sémantiques distinctes :
 *   1. `primary` (par défaut) : fond vert forêt/émeraude (`colors.deepGreen` #2E7D43), texte blanc en gras.
 *   2. `secondary` : fond vert menthe douce (`colors.mint` #D9EEDD), texte vert foncé (`colors.forest`) contrasté.
 *   3. `danger` : fond rouge corail (#DC7770), texte blanc (pour les actions destructives ou la déconnexion).
 * - Intègre la gestion native de l'animation de chargement (`loading`) avec le composant natif `ActivityIndicator`.
 * - Gère l'état désactivé (`disabled`) avec une atténuation d'opacité à 50% et blocage des clics.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il garantit une cohérence ergonomique et visuelle totale. Si l'on souhaite ajuster la hauteur
 * ou l'arrondi de tous les boutons de l'application, une seule modification ici impacte les 80 écrans.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un grand bouton tactile spacieux (hauteur minimale de 52px, coins arrondis à 14px).
 * - Un texte parfaitement centré en graisse semi-bold (taille 15px).
 * - Un retour visuel tactile au toucher (atténuation d'opacité à 85% lors du clic).
 * - Si `loading = true` : le texte est remplacé par un spinner animé blanc ou vert.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : définition du composant fonctionnel JSX `Button`.
 * - `react-native` (`Pressable`, `ActivityIndicator`, `Text`, `StyleSheet`) : surface tactile avec état `pressed`, spinner d'attente animé, libellé centré mono-ligne et feuille de styles native.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs des variantes (`green`, `coral`, `mint`, `white`) et arrondi `radius.control`.
 */

// Noyau React : permet de déclarer le composant fonctionnel JSX Button
import React from 'react';
// Primitives React Native : Pressable gère le toucher et l'état pressé, ActivityIndicator affiche le spinner si loading=true, Text affiche le libellé, StyleSheet compile les styles
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
// Constantes de thème : couleurs des variantes (green, coral, mint, white) et arrondi standard des contrôles (radius.control)
import { colors, radius } from '@/constants/theme';

/**
 * Variantes de style disponibles pour le bouton.
 */
type Variant = 'primary' | 'secondary' | 'danger';

/**
 * Propriétés attendues par le composant Button.
 */
interface Props {
  /** Texte d'action affiché au centre du bouton (ajusté automatiquement sur une ligne) */
  label: string;
  /** Fonction exécutée lorsque l'utilisateur appuie sur le bouton actif */
  onPress: () => void;
  /** Variante sémantique et chromatique : 'primary' (vert), 'secondary' (menthe) ou 'danger' (corail) */
  variant?: Variant;
  /** Désactive les clics et atténue l'opacité du bouton à 50% */
  disabled?: boolean;
  /** Remplace le texte par un spinner animé ActivityIndicator et bloque les clics multiples */
  loading?: boolean;
}

/**
 * MISSION DU COMPOSANT :
 * Rendre un bouton tactile accessible et réactif.
 *
 * RÔLE DANS L'APPLICATION :
 * Encapsule la primitive `Pressable` avec retour d'état, couleurs de charte et gestion d'accessibilité.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Le bouton d'action rectangulaire aux coins adoucis avec son texte ou son spinner de chargement.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
}: Props) {
  // Détermine si le bouton doit être inactif (désactivé manuellement ou en cours de chargement)
  const off = disabled || loading;
  
  // Attribution dynamique de la couleur de fond selon la variante
  const bg =
    variant === 'primary'
      ? colors.green
      : variant === 'danger'
        ? colors.coral
        : colors.mint;
        
  // Attribution dynamique de la couleur du texte (blanc pour primary/danger, vert forêt pour secondary)
  const fg = variant === 'secondary' ? colors.green : colors.white;

  return (
    // Primitive Pressable native avec rôle d'accessibilité bouton, état désactivé et retour visuel d'opacité (0.5 inactif, 0.85 pressé)
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: bg, opacity: off ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      {/* Si l'action est en cours de traitement, affiche le spinner d'attente coloré (fg) à la place du texte */}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        /* Libellé centré forcé sur une seule ligne avec réduction automatique de police si le texte traduit est long */
        <Text
          style={[styles.label, { color: fg }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// Feuilles de styles StyleSheet compilées en C++ natif
const styles = StyleSheet.create({
  // Conteneur rectangulaire du bouton : hauteur minimale confortable de 52px, coins arrondis (radius.control) et centrage du contenu
  base: {
    minHeight: 52,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  // Typographie du libellé d'action : 15px, semi-bold 600, aligné au centre
  label: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
