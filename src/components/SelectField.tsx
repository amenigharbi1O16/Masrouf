/**
 * FICHIER : src/components/SelectField.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-050
 * COMPOSANT : SelectField (Champ de Sélection Déroulant Modal)
 *
 * MISSION DU FICHIER / RÔLE DU COMPOSANT :
 * Présente visuellement un champ similaire à `<Input />`, mais son toucher ouvre une feuille
 * modale coulissante par le bas (`Modal` + `FlatList`) permettant de choisir parmi une liste d'options.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Sert de sélecteur homogène sur iOS et Android pour choisir un produit, une unité de mesure,
 * une catégorie ou une autre option dans les formulaires Masrouf, avec support RTL complet et état d'erreur.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / EFFET VISUEL SUR L'INTERFACE :
 * Champ blanc à bordure fine (ou rouge corail en cas d'erreur) avec libellé en haut, valeur sélectionnée
 * ou placeholder grisé au milieu et chevron vers le bas sur le côté. Au toucher, un voile sombre
 * apparaît derrière une demi-feuille crème affichant le titre, la liste des options séparées par un trait fin
 * et une coche verte en face de l'option actuellement sélectionnée.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icône `chevron-down` dans le champ et coche `checkmark` verte dans la liste.
 * - `react` (`React`, `useState`) : rendu JSX et état booléen `open` ouvrant/fermant la feuille modale.
 * - `react-native` (`FlatList`, `Modal`, `Pressable`, `StyleSheet`, `Text`, `View`) : champ tactile, fenêtre modale glissante, liste optimisée des choix et mise en page.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs (blanc, crème, vert forêt, vert action, corail erreur, gris muet) et arrondis.
 * - `@/utils/i18n` (`useTranslation`) : libellés traduits par défaut (« Sélectionner », « Aucune option disponible ») et adaptation RTL.
 */

// ============================================================================
// IMPORTS ET DÉPENDANCES TECHNIQUES
// ============================================================================

// Icônes vectorielles Ionicons : affiche `chevron-down` sur le champ déclencheur et `checkmark` vert face à l'option active
import { Ionicons } from '@expo/vector-icons';
// React core et hook d'état local `useState` contrôlant l'ouverture (`open`) de la feuille modale
import React, { useState } from 'react';
// Primitifs d'interface React Native :
import {
  // Liste défilante optimisée affichant les options (ou le message `ListEmptyComponent` si `options` est vide)
  FlatList,
  // Fenêtre modale transparente faisant glisser la demi-feuille de sélection par-dessus l'écran actif
  Modal,
  // Zones cliquables : boîte du champ principal, voile sombre d'arrière-plan et chaque ligne d'option
  Pressable,
  // Compilateur des styles du champ blanc, de la feuille crème, du voile et des lignes d'options
  StyleSheet,
  // Affiche le libellé du champ, la valeur choisie (ou placeholder), le message d'erreur, le titre de feuille et chaque option
  Text,
  // Conteneurs structurels du champ et de la demi-feuille modale
  View,
} from 'react-native';
// Constantes de thème Masrouf :
// - `colors` : `white` (fond champ), `border` (bordure/séparateur), `forest` (valeurs), `muted` (label/icône), `coral` (erreur), `green` (option active), `warm` (fond feuille)
// - `radius` : `radius.control` arrondissant le cadre du champ
import { colors, radius } from '@/constants/theme';
// Système d'internationalisation (FR, EN, AR) : `t` (textes de repli `'selectionner'` et `'aucune_option_disponible'`) et `isRTL` (inversion droite/gauche)
import { useTranslation } from '@/utils/i18n';

// ============================================================================
// INTERFACES ET TYPES DU COMPOSANT
// ============================================================================

/**
 * Interface représentant une option sélectionnable dans la liste déroulante.
 */
export interface Option {
  // Valeur technique brute stockée en base de données ou état (ex: "kg", "alimentaire", "1")
  value: string;
  // Libellé textuel lisible affiché à l'utilisateur (ex: "Kilogramme (kg)", "Alimentation")
  label: string;
}

/**
 * Propriétés attendues par le composant SelectField.
 */
interface Props {
  // Libellé descriptif du champ affiché au-dessus de la valeur (ex: "Catégorie", "Unité de mesure")
  label: string;
  // Valeur actuellement sélectionnée correspondant à une clé d'option
  value: string;
  // Liste ordonnée de toutes les options disponibles pour le choix
  options: Option[];
  // Callback déclenché lors de la sélection d'une option pour notifier le parent
  onChange: (v: string) => void;
  // Texte d'invite optionnel affiché si aucune valeur n'est encore choisie
  placeholder?: string;
  // Message d'erreur de validation éventuel affiché sous le champ en rouge corail
  error?: string;
}

