/**
 * FICHIER : src/components/Screen.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-051
 * COMPOSANT : Screen (Conteneur d'Écran Standard et Gabarit de Page)
 *
 * MISSION DU FICHIER / RÔLE DU COMPOSANT :
 * Gabarit de page unifié pour 100 % des écrans de l'application Masrouf :
 * 1. `SafeAreaView` : gère les bordures et encoches d'écran en haut et en bas avec la couleur de fond crème `colors.warm` (`#FBFAF6`).
 * 2. `KeyboardAvoidingView` : prévient le masquage des champs de formulaire par le clavier virtuel sur mobile.
 * 3. `AppHeader` : en-tête réutilisable avec gestion du titre traduit, flèche retour ou bouton burger ouvrant le tiroir.
 * 4. `ScrollView` : défilement vertical fluide avec espacement adaptatif selon la largeur d'écran (14px < 360px, 18px standard, 24px > 480px).
 * 5. Bouton d'action flottant FAB optionnel (`fab`) positionné en bas avec ombre portée et support RTL.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Évite de réimplémenter la gestion des encoches, du clavier iOS, du centrage tablette (max 600px),
 * de l'en-tête commun et du bouton flottant sur chaque route Expo Router de l'application.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / EFFET VISUEL SUR L'INTERFACE :
 * Une page sur fond crème chaleureux (`#FBFAF6`) comportant en haut la barre `AppHeader`,
 * au centre une colonne défilable (bornée à 600px sur tablette) contenant `children`,
 * et éventuellement en bas à droite (ou à gauche en arabe RTL) une pilule verte flottante `fab`.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`React`) : rendu JSX et typage `React.ReactNode` des enfants.
 * - `react-native` (`KeyboardAvoidingView`, `Platform`, `Pressable`, `ScrollView`, `StyleSheet`, `Text`, `useWindowDimensions`, `View`) : évitement clavier, défilement, centrage adaptatif et bouton flottant FAB.
 * - `react-native-safe-area-context` (`SafeAreaView`) : marges automatiques autour des encoches et barres système haut/bas.
 * - `@/constants/theme` (`colors`) : couleurs `warm` (fond), `green` (FAB), `forest` (ombre) et `white` (texte FAB).
 * - `@/utils/i18n` (`useTranslation`) : drapeau `isRTL` plaçant le FAB à gauche en arabe et à droite sinon.
 * - `./AppHeader` (`AppHeader`) : barre d'en-tête unifiée affichée tout en haut de l'écran.
 */

// Import de React : rendu JSX et hooks d'état/référence pour le suivi du clavier Android
import React, { useEffect, useRef, useState } from 'react';
// Primitifs React Native :
import {
  // Écoute les événements natifs clavier sur Android pour éviter que des champs ou boutons soient masqués
  Keyboard,
  // Mesure la hauteur utile réelle afin d'éviter toute double marge quand Android redimensionne déjà la fenêtre
  LayoutChangeEvent,
  // Déplace la vue vers le haut sur iOS quand le clavier s'ouvre pour garder les champs saisis visibles
  KeyboardAvoidingView,
  // Détecte le système d'exploitation (`Platform.OS === 'ios'`) pour appliquer le mode 'padding' au clavier
  Platform,
  // Bouton d'action flottant (FAB) cliquable en bas d'écran avec retour d'opacité au toucher
  Pressable,
  // Zone de contenu vertical défilable permettant aussi les clics sur boutons même clavier ouvert
  ScrollView,
  // Compilateur des styles du fond crème, de la colonne centrée (max 600px) et du FAB ombré
  StyleSheet,
  // Affiche le libellé blanc à l'intérieur du bouton d'action flottant FAB
  Text,
  // Mesure la largeur physique `width` de l'écran pour ajuster les marges (`pad`) et la largeur max du FAB
  useWindowDimensions,
  // Conteneurs structurels (`centerWrapper` centré sur tablette et enveloppe de padding autour de `AppHeader`)
  View,
} from 'react-native';
// Zone sécurisée évitant le chevauchement avec l'encoche supérieure et la barre gestuelle inférieure
import { SafeAreaView } from 'react-native-safe-area-context';
// Constantes de thème officielles : `warm` (fond page #FBFAF6), `green` (fond FAB), `forest` (ombre iOS FAB), `white` (texte FAB)
import { colors } from '@/constants/theme';
// Système d'internationalisation : fournit `isRTL` pour placer le bouton flottant à gauche en arabe et à droite en FR/EN
import { useTranslation } from '@/utils/i18n';
// Barre d'en-tête standard Masrouf affichant le titre traduit, la flèche retour ou le bouton menu tiroir
import { AppHeader } from './AppHeader';

/**
 * Propriétés du composant Screen.
 */
interface Props {
  /** Titre textuel de l'écran transmis à la barre d'en-tête AppHeader */
  title: string;
  /** Composants enfants et contenu principal à afficher dans la zone de défilement */
  children: React.ReactNode;
  /** Affiche une flèche retour plutôt qu'un bouton burger de menu */
  back?: boolean;
  /** Callback personnalisé pour l'action de retour arrière */
  onBack?: () => void;
  /** Mode épuré sans navigation ni bouton de profil (écrans d'onboarding/login) */
  plain?: boolean;
  /** Bouton d'action flottant optionnel (ex: "＋ Ajouter un achat") */
  fab?: { label: string; onPress: () => void };
  /** Référence optionnelle vers le ScrollView pour contrôle impératif du défilement */
  scrollRef?: any;
}

