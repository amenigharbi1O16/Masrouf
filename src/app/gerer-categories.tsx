/**
 * FICHIER : src/app/gerer-categories.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-021
 * ÉCRAN : ECRAN-USER-02 (Gestion des Catégories Suivies par l'Utilisateur)
 *
 * MISSION DU FICHIER :
 * Permettre à l'utilisateur de modifier à tout moment la sélection des catégories
 * de courses et de dépenses qu'il souhaite suivre activement dans son tableau de bord.
 * - Réutilise le sélecteur `CategoryPicker` à bascule 'Choisir' / '✓ Sélectionné'.
 * - Préserve l'intégrité des données passées : décocher une catégorie ne supprime aucun achat historique dans SQLite.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il offre une personnalisation continue de l'expérience financière. Si les besoins du foyer
 * évoluent (ex: arrivée d'un bébé, emménagement dans un nouveau logement), l'utilisateur
 * active ou désactive les rayons concernés en un clic.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre traduit 'Gérer les catégories' et flèche de retour arrière.
 * - Le surtitre 'CHOISISSEZ CE QUE VOUS SUIVEZ' avec une phrase explicative rassurante.
 * - La liste des catégories réparties entre 'Produits d'épicerie' et 'Dépenses fixes',
 *   avec un bouton tactile réactif à droite de chaque ligne basculant entre 'Choisir' et '✓ Sélectionné'.
 * - Une bannière d'alerte jaune si l'utilisateur décoche tout ('Sélectionnez au moins une catégorie').
 * - Des bannières de succès (verte) ou d'erreur (rouge) lors de la suppression d'une catégorie personnalisée.
 * - Un grand bouton vert 'Enregistrer les catégories (X)' affichant le nombre d'éléments sélectionnés.
 * - Un bouton secondaire clair 'Annuler'.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useRouter`) : retour arrière ou redirection directe vers l'onglet d'accueil `/(tabs)` avec ancre sur les catégories.
 * - `react` (`useState`) : gestion des IDs de catégories cochées (`selected`) et des bannières de retour utilisateur.
 * - `react-native` (`Alert`, `Platform`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : boîte de confirmation de suppression native vs navigateur web et feuille de styles.
 * - `@expo/vector-icons` (`Ionicons`) : icônes vectorielles disponibles pour les contrôles visuels de l'écran.
 * - Composants internes (`CategoryPicker`, `Screen`, `AlertBanner`, `Body`, `Button`, `Eyebrow`, `SectionTitle`) : grille interactive des catégories et mise en page cohérente.
 * - Thème, Store, Types & i18n (`colors`, `useStore`, `Category`, `useTranslation`) : palette vert forêt, persistance SQLite (`setUserCategories`, `deleteCustomCategory`) et traductions FR/AR.
 */

// Hook de navigation Expo Router utilisé pour revenir en arrière ou rediriger vers `/(tabs)` après enregistrement
import { useRouter } from 'expo-router';
// `React` et `useState` gérant la liste des catégories sélectionnées ainsi que les messages de succès ou d'erreur de suppression
import React, { useState } from 'react';
// Primitives React Native : `Alert` (dialogue natif de confirmation) et `Platform` (détection Web pour `window.confirm`), plus `StyleSheet`, `Text`, `TouchableOpacity`, `View`
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
// Icônes vectorielles Ionicons utilisées pour l'interface graphique d'actions complémentaires
import { Ionicons } from '@expo/vector-icons';
// Composant réutilisable de sélection affichant les catégories réparties en deux sections avec bascule et bouton de suppression
import { CategoryPicker } from '@/components/CategoryPicker';
// Conteneur d'écran affichant la barre supérieure avec titre, flèche de retour et zone défilante
import { Screen } from '@/components/Screen';
// Composants atomiques d'interface : bannières colorées (succès/erreur/avertissement), texte descriptif, boutons, surtitre et titre de section
import { AlertBanner, Body, Button, Eyebrow, SectionTitle } from '@/components/ui';
// Palette officielle de couleurs (vert forêt `colors.forest`, blanc `colors.white`) utilisée dans les styles de boutons
import { colors } from '@/constants/theme';
// Magasin d'état global connecté à SQLite fournissant le catalogue `db.categories`, le profil `me` et les actions (`deleteCustomCategory`, `setUserCategories`)
import { useStore } from '@/state/store';
// Type TypeScript `Category` décrivant la structure d'une catégorie (id, nom, type produit/dépense, statut personnalisé)
import type { Category } from '@/state/types';
// Système d'internationalisation fournissant `t` (traduction FR/AR) et `isRTL` (alignement droite-gauche)
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran de modification des catégories personnalisées de l'utilisateur.
 */
