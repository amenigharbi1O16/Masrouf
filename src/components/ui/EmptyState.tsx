/**
 * FICHIER : src/components/ui/EmptyState.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-055
 * COMPOSANT : EmptyState (Composant d'État Vide Pédagogique)
 *
 * MISSION DU FICHIER :
 * Fournir une carte pédagogique réutilisable pour guider l'utilisateur lorsqu'une liste,
 * une période ou une section métier ne contient encore aucune donnée.
 *
 * RÔLE DU COMPOSANT :
 * Présenté à l'utilisateur lorsqu'une section, un tableau ou une entité ne contient aucune donnée :
 * - Liste de produits vide dans `produits.tsx`
 * - Absence de budget actif dans `analyses.tsx` ou `calendrier.tsx`
 * - Aucun utilisateur trouvé lors d'une recherche admin dans `utilisateurs.tsx`
 * - Aucune période clôturée dans `points.tsx`
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Évite d'afficher un écran vide déroutant en expliquant clairement la situation et en
 * proposant directement un bouton d'action pour créer le premier élément ou débloquer le parcours.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Grande carte blanche aux coins arrondis (radius hero 24), médaillon circulaire vert menthe doux (56x56)
 * contenant une icône verte IonIcons, titre clair en vert forêt, paragraphe descriptif centré
 * et bouton d'action pleine largeur pour créer la première ressource.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : définition du composant fonctionnel JSX `EmptyState`.
 * - `react-native` (`View`, `Text`, `StyleSheet`) : carte blanche centrée, médaillon circulaire, textes et styles natifs.
 * - `@expo/vector-icons` (`Ionicons`) : rendu de l'icône vectorielle 26px au centre du médaillon (`leaf-outline` par défaut).
 * - `@/constants/theme` (`colors`, `radius`) : couleurs de la carte (`white`, `mint`, `green`, `forest`, `muted`) et arrondi `radius.hero`.
 * - `./Button` (`Button`) : bouton d'action principal affiché pleine largeur si `actionLabel` et `onAction` sont fournis.
 */

// Librairie d'icônes vectorielles : affiche le pictogramme vert de 26px dans le médaillon circulaire (ex: 'leaf-outline')
import { Ionicons } from '@expo/vector-icons';
// Noyau React : permet de déclarer le composant fonctionnel JSX EmptyState
import React from 'react';
// Primitives React Native : View pour la carte blanche et le médaillon rond, Text pour le titre et le détail centrés, StyleSheet pour les styles
import { StyleSheet, Text, View } from 'react-native';
// Constantes de thème : fournit les couleurs de carte/textes (white, mint, green, forest, muted) et le grand arrondi (radius.hero)
import { colors, radius } from '@/constants/theme';
// Bouton d'action atomique : affiche le bouton principal pleine largeur sous la description lorsque l'état vide propose une action
import { Button } from './Button';

/**
 * Propriétés du composant EmptyState.
 */
interface Props {
  // Icône vectorielle thématique IonIcons affichée au centre du médaillon (défaut: 'leaf-outline')
  icon?: keyof typeof Ionicons.glyphMap;
  // Titre principal concis décrivant la situation vide (ex: "Aucun produit existant")
  title: string;
  // Explication ou conseil pratique pour guider l'utilisateur
  detail?: string;
  // Libellé du bouton d'action principal optionnel (ex: "Créer un budget", "Ajouter un produit")
  actionLabel?: string;
  // Callback déclenché lors de la pression sur le bouton d'action
  onAction?: () => void;
}

/**
 * MISSION DU COMPOSANT :
 * Présenter un état vide accueillant, compréhensible et immédiatement actionnable.
 *
 * RÔLE DANS L'APPLICATION :
 * Compose une carte blanche structurée avec icône thématique, message court et bouton optionnel.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Un médaillon vert menthe, un titre centré en vert forêt, un texte explicatif optionnel
 * et, si `actionLabel` + `onAction` existent, un bouton pleine largeur en bas de la carte.
 */
export function EmptyState({
  icon = 'leaf-outline',
  title,
  detail,
  actionLabel,
  onAction,
}: Props) {
  return (
    // Carte blanche d'arrière-plan avec grand arrondi (radius 24) et centrage vertical
    <View style={styles.box}>
      {/* Médaillon circulaire vert menthe de 56x56 avec icône verte au centre */}
      <View style={styles.badge}>
        <Ionicons name={icon} size={26} color={colors.green} />
      </View>

      {/* Titre informatif en vert forêt centré */}
      <Text style={styles.title}>{title}</Text>

      {/* Paragraphe explicatif gris ardoise centré */}
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}

      {/* Bouton d'action contextuel étiré sur toute la largeur (`alignSelf: 'stretch'`) si libellé et callback sont fournis */}
      {actionLabel && onAction ? (
        <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
          {/* Bouton principal déclenchant l'action corrective ou de création */}
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/** Styles graphiques de l'état vide */
const styles = StyleSheet.create({
  // Boîte conteneur avec fond blanc pur, coins très arrondis et rembourrage de 24px
  box: {
    backgroundColor: colors.white,
    borderRadius: radius.hero,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  // Médaillon circulaire (56x56) vert menthe douce (#D9EEDD)
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Typographie du titre (18px, semi-bold 600) en vert forêt
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.forest,
    textAlign: 'center',
  },
  // Typographie de la description (14px, regular) en vert grisé
  detail: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
  },
});
