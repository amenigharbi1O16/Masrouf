/**
 * FICHIER : src/components/KeyboardModalContainer.tsx
 * COMPOSANT : KeyboardModalContainer
 *
 * MISSION DU FICHIER :
 * Fournir un conteneur clavier fiable et uniforme à l'intérieur des `<Modal>` sur Android, iOS et Web :
 * - Sur iOS : utilise `KeyboardAvoidingView` (`behavior="padding"`) car chaque `<Modal>` crée une fenêtre UIWindow séparée.
 * - Sur Android : détecte dynamiquement la hauteur réelle du clavier (`Keyboard.addListener`) et vérifie si le
 *   dialogue Android a déjà redimensionné la fenêtre (`onLayout`) afin d'appliquer exactement le complément de marge
 *   basse nécessaire, sans jamais double-compenser ni laisser un champ ou bouton caché sous le clavier.
 * - Sur Web : laisse le navigateur gérer le viewport tout en conservant les mêmes alignements de voile/feuille.
 * - Force également `direction: 'ltr'` sur le conteneur racine de la modale pour éviter toute double inversion native
 *   par Yoga lorsque la langue du téléphone ou un ancien état `I18nManager` est en RTL.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

interface KeyboardModalContainerProps {
  /** Visibilité courante de la modale (permet de réinitialiser l'état clavier à la fermeture) */
  visible: boolean;
  /** Mode de positionnement du contenu : `'bottom'` (feuille glissante en bas) ou `'center'` (carte centrée) */
  placement?: 'bottom' | 'center';
  /** Styles additionnels optionnels appliqués au voile de fond */
  backdropStyle?: StyleProp<ViewStyle>;
  /** Contenu de la feuille ou de la boîte modale */
  children: React.ReactNode;
}

export function KeyboardModalContainer({
  visible,
  placement = 'bottom',
  backdropStyle,
  children,
}: KeyboardModalContainerProps) {
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const baseHeightRef = useRef(0);

  // Réinitialisation immédiate dès la fermeture de la modale pour ne jamais garder un décalage résiduel
  useEffect(() => {
    if (!visible) {
      setAndroidKeyboardHeight(0);
    }
  }, [visible]);

  // Suivi clavier natif sur Android à l'intérieur de la fenêtre Modal (Dialog)
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const nextHeight = event?.endCoordinates?.height ?? 0;
      if (nextHeight > 0) {
        setAndroidKeyboardHeight(nextHeight);
      }
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    if (height <= 0) return;
    setContainerHeight(height);
    if (androidKeyboardHeight === 0 || height > baseHeightRef.current) {
      baseHeightRef.current = height;
    }
  };

  // Calcul précis du complément de hauteur sur Android selon que le Dialog natif a déjà rétréci ou non
  const alreadyShrunk =
    Platform.OS === 'android' &&
    androidKeyboardHeight > 0 &&
    baseHeightRef.current > 0 &&
    containerHeight > 0
      ? Math.max(0, baseHeightRef.current - containerHeight)
      : 0;

  const androidBottomPadding =
    Platform.OS === 'android' && androidKeyboardHeight > 0
      ? Math.max(0, androidKeyboardHeight - alreadyShrunk)
      : 0;

  const placementStyle =
    placement === 'center' ? styles.backdropCenter : styles.backdropBottom;

  return (
    <View style={styles.root} onLayout={handleLayout}>
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView
          style={styles.root}
          behavior="padding"
          keyboardVerticalOffset={0}
        >
          <View style={[styles.backdropBase, placementStyle, backdropStyle]}>
            {children}
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View
          style={[
            styles.backdropBase,
            placementStyle,
            backdropStyle,
            androidBottomPadding > 0 ? { paddingBottom: androidBottomPadding } : null,
          ]}
        >
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    direction: 'ltr',
  },
  backdropBase: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdropBottom: {
    justifyContent: 'flex-end',
  },
  backdropCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
});