export default function ManageCategoriesScreen() {
  // Hook de navigation Expo Router pour revenir à l'écran précédent
  const router = useRouter();
  // Extraction des données de catalogue, du profil utilisateur et des actions
  const { db, me, actions } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL } = useTranslation();

  // État local : tableau contenant les IDs des catégories actuellement sélectionnées par l'utilisateur (repli sur les catégories actives par défaut)
  const [selected, setSelected] = useState<string[]>(() => {
    if (me?.categoryIds && me.categoryIds.length > 0) return me.categoryIds;
    return db.categories
      .filter((c) => c.active && (db.defaultPercentages[c.id] > 0 || (c as any).isDefault))
      .map((c) => c.id);
  });
  // Message d'erreur rouge si la suppression d'une catégorie utilisée échoue dans SQLite
  const [deleteError, setDeleteError] = useState('');
  // Message de confirmation vert affiché en haut de l'écran après une opération réussie
  const [successMsg, setSuccessMsg] = useState('');

  // Ajoute ou retire l'identifiant d'une catégorie de la liste `selected` au toucher
  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  /**
   * MISSION DE LA FONCTION (`handleDelete`) :
   * Supprimer une catégorie personnalisée après confirmation utilisateur (modale Web ou `Alert.alert` mobile).
   * Appelle `actions.deleteCustomCategory(id)` qui vérifie dans SQLite que la catégorie n'est liée à aucun achat/dépense.
   */
  const handleDelete = (id: string) => {
    const cat = db.categories.find((c) => c.id === id);
    const catName = cat?.name ?? '';

    const doDelete = () => {
      const res = actions.deleteCustomCategory(id);
      if (!res.ok) {
        setDeleteError(res.error ?? t('supprimer_categorie_impossible_utilisee'));
      } else {
        setSelected((prev) => prev.filter((x) => x !== id));
      }
    };

    // Sur navigateur web, `Alert.alert` n'affiche pas de dialogue : on utilise `window.confirm`
    if (Platform.OS === 'web') {
      const confirmed = typeof window !== 'undefined'
        ? window.confirm(`Voulez-vous vraiment supprimer la catégorie "${catName}" ?`)
        : true;
      if (confirmed) {
        doDelete();
      }
      return;
    }

    // Sur iOS et Android, affiche la boîte de dialogue native avec bouton destructif rouge
    Alert.alert(
      t('confirmer'),
      `Voulez-vous vraiment supprimer la catégorie "${catName}" ?`,
      [
        { text: t('annuler'), style: 'cancel' },
        {
          text: t('supprimer'),
          style: 'destructive',
          onPress: doDelete,
        },
      ]
    );
  };

  /**
   * MISSION DE LA FONCTION (`handleSave`) :
   * Persister les catégories sélectionnées dans SQLite via `actions.setUserCategories(selected)`,
   * puis rediriger vers le tableau de bord `/(tabs)` avec bannière de succès et défilement automatique.
   */
  const handleSave = () => {
    actions.setUserCategories(selected);
    const msg = isRTL ? 'تم حفظ الفئات بنجاح!' : 'Catégories enregistrées avec succès !';

    // Redirection immédiate vers la partie des catégories sur la page d'accueil avec message de succès
    router.replace({
      pathname: '/(tabs)',
      params: {
        categorySuccessMsg: msg,
        scrollToCategories: 'true',
        t: Date.now().toString(),
      },
    } as never);
  };

  return (
    // Screen : conteneur assurant les marges physiques et le défilement fluide
    <Screen title={t('gerer_categories')} back>
      {/* Surtitre explicatif en lettres capitales */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('choisissez_ce_que_vous_suivez')}
      </Eyebrow>

      {/* Titre de la section avec bouton d'ajout de catégorie */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('vos_categories')}
      </SectionTitle>

      {/* Explication rassurante */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('categories_separation_explication')}
      </Body>

      {/* Message de succès après ajout d'une catégorie */}
      {successMsg ? (
        <AlertBanner
          tone="success"
          title={isRTL ? 'نجاح' : 'Succès'}
          detail={successMsg}
        />
      ) : null}

      {/* Alerte si tentative de suppression d'une catégorie utilisée */}
      {deleteError ? (
        <AlertBanner
          tone="danger"
          title={t('erreur')}
          detail={deleteError}
        />
      ) : null}

      {/* Composant de sélection : affiche la grille des rayons Produits et Dépenses */}
      <CategoryPicker
        categories={db.categories}
        selected={selected}
        onToggle={toggle}
        onDeleteCategory={handleDelete}
      />

      {/* Bannière d'avertissement jaune si aucune catégorie n'est cochée */}
      {selected.length === 0 ? (
        <AlertBanner
          tone="warning"
          title={t('selectionner_au_moins_une_categorie')}
        />
      ) : null}

      {/* Bouton vert forêt : enregistre la sélection */}
      <Button
        label={`${t('enregistrer_nb_categories')} (${selected.length})`}
        disabled={selected.length === 0}
        onPress={handleSave}
      />

      {/* Bouton secondaire clair pour annuler et revenir sans enregistrer */}
      <Button
        label={t('annuler')}
        variant="secondary"
        onPress={() => router.back()}
      />
    </Screen>
  );
}

// Feuilles de styles StyleSheet de la gestion des catégories
const styles = StyleSheet.create({
  // Ligne d'en-tête alignant titre et action éventuelle
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  // Bouton pilule vert forêt pour ajouter une catégorie
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forest,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  // Texte blanc gras à l'intérieur du bouton pilule
  addBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
});
