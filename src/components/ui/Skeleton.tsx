/**
 * FICHIER : src/components/ui/Skeleton.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-058
 * COMPOSANT : Skeleton & LoadingScreen (Indicateurs Squelettes de Chargement Animés)
 *
 * MISSION DU FICHIER :
 * Fournir des blocs squelettes animés (`Skeleton`) et un écran complet d'attente (`LoadingScreen`)
 * reproduisant la silhouette de l'interface pendant le chargement initial des données.
 *
 * RÔLE DU COMPOSANT :
 * Fournit des espaces réservés animés imitant la silhouette du contenu en cours de chargement :
 * - `Skeleton` : bloc rectangulaire aux coins arrondis animé par `Animated.loop` faisant pulser
 *   l'opacité entre 0.45 et 1.00 toutes les 700 millisecondes (utilisant le driver natif React Native).
 * - `LoadingScreen` : écran complet de chargement élégant affiché pendant le démarrage de la base SQLite locale.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Améliore la fluidité perçue au démarrage ou lors du chargement de listes en remplaçant
 * les écrans vides par une structure fantôme animée fidèle à l'écran d'accueil.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * Remplace les écrans blancs ou spinners génériques par des formes grises douces pulsantes
 * sur fond crème chaleureux `#FBFAF6`, procurant une impression de réactivité immédiate.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useEffect`, `useRef`) : conservation de la valeur animée `o` et gestion du cycle de vie de la boucle d'animation.
 * - `react-native` (`Animated`, `DimensionValue`, `Platform`, `StyleSheet`, `View`) : pulsation d'opacité sur `Animated.View`, typage des dimensions, détection Web vs natif, conteneur et styles de `LoadingScreen`.
 * - `@/constants/theme` (`colors`) : couleur grise des blocs (`colors.border`) et fond crème chaud (`colors.warm`).
 */

// Noyau React et hooks : useRef conserve l'instance Animated.Value sans la recréer ; useEffect démarre et nettoie la boucle de pulsation
import React, { useEffect, useRef } from 'react';
// Primitives React Native : Animated anime l'opacité des blocs squelettes, DimensionValue type width, Platform désactive le driver natif sur Web, View structure LoadingScreen, StyleSheet compile les styles
import { Animated, DimensionValue, Platform, StyleSheet, View } from 'react-native';
// Constantes de thème : fournit colors.border (gris doux des squelettes) et colors.warm (fond crème de LoadingScreen)
import { colors } from '@/constants/theme';

/**
 * Propriétés d'un bloc de squelette individuel.
 */
interface SkeletonProps {
  /** Hauteur du rectangle squelette en pixels (16 par défaut) */
  height?: number;
  /** Largeur du rectangle en pixels ou en pourcentage ('100%' par défaut) */
  width?: DimensionValue;
  /** Rayon d'arrondi des coins en pixels (12 par défaut) */
  radius?: number;
}

/**
 * MISSION DU COMPOSANT :
 * Afficher un rectangle de chargement pulsant en douceur entre 45% et 100% d'opacité.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Une forme grise arrondie (`colors.border`) qui pulse en boucle toutes les 700ms.
 */
export function Skeleton({
  height = 16,
  width = '100%',
  radius = 12,
}: SkeletonProps) {
  // Valeur d'animation d'opacité persistée entre les rendus, initialisée à 0.45
  const o = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    // Variable déterminant l'utilisation du pilote natif (désactivé sur Web pour éviter l'avertissement console)
    const useNativeDriver = Platform.OS !== 'web';
    // Boucle continue de pulsation douce (700ms aller vers 1, 700ms retour vers 0.45)
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, {
          toValue: 1,
          duration: 700,
          useNativeDriver,
        }),
        Animated.timing(o, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver,
        }),
      ])
    );
    loop.start();
    // Arrête l'animation au démontage du composant pour éviter toute fuite mémoire
    return () => loop.stop();
  }, [o]);

  return (
    // Vue animée native affichant le rectangle gris arrondi dont l'opacité varie continuellement
    <Animated.View
      style={{
        height,
        width,
        borderRadius: radius,
        backgroundColor: colors.border,
        opacity: o,
      }}
    />
  );
}

/**
 * MISSION DU COMPOSANT :
 * Afficher un écran plein de chargement silencieux lors du démarrage de l'application.
 *
 * RÔLE DANS L'APPLICATION :
 * Structure une disposition fantôme calquée sur l'écran d'accueil pour assurer une transition
 * fluide pendant l'initialisation de SQLite et du store.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Six blocs squelettes gris pulsants empilés sur fond crème `#FBFAF6` : salutation,
 * carte budgétaire principale, bannière d'alerte, titre de section et deux cartes de catégories.
 */
export function LoadingScreen() {
  return (
    // Conteneur plein écran sur fond chaud (`colors.warm` = #FBFAF6)
    <View style={styles.wrap}>
      {/* 1. Silhouette de l'en-tête de salutation (ex: "Bonjour, Ines") */}
      <Skeleton height={32} width={200} />
      {/* 2. Silhouette de la grande carte de synthèse budgétaire BudgetCard (218px) */}
      <Skeleton height={218} radius={16} />
      {/* 3. Silhouette de la bannière d'alerte ou de félicitations (76px) */}
      <Skeleton height={76} radius={16} />
      {/* 4. Silhouette du titre de section "Vos catégories" (26px) */}
      <Skeleton height={26} width={160} />
      {/* 5. Silhouette de la première carte d'enveloppe de catégorie (88px) */}
      <Skeleton height={88} radius={16} />
      {/* 6. Silhouette de la deuxième carte d'enveloppe de catégorie (88px) */}
      <Skeleton height={88} radius={16} />
    </View>
  );
}

/** Styles graphiques de l'écran de chargement */
const styles = StyleSheet.create({
  // Conteneur racine occupant tout l'espace d'affichage avec rembourrage supérieur de 80px
  wrap: {
    flex: 1,
    backgroundColor: colors.warm,
    padding: 24,
    paddingTop: 80,
    gap: 14,
  },
});