/**
 * Conteneur d'écran standard de l'application.
 */
export function Screen({
  title,
  children,
  back,
  onBack,
  plain,
  fab,
  scrollRef,
}: Props) {
  // Largeur physique de l'écran pour le calcul réactif des marges et du positionnement FAB
  const { width } = useWindowDimensions();
  // Détection de la direction droite-à-gauche pour aligner le FAB et les paddings
  const { isRTL } = useTranslation();

  // État d'ouverture clavier : masque le FAB pendant la frappe et compense sur Android si le mode edge-to-edge ne redimensionne pas la vue
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [rootHeight, setRootHeight] = useState(0);
  const baseHeightRef = useRef(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvt, (e) => {
      const h = e?.endCoordinates?.height ?? 0;
      setKeyboardHeight(h > 0 ? h : 1);
    });
    const hideSub = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleRootLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h <= 0) return;
    setRootHeight(h);
    if (keyboardHeight === 0 || h > baseHeightRef.current) {
      baseHeightRef.current = h;
    }
  };

  const androidAlreadyShrunk =
    Platform.OS === 'android' &&
    keyboardHeight > 0 &&
    baseHeightRef.current > 0 &&
    rootHeight > 0
      ? Math.max(0, baseHeightRef.current - rootHeight)
      : 0;

  const androidExtraBottom =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Math.max(0, keyboardHeight - androidAlreadyShrunk)
      : 0;

  // Padding horizontal adaptatif : 14px sur petits appareils (<360px), 18px sur téléphones standards (360-480px), 24px sur grands écrans/tablettes (>480px)
  const pad = width < 360 ? 14 : width > 480 ? 24 : 18;

  return (
    // Enveloppe sécurisée plein écran sur fond crème évitant encoche haute et barre de navigation basse (`direction: 'ltr'` contre double inversion Yoga)
    <SafeAreaView style={styles.root} edges={['top', 'bottom']} onLayout={handleRootLayout}>
      {/* Gestionnaire d'évitement du clavier virtuel (padding natif sur iOS, complément mesuré sur Android si besoin) */}
      <KeyboardAvoidingView
        style={[
          styles.keyboardContainer,
          androidExtraBottom > 0 ? { paddingBottom: androidExtraBottom } : null,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Colonne centrée limitée à 600px de largeur pour rester lisible sur tablette */}
        <View style={styles.centerWrapper}>
          {/* En-tête de page unifié aligné sur le même padding latéral `pad` que le contenu */}
          <View style={{ paddingHorizontal: pad, paddingTop: 4 }}>
            <AppHeader title={title} back={back} onBack={onBack} plain={plain} />
          </View>

          {/* Zone de contenu principale défilable (marge basse augmentée à 120px si un FAB est affiché pour ne rien masquer) */}
          <ScrollView
            ref={scrollRef as any}
            contentContainerStyle={{
              paddingHorizontal: pad,
              paddingTop: 14,
              paddingBottom: fab && keyboardHeight === 0 ? 120 : 40,
              gap: 14,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {/* Bouton d'action flottant FAB vert optionnel (masqué temporairement quand le clavier est ouvert pour ne couvrir aucun champ/bouton) */}
          {fab && keyboardHeight === 0 ? (
            <Pressable
              onPress={fab.onPress}
              style={({ pressed }) => [
                styles.fab,
                {
                  [isRTL ? 'left' : 'right']: pad,
                  maxWidth: width < 360 ? width - pad * 2 : 280,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={fab.label}
            >
              {/* Libellé blanc centré sur une ligne s'ajustant automatiquement si étroit */}
              <Text style={styles.fabText} numberOfLines={1} adjustsFontSizeToFit>{fab.label}</Text>
            </Pressable>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Conteneur racine occupant tout l'espace écran avec fond écru et verrouillage directionnel LTR
  root: {
    flex: 1,
    direction: 'ltr',
    // Couleur de fond crème chaleureuse signature de Masrouf (`colors.warm` = #FBFAF6)
    backgroundColor: colors.warm,
  },
  // Gestionnaire d'évitement de clavier pour que les champs restent toujours visibles
  keyboardContainer: {
    flex: 1,
  },
  // Enveloppe centrale limitant la largeur à 600px pour un affichage centré sur tablette
  centerWrapper: {
    flex: 1,
    width: '100%',
    // Largeur maximale assurant une lisibilité optimale sur tablette et grand écran
    maxWidth: 600,
    // Centrage horizontal sur les dispositifs plus larges que 600px
    alignSelf: 'center',
  },
  // Style du bouton d'action flottant (Floating Action Button)
  fab: {
    // Positionnement absolu par-dessus la zone de défilement
    position: 'absolute',
    // Distance par rapport au bas de l'écran
    bottom: 16,
    // Hauteur standard du bouton flottant (54px)
    height: 54,
    // Largeur minimale pour garantir la lisibilité du libellé
    minWidth: 160,
    paddingHorizontal: 20,
    // Rayon de bordure semi-circulaire (moitié de la hauteur 54px)
    borderRadius: 27,
    // Teinte verte énergique attirant le regard sur l'action principale
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    // Ombre portée sous Android pour l'élévation matérielle
    elevation: 6,
    // Teinte de l'ombre portée sous iOS
    shadowColor: colors.forest,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 6 },
  },
  // Typographie du texte inscrit dans le bouton flottant
  fabText: {
    // Texte blanc contrasté sur fond vert
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});