/**
 * Sélecteur déroulant modal personnalisé.
 */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
}: Props) {
  // Hook de traduction multilingue et indicateur d'écriture droite-à-gauche
  const { t, isRTL } = useTranslation();
  // État local booléen contrôlant l'ouverture et la fermeture de la feuille modale
  const [open, setOpen] = useState(false);

  // Recherche de l'option actuellement sélectionnée
  // Recherche de l'objet option correspondant à la valeur actuelle sélectionnée
  const current = options.find((o) => o.value === value);
  // Libellé de substitution affiché si aucune option n'est encore sélectionnée
  const defaultPlaceholder = placeholder ?? t('selectionner');

  return (
    <View>
      {/* Zone cliquable principale du champ (bordure passe au rouge corail si `error` est renseigné) */}
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          styles.box,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
          !!error && { borderColor: colors.coral },
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {/* Colonne textuelle interne contenant le petit libellé en haut et la valeur sélectionnée (ou placeholder grisé) en dessous */}
        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          {/* Libellé descriptif du champ (11px gris) aligné à droite en RTL arabe */}
          <Text
            style={[
              styles.label,
              { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {label}
          </Text>
          {/* Valeur sélectionnée en vert forêt, ou placeholder grisé `#9AA9A3` si rien n'est encore choisi (tronqué sur 1 ligne) */}
          <Text
            style={[
              styles.value,
              { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
              !current && { color: '#9AA9A3' },
            ]}
            numberOfLines={1}
          >
            {current?.label ?? defaultPlaceholder}
          </Text>
        </View>
        {/* Indicateur visuel de déroulement (chevron gris pointant vers le bas) */}
        <Ionicons name="chevron-down" size={20} color={colors.muted} />
      </Pressable>

      {/* Message d'erreur de validation affiché en rouge corail sous le cadre lorsqu'il est présent */}
      {error ? (
        <Text
          style={[
            styles.error,
            { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
          ]}
        >
          {error}
        </Text>
      ) : null}

      {/* Feuille modale coulissante contenant la liste des options (se ferme sur appui du bouton retour Android ou du voile) */}
      <Modal
        transparent
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View style={{ flex: 1, direction: 'ltr' }}>
          {/* Fond semi-transparent vert foncé assombrissant l'arrière-plan : ferme la modale au toucher */}
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />

          {/* Conteneur de la demi-feuille crème occupant au maximum 60% de la hauteur d'écran */}
          <View style={styles.sheet}>
            {/* Titre de la feuille modale rappelant le libellé du champ */}
            <Text
              style={[
                styles.sheetTitle,
                { textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
              ]}
            >
              {label}
            </Text>

            {/* Liste déroulante optimisée des options disponibles */}
            <FlatList
              data={options}
              keyboardShouldPersistTaps="handled"
              keyExtractor={(o) => o.value}
              ListEmptyComponent={
                // Message discret affiché si le tableau `options` est vide
                <Text
                  style={[
                    styles.empty,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('aucune_option_disponible')}
                </Text>
              }
              renderItem={({ item }) => (
                // Ligne cliquable pour une option : transmet sa valeur au parent et referme la modale
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  style={[
                    styles.opt,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {/* Libellé de l'option, mis en gras et vert vif s'il s'agit de la sélection courante */}
                  <Text
                    style={[
                      styles.optText,
                      item.value === value && {
                        fontWeight: '700',
                        color: colors.green,
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {/* Coche verte affichée uniquement en face de l'option actuellement sélectionnée */}
                  {item.value === value ? (
                    <Ionicons name="checkmark" size={20} color={colors.green} />
                  ) : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // Cadre principal du champ : fond blanc, bordure fine, arrondi et hauteur minimale de 80px
  box: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    minHeight: 80,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  // Libellé supérieur discret : petit texte gris ardoise au-dessus de la valeur
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.muted,
  },
  // Valeur textuelle active : typographie vert forêt soutenue bien lisible
  value: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '500',
    color: colors.forest,
    marginTop: 6,
  },
  // Message d'erreur sous le champ : texte corail d'alerte avec marge
  error: {
    fontSize: 12,
    color: colors.coral,
    marginTop: 4,
    marginHorizontal: 4,
  },
  // Voile sombre semi-transparent (35% d'opacité) couvrant l'arrière-plan de l'écran
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,43,39,0.35)',
  },
  // Conteneur de la demi-feuille modale coulissant depuis le bas avec coins supérieurs arrondis
  sheet: {
    backgroundColor: colors.warm,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '60%',
  },
  // Titre principal de la feuille modale rappelant le libellé du champ
  sheetTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.forest,
    marginBottom: 8,
  },
  // Ligne cliquable d'une option : espacement vertical et trait fin séparateur
  opt: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  // Libellé de l'option textuelle : vert forêt standard ou bold si actif
  optText: {
    fontSize: 16,
    color: colors.forest,
  },
  // Message informatif affiché si la liste d'options est vide
  empty: {
    color: colors.muted,
    paddingVertical: 16,
  },
});
