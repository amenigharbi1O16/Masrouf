/**
 * FICHIER : src/components/CategoryPicker.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-042
 * COMPOSANT : CategoryPicker (Sélecteur Visuel de Catégories à Deux États)
 *
 * MISSION DU FICHIER :
 * Fournir un composant de sélection tactile épuré et ergonomique permettant à l'utilisateur
 * de cocher et décocher les catégories actives qu'il souhaite suivre.
 * - Affiche en haut un bandeau compteur dynamique du nombre de catégories sélectionnées.
 * - Sépare nettement les catégories actives en deux rayons majeurs : « Produits d'épicerie »
 *   et « Dépenses fixes » (les catégories enfants sont automatiquement rangées dans Dépenses fixes).
 * - Gère une interaction tactile fluide avec retour visuel immédiat (coche vectorielle + 'Sélectionné' vs 'Choisir').
 * - Affiche également la description éventuelle, un badge « Perso » et des boutons Éditer/Supprimer
 *   pour les catégories personnalisées lorsque les callbacks associés sont fournis.
 * - Prise en charge native complète du sens de lecture droite-à-gauche (RTL) pour l'arabe.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est utilisé à la fois pendant l'assistant d'accueil post-inscription (`src/app/onboarding.tsx`)
 * et dans les paramètres de gestion de profil (`src/app/gerer-categories.tsx`).
 * Il assure une cohérence graphique absolue entre la première découverte et la personnalisation ultérieure.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (POUR L'UTILISATEUR) :
 * - En haut : un badge vert translucide affichant une case à cocher, le libellé « Catégories sélectionnées : »
 *   et une pastille sombre contenant le compteur exact `selected.length`.
 * - Deux blocs thématiques avec titres gras en vert forêt : 'Produits d'épicerie' et 'Dépenses fixes'.
 * - Pour chaque catégorie active : une rangée spacieuse (hauteur minimale tactile de 46px) contenant
 *   l'icône de catégorie, le nom traduit (et sa description optionnelle dessous), un badge bleu « Perso »
 *   + icônes crayon/corbeille si catégorie personnalisée, et à droite (ou gauche en arabe) le statut interactif
 *   « Choisir » ou coche vectorielle + « Sélectionné ».
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` : construction du composant fonctionnel JSX.
 * - `react-native` (`Pressable`, `StyleSheet`, `Text`, `View`) : lignes tactiles, boutons d'action, compteur et styles.
 * - `@expo/vector-icons` (`Ionicons`) : icône compteur, icônes de chaque catégorie, crayon, corbeille et coche `checkmark`.
 * - `@/constants/theme` (`colors`) : couleurs vert forêt, blanc, gris et gris atténué.
 * - `@/state/types` (`Category`) : type des objets catégories manipulés.
 * - `@/utils/i18n` (`useTranslation`) : traduction des titres, compteurs, libellés et noms de catégories + `isRTL`.
 * - `@/utils/categoryIcons` (`getCategoryIcon`) : résolution de l'icône propre à chaque catégorie.
 * - `./ui` (`SectionTitle`) : titres de section des deux groupes.
 * - `@/utils/categoryMatching` (`isChildrenCategory`) : classement des catégories enfants dans le groupe Dépenses fixes.
 */

// Support React pour le composant JSX
import React from 'react';
// Briques React Native : `Pressable` rend les lignes et boutons crayon/corbeille cliquables, `View`/`Text`/`StyleSheet` structurent l'affichage
import { Pressable, StyleSheet, Text, View } from 'react-native';
// Icônes vectorielles Ionicons : affiche la case à cocher du compteur, l'icône de chaque catégorie, les actions crayon/corbeille et la coche de sélection
import { Ionicons } from '@expo/vector-icons';
// Palette de couleurs de Masrouf : fournit `forest`, `white`, `muted` et `gray`
import { colors } from '@/constants/theme';
// Type TypeScript représentant une catégorie (`id`, `name`, `kind`, `active`, `isCustom`, `description`, `color`)
import type { Category } from '@/state/types';
// Système de traduction multilingue : fournit `t`, `isRTL` et `traduireCategorie` pour afficher les textes dans la langue active
import { useTranslation } from '@/utils/i18n';
// Résolveur d'icône représentative par catégorie : associe une icône Ionicons à chaque nom/type de catégorie
import { getCategoryIcon } from '@/utils/categoryIcons';
// Composant de titre de section réutilisable : affiche les grands titres « Produits d'épicerie » et « Dépenses fixes »
import { SectionTitle } from './ui';
// Utilitaire métier : détecte les catégories enfants pour les regrouper sous « Dépenses fixes » et non « Produits d'épicerie »
import { isChildrenCategory } from '@/utils/categoryMatching';

