/**
 * FICHIER : src/components/PhotoSourceModal.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-COMP-PHOTO-MODAL
 * COMPOSANT : PhotoSourceModal (Feuille Modale de Sélection de Source Photo : Caméra vs Galerie)
 *
 * MISSION DU FICHIER / MISSION DU COMPOSANT :
 * Permettre à l'utilisateur de choisir entre :
 * 1. Prendre une photo en direct avec l'appareil photo du smartphone (caméra).
 * 2. Choisir une image existante depuis la galerie / médiathèque.
 * 3. Supprimer la photo actuelle si une photo est déjà associée au produit.
 * 4. Annuler et fermer la feuille modale.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Sert d'interface de choix de source d'image lors de l'ajout ou de la modification d'un produit
 * (et des fiches nécessitant une photo), en proposant un menu homogène, bilingue/trilingue et compatible RTL.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / EFFET VISUEL SUR L'INTERFACE :
 * Feuille modale coulissante par le bas (bottom sheet) par-dessus un voile vert-noir translucide,
 * stylée avec les couleurs Masrouf (fond chaud #FBFAF6, vert forêt #112B28, vert menthe #D9EEDD, rouge corail #DC7770),
 * affichant une petite poignée supérieure, un titre, un sous-titre, 2 ou 3 cartes d'action blanches
 * avec pastilles d'icônes circulaires + chevrons, et un bouton secondaire « Annuler » en bas.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`React`) : rendu JSX du composant modal.
 * - `react-native` (`Modal`, `Pressable`, `StyleSheet`, `Text`, `View`) : fenêtre modale glissante, zones tactiles, styles et mise en page.
 * - `@expo/vector-icons` (`Ionicons`) : icônes caméra, galerie, corbeille et chevrons directionnels.
 * - `@/constants/theme` (`colors`, `radius`, `space`) : palette chromatique Masrouf et rayons d'arrondi.
 * - `@/utils/i18n` (`useTranslation`) : traduction des intitulés et inversion visuelle droite-à-gauche (`isRTL`).
 * - `./ui` (`Button`) : bouton secondaire « Annuler » en pied de feuille modale.
 */

// Import de React nécessaire au rendu JSX de la feuille modale
import React from 'react';
// Primitifs d'interface React Native :
import {
  // Fenêtre modale superposée à l'écran avec animation coulissante depuis le bas (`animationType="slide"`)
  Modal,
  // Zone tactile utilisée pour fermer la modale au clic sur le voile et pour rendre chaque option cliquable avec retour visuel
  Pressable,
  // Compilateur de styles définissant le voile sombre, la feuille crème arrondie, les cartes blanches et leurs ombres
  StyleSheet,
  // Affiche le titre, le sous-titre explicatif ainsi que le libellé et la description de chaque action
  Text,
  // Conteneur structurant la feuille, la poignée décorative, les pastilles circulaires d'icônes et les colonnes de texte
  View,
} from 'react-native';
// Icônes vectorielles Ionicons : affiche à l'écran `camera` (appareil photo), `images` (galerie), `trash-outline` (poubelle rouge) et `chevron-forward`/`chevron-back`
import { Ionicons } from '@expo/vector-icons';
// Jetons de design Masrouf :
// - `colors` : teintes affichées (`warm` fond crème, `forest` textes/icônes, `mint` pastilles vertes, `coral`/`coralSoft` suppression rouge, `muted` sous-titres, `white` cartes, `border` bordures)
// - `radius` : fournit `radius.card` pour les coins arrondis des cartes d'options
// - `space` : jeton d'espacement importé de la charte (conservé tel quel dans les imports du module)
import { colors, radius, space } from '@/constants/theme';
// Hook d'internationalisation : fournit `t` (textes FR/AR/EN du menu photo) et `isRTL` (inversion des lignes, alignements de texte et sens des chevrons)
import { useTranslation } from '@/utils/i18n';
// Bouton standard Masrouf utilisé en variante `'secondary'` pour afficher le bouton « Annuler » en bas de la feuille
import { Button } from './ui';