/** Propriétés acceptées par le sélecteur de catégories `CategoryPicker`. */
interface CategoryPickerProps {
  /** Liste complète des catégories disponibles (seules celles avec `active === true` sont affichées) */
  categories: Category[];
  /** Tableau des identifiants (`id`) actuellement cochés */
  selected: string[];
  /** Fonction appelée avec l'`id` de la catégorie lorsqu'on appuie sur sa ligne */
  onToggle: (id: string) => void;
  /** Callback optionnel déclenché au clic sur l'icône crayon d'une catégorie personnalisée (`isCustom`) */
  onEditCategory?: (category: Category) => void;
  /** Callback optionnel déclenché au clic sur l'icône corbeille d'une catégorie personnalisée (`isCustom`) */
  onDeleteCategory?: (id: string) => void;
}

/**
 * MISSION DU COMPOSANT :
 * Rendre la liste des catégories avec sélection tactile à deux états ('Choisir' et '✓ Sélectionné').
 *
 * RÔLE DANS L'APPLICATION :
 * Permet à l'utilisateur de cliquer sur une catégorie pour l'ajouter ou la retirer de sa sélection active.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La liste ordonnée des catégories avec détection d'appui tactile et inversion RTL en langue arabe.
 */
export function CategoryPicker({
  categories,
  selected,
  onToggle,
  onEditCategory,
  onDeleteCategory,
}: CategoryPickerProps) {
  // Fonctions de traduction et sens d'écriture
  const { t, isRTL, traduireCategorie } = useTranslation();

  // Découpage des catégories actives en deux groupes distincts :
  // 1) Produits d'épicerie (`kind === 'product'` hors catégories enfants)
  // 2) Dépenses fixes (`kind === 'expense'` ou catégories enfants)
  const groups: [string, Category[]][] = [
    [t('categories_produits'), categories.filter((c) => c.kind === 'product' && !isChildrenCategory(c) && c.active)],
    [t('categories_depenses'), categories.filter((c) => (c.kind === 'expense' || isChildrenCategory(c)) && c.active)],
  ];

  return (
    // Conteneur global avec espacement de 20px entre les deux grands rayons
    <View style={{ gap: 20 }}>
      {/* =========================================================================
          COMPTEUR DYNAMIQUE DE CATÉGORIES SÉLECTIONNÉES
          - Initialisé à 0 à la découverte
          - S'incrémente automatiquement (+1) quand une catégorie est cochée
          - Se décrémente automatiquement (-1) quand une catégorie est décochée
          - Reflète la sélection réelle sans aucune valeur codée en dur
          ========================================================================= */}
      <View
        style={[
          styles.counterBanner,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View
          style={[
            styles.counterBadge,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Icône de case à cocher vectorielle évolutive */}
          <Ionicons
            name={selected.length > 0 ? 'checkbox-outline' : 'square-outline'}
            size={20}
            color={colors.forest}
          />
          {/* Libellé textuel traduit selon la langue active (FR: Catégories sélectionnées, AR: الفئات المحددة, EN: Selected categories) */}
          <Text style={[styles.counterLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
            {t('categories_selectionnees')} :
          </Text>
          {/* Pastille numérique affichant le décompte exact et réactif */}
          <View style={styles.counterPill}>
            <Text style={styles.counterNumber}>{selected.length}</Text>
          </View>
        </View>
      </View>

      {groups.map(([title, list]) => (
        <View key={title} style={{ gap: 4 }}>
          {/* Titre de section stylisé en vert forêt (Produits d'épicerie ou Dépenses fixes) */}
          <SectionTitle style={[styles.sectionTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
            {title}
          </SectionTitle>

          {/* Rendu des lignes de catégories pour ce rayon */}
          {list.map((c) => {
            // Vérification si cette catégorie fait partie du tableau des catégories sélectionnées
            const on = selected.includes(c.id);
            // Traduction automatique du libellé selon la langue active
            const labelNom = traduireCategorie(c.name);

            return (
              // Zone cliquable tactile avec opacité réduite au toucher (pressed)
              <Pressable
                key={c.id}
                onPress={() => onToggle(c.id)}
                style={({ pressed }) => [
                  styles.row,
                  // Inverse l'agencement horizontal en mode arabe (RTL)
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={labelNom}
              >
                {/* Conteneur gauche associant l'icône évocatrice et le libellé de la catégorie */}
                <View
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 10,
                    flex: 1,
                  }}
                >
                  {/* Icône Ionicons descriptive propre à la catégorie (restaurant, voiture, reçu, etc.) */}
                  <Ionicons
                    name={getCategoryIcon(c.name, c.kind)}
                    size={20}
                    color={c.color || (on ? colors.forest : colors.muted)}
                  />
                  {/* Bloc texte : nom traduit et description optionnelle */}
                  <View style={{ flex: 1 }}>
                    {/* Nom traduit de la catégorie (gris foncé au repos, vert forêt semi-gras si cochée) */}
                    <Text
                      style={[
                        styles.name,
                        { textAlign: isRTL ? 'right' : 'left' },
                        on && styles.nameSelected,
                      ]}
                    >
                      {labelNom}
                    </Text>
                    {/* Sous-texte descriptif optionnel affiché uniquement si `c.description` est renseigné */}
                    {c.description ? (
                      <Text
                        style={[
                          styles.description,
                          { textAlign: isRTL ? 'right' : 'left' },
                        ]}
                      >
                        {c.description}
                      </Text>
                    ) : null}
                  </View>

                  {/* Badge bleu « Perso » identifiant les catégories créées par l'utilisateur */}
                  {c.isCustom && (
                    <View style={styles.customBadge}>
                      <Text style={styles.customBadgeText}>Perso</Text>
                    </View>
                  )}
                </View>

                {/* Boutons d'édition (crayon) et de suppression (corbeille rouge) pour les catégories personnalisées */}
                {c.isCustom && (onEditCategory || onDeleteCategory) && (
                  <View
                    style={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      alignItems: 'center',
                      gap: 6,
                      marginHorizontal: 4,
                    }}
                  >
                    {/* Bouton crayon vert forêt ouvrant la modification sans cocher/décocher la ligne */}
                    {onEditCategory && (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          onEditCategory(c);
                        }}
                        hitSlop={8}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons name="pencil-outline" size={16} color={colors.forest} />
                      </Pressable>
                    )}
                    {/* Bouton corbeille rouge supprimant la catégorie sans cocher/décocher la ligne */}
                    {onDeleteCategory && (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          onDeleteCategory(c.id);
                        }}
                        hitSlop={8}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons name="trash-outline" size={16} color="#E11D48" />
                      </Pressable>
                    )}
                  </View>
                )}

                {/* Bouton d'action avec icône vectorielle Ionicons : affiche une coche vectorielle + 'Sélectionné' ou 'Choisir' sans aucun emoji */}
                <View
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {/* Coche vectorielle Ionicons lorsque la catégorie est sélectionnée */}
                  {on && (
                    <Ionicons
                      name="checkmark"
                      size={15}
                      color={colors.forest}
                    />
                  )}
                  {/* Libellé textuel traduit ('Sélectionné' ou 'Choisir') */}
                  <Text style={[styles.state, on && styles.stateSelected]}>
                    {on ? t('selectionne') : t('selectionner')}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// Feuilles de styles StyleSheet natives garantissant une fluidité à 60 FPS
const styles = StyleSheet.create({
  // Titre du rayon : grande police 20px en gras vert forêt
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.forest,
    marginTop: 12,
    marginBottom: 6,
  },
  // Conteneur centré du compteur dynamique de catégories sélectionnées
  counterBanner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 4,
  },
  // Badge visuel du compteur avec bordure douce et fond vert menthe translucide
  counterBadge: {
    backgroundColor: 'rgba(28, 81, 67, 0.08)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(28, 81, 67, 0.16)',
  },
  // Libellé textuel du compteur
  counterLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.forest,
  },
  // Pastille ronde vert forêt pour le chiffre dynamique
  counterPill: {
    backgroundColor: colors.forest,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 2,
    minWidth: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Chiffre dynamique en lettres blanches très lisibles
  counterNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  // Ligne de catégorie : hauteur confortable au toucher (46px minimum) avec séparateur visuel naturel
  row: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    minHeight: 46,
  },
  // Nom de la catégorie non cochée
  name: {
    fontSize: 15,
    fontWeight: '400',
    color: '#4A5568',
    flex: 1,
  },
  // Nom de la catégorie cochée : passe en vert forêt avec graisse semi-bold
  nameSelected: {
    color: colors.forest,
    fontWeight: '500',
  },
  // Libellé de l'action à droite ('Choisir')
  state: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
  // Libellé de l'action cochée ('✓ Sélectionné')
  stateSelected: {
    color: colors.forest,
    fontWeight: '700',
  },
  // Texte descriptif secondaire sous le nom de catégorie
  description: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  // Badge bleu pâle signalant une catégorie personnalisée
  customBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  // Texte bleu vif « Perso » à l'intérieur du badge
  customBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1565C0',
  },
  // Petit carré gris clair entourant les icônes d'édition et de suppression
  actionIconBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
  },
});