export interface PhotoSourceModalProps {
  /** Contrôle la visibilité de la feuille modale */
  visible: boolean;
  /** Callback déclenché à la fermeture (appui sur le fond ou Annuler) */
  onClose: () => void;
  /** Callback déclenché lors du choix de l'appareil photo (caméra) */
  onSelectCamera: () => void;
  /** Callback déclenché lors du choix de la galerie d'images */
  onSelectGallery: () => void;
  /** Callback optionnel pour supprimer la photo actuelle */
  onRemovePhoto?: () => void;
  /** Indique si le produit possède déjà une photo (affiche l'option Supprimer) */
  hasPhoto?: boolean;
}

/**
 * MISSION DE LA FONCTION : PhotoSourceModal
 *   Affiche une feuille modale coulissante permettant de prendre une photo, d'en choisir une
 *   dans la galerie ou de supprimer la photo existante d'un produit.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Un fond assombri, une feuille crème à bords arrondis en bas avec une poignée grise,
 *   un titre + sous-titre, 2 cartes d'options vert menthe (Caméra / Galerie), une 3e carte rouge
 *   corail (Supprimer) uniquement si `hasPhoto` est vrai, et un bouton « Annuler ».
 */
export function PhotoSourceModal({
  visible,
  onClose,
  onSelectCamera,
  onSelectGallery,
  onRemovePhoto,
  hasPhoto = false,
}: PhotoSourceModalProps) {
  // Récupération de la fonction de traduction `t` et du sens d'écriture `isRTL` (arabe vs FR/EN)
  const { t, isRTL } = useTranslation();

  return (
    // Fenêtre modale transparente apparaissant par glissement depuis le bas ; le bouton retour Android appelle `onClose`
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, direction: 'ltr' }}>
      {/* Arrière-plan assombri vert foncé semi-transparent : un appui à l'extérieur ferme la modale */}
      <Pressable style={styles.backdrop} onPress={onClose} />

      {/* Conteneur de la feuille modale crème arrondie en haut */}
      <View style={styles.sheet}>
        {/* Petite barre/poignée centrée en haut symbolisant une feuille coulissante */}
        <View style={styles.handleContainer}>
          <View style={styles.handle} />
        </View>

        {/* En-tête : titre en gras vert forêt et sous-titre gris alignés à droite en RTL ou à gauche en LTR */}
        <View style={[styles.header, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
          {/* Titre principal traduit (ex: « Choisir une photo ») */}
          <Text
            style={[
              styles.title,
              { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {t('source_photo_titre')}
          </Text>
          {/* Sous-titre explicatif sous le titre */}
          <Text
            style={[
              styles.subtitle,
              { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {t('source_photo_sous_titre')}
          </Text>
        </View>

        {/* Liste verticale des cartes d'actions disponibles */}
        <View style={styles.optionsList}>
          {/* Option 1 : Prendre une photo en direct avec la caméra (icône appareil photo sur pastille vert menthe) */}
          <Pressable
            onPress={onSelectCamera}
            style={({ pressed }) => [
              styles.optionItem,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
              pressed && styles.optionPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('prendre_photo_camera')}
          >
            {/* Pastille circulaire vert menthe contenant l'icône caméra vert forêt */}
            <View style={[styles.iconCircle, { backgroundColor: colors.mint }]}>
              <Ionicons name="camera" size={24} color={colors.forest} />
            </View>
            {/* Colonne texte : titre de l'action et courte description */}
            <View style={[styles.optionTexts, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text
                style={[
                  styles.optionLabel,
                  { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
                ]}
              >
                {t('prendre_photo_camera')}
              </Text>
              <Text
                style={[
                  styles.optionDesc,
                  { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
                ]}
              >
                {t('prendre_photo_camera_desc')}
              </Text>
            </View>
            {/* Chevron directionnel indiquant l'action (orienté vers la gauche en RTL) */}
            <Ionicons
              name={isRTL ? 'chevron-back' : 'chevron-forward'}
              size={20}
              color={colors.muted}
            />
          </Pressable>

          {/* Option 2 : Importer une image depuis la galerie (icône images sur pastille vert menthe) */}
          <Pressable
            onPress={onSelectGallery}
            style={({ pressed }) => [
              styles.optionItem,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
              pressed && styles.optionPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('choisir_photo_galerie')}
          >
            {/* Pastille circulaire vert menthe contenant l'icône galerie vert forêt */}
            <View style={[styles.iconCircle, { backgroundColor: colors.mint }]}>
              <Ionicons name="images" size={24} color={colors.forest} />
            </View>
            {/* Colonne texte : titre et description de l'import depuis la galerie */}
            <View style={[styles.optionTexts, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text
                style={[
                  styles.optionLabel,
                  { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
                ]}
              >
                {t('choisir_photo_galerie')}
              </Text>
              <Text
                style={[
                  styles.optionDesc,
                  { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
                ]}
              >
                {t('choisir_photo_galerie_desc')}
              </Text>
            </View>
            {/* Chevron directionnel indiquant l'ouverture */}
            <Ionicons
              name={isRTL ? 'chevron-back' : 'chevron-forward'}
              size={20}
              color={colors.muted}
            />
          </Pressable>

          {/* Option 3 (conditionnelle) : Supprimer la photo actuelle — affichée uniquement si `hasPhoto` est vrai et `onRemovePhoto` fourni */}
          {hasPhoto && onRemovePhoto && (
            <Pressable
              onPress={onRemovePhoto}
              style={({ pressed }) => [
                styles.optionItem,
                styles.deleteOption,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                pressed && styles.optionPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t('supprimer_photo')}
            >
              {/* Pastille circulaire corail doux contenant l'icône corbeille rouge corail */}
              <View style={[styles.iconCircle, { backgroundColor: colors.coralSoft }]}>
                <Ionicons name="trash-outline" size={22} color={colors.coral} />
              </View>
              {/* Colonne texte : libellé d'alerte en rouge corail et sous-titre descriptif */}
              <View style={[styles.optionTexts, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <Text
                  style={[
                    styles.optionLabel,
                    {
                      color: colors.coral,
                      textAlign: isRTL ? 'right' : 'left',
                      writingDirection: isRTL ? 'rtl' : 'ltr',
                    },
                  ]}
                >
                  {t('supprimer_photo')}
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
                  ]}
                >
                  {t('supprimer_photo_desc')}
                </Text>
              </View>
              {/* Chevron rouge corail assorti à l'action destructive */}
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={20}
                color={colors.coral}
              />
            </Pressable>
          )}
        </View>

        {/* Pied de feuille : bouton secondaire « Annuler » refermant la modale sans changement */}
        <View style={styles.cancelContainer}>
          <Button
            label={t('annuler')}
            variant="secondary"
            onPress={onClose}
          />
        </View>
      </View>
      </View>
    </Modal>
  );
}

// Feuille de styles visuelle de la modale de sélection photo
const styles = StyleSheet.create({
  // Voile assombri occupant l'écran derrière la feuille modale
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 43, 39, 0.45)', // Teinte assombrie vert forêt
  },
  // Feuille coulissante inférieure sur fond crème chaleureux avec ombre vers le haut
  sheet: {
    backgroundColor: colors.warm,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 20,
  },
  // Zone centrant la petite barre de glissement supérieure
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  // Petite barre grise horizontale indiquant l'aspect feuille modale
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.muted,
    opacity: 0.35,
  },
  // Bloc d'en-tête regroupant le titre et le sous-titre
  header: {
    marginTop: 8,
    marginBottom: 20,
  },
  // Titre principal en vert forêt gras (20px)
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.forest,
  },
  // Sous-titre explicatif gris discret (13px)
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
  },
  // Pile verticale espacée contenant les cartes d'options
  optionsList: {
    gap: 10,
    marginBottom: 18,
  },
  // Carte blanche individuelle d'une option avec bordure fine et coins arrondis
  optionItem: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
  },
  // Bordure rosée discrète distinguant l'option destructive de suppression
  deleteOption: {
    borderColor: '#F8D7D5',
  },
  // Effet visuel au toucher : léger assombrissement beige et micro-réduction d'échelle
  optionPressed: {
    backgroundColor: '#F0ECE1',
    transform: [{ scale: 0.99 }],
  },
  // Cercle coloré de 48x48px accueillant l'icône de chaque option
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Colonne flexible contenant le libellé principal et sa description
  optionTexts: {
    flex: 1,
  },
  // Libellé principal d'une option (16px semi-gras vert forêt)
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.forest,
  },
  // Texte secondaire explicatif sous le libellé d'option (12px gris)
  optionDesc: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  // Marge supérieure séparant le bouton « Annuler » de la liste d'options
  cancelContainer: {
    marginTop: 6,
  },
});
