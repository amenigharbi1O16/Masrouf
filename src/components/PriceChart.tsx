/**
 * FICHIER : src/components/PriceChart.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-048
 * COMPOSANT : PriceChart (Graphique Linéaire React Native d'Évolution des Prix)
 *
 * MISSION DU FICHIER / RÔLE DU COMPOSANT :
 * Trace une courbe de tendance représentant l'historique chronologique des prix unitaires d'un produit.
 * Implémenté uniquement avec des vues React Native (`View`, `Text`) positionnées et pivotées par CSS
 * (`transform: [{ rotate }]`) sans dépendre de `react-native-svg`, avec repères visuels :
 * - Titre et sous-titre de l'unité de mesure (ex: "Évolution du prix" puis "DT / L")
 * - Axe vertical des ordonnées avec étiquettes de prix réels arrondis
 * - Lignes de repère horizontales discrètes
 * - Courbe polygonale continue vert forêt
 * - Points circulaires pleins sur chaque relevé
 * - Axe horizontal des abscisses avec les mois abrégés (ex: "Août", "Sept.", "Oct.", "Nov.")
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet à l'utilisateur de repérer d'un coup d'œil l'inflation ou les baisses de prix d'un article
 * donné sur sa fiche produit ou dans son historique d'achats, sans bibliothèque graphique externe lourde.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / EFFET VISUEL SUR L'INTERFACE :
 * Boîte blanche aux coins arrondis (radius 16), titre et unité en haut, graduations de prix à gauche
 * (ou à droite en arabe RTL), 3 lignes horizontales grises, segments et pastilles rondes vert forêt
 * tracés dynamiquement, mois alignés en bas — ou message discret si aucun relevé n'existe encore.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`React`, `React.useState`) : rendu JSX et mémorisation de la largeur mesurée de la carte graphique.
 * - `react-native` (`StyleSheet`, `Text`, `useWindowDimensions`, `View`) : mise en page, étiquettes textuelles, segments pivotés et pastilles.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs (blanc, vert forêt, gris bordure/muet) et arrondi de carte.
 * - `@/utils/format` (`dt`) : formatage des graduations numériques de l'axe Y à 2 décimales.
 * - `@/utils/i18n` (`useTranslation`) : message traduit d'état vide et inversion de la courbe en mode RTL.
 */

// Import de React : rendu JSX et accès à `React.useState` pour stocker la largeur réelle mesurée via `onLayout`
import React from 'react';
// Primitifs React Native :
// - `StyleSheet` : définit les styles de la carte blanche, des textes d'axes et de l'état vide
// - `Text` : affiche le titre, l'unité, les prix repères Y, les libellés de mois X et le message d'absence de relevés
// - `useWindowDimensions` : fournit `windowWidth` pour estimer la largeur du graphique avant la première mesure `onLayout`
// - `View` : dessine la carte blanche, les lignes horizontales de grille, chaque segment incliné de la courbe et chaque point circulaire
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
// Constantes de thème officielles : `colors` (white, forest, muted, border) et `radius.card` (coins arrondis 16px)
import { colors, radius } from '@/constants/theme';
// Utilitaire de formatage décimal : formate les 3 graduations de l'axe Y en Dinars Tunisiens à 2 décimales
import { dt } from '@/utils/format';
// Système d'internationalisation (FR, EN, AR) : fournit `t` (message vide) et `isRTL` (inverse le sens gauche/droite de la courbe et des axes)
import { useTranslation } from '@/utils/i18n';

/**
 * Interface représentant un point sur le graphique des prix.
 */
export interface ChartPoint {
  // Libellé de l'abscisse (ex: "Août", "Sept.")
  label: string;
  // Valeur numérique du prix unitaire (ex: 14.5)
  value: number;
}

/**
 * Propriétés du composant graphique des prix.
 */
interface PriceChartProps {
  // Titre du graphique
  title: string;
  // Unité affichée en sous-titre (ex: "DT / L")
  unit: string;
  // Liste ordonnée des points de relevés
  points: ChartPoint[];
}

/**
 * MISSION DE LA FONCTION : PriceChart
 *   Trace la courbe d'évolution historique des prix unitaires pour un article donné.
 * RÔLE DANS L'APPLICATION : Permet à l'utilisateur de visualiser les hausses ou baisses de prix au fil des mois.
 * CE QUI EST AFFICHÉ À L'ÉCRAN : Une carte blanche avec le titre, l'unité, les repères Y, la courbe vert forêt et les mois.
 */
export function PriceChart({ title, unit, points }: PriceChartProps) {
  // Fonctions de traduction et sens de lecture RTL
  const { t, isRTL } = useTranslation();

  // Largeur de fenêtre utilisée comme repli avant le calcul `onLayout` ; `containerWidth` mémorise la largeur exacte de la zone de tracé
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = React.useState<number>(0);

  // Largeur totale adaptative du graphique (s'adapte à 100% de la carte)
  const W = containerWidth > 0 ? containerWidth : Math.max(220, windowWidth - 68);
  // Hauteur totale de la zone de tracé
  const H = 140;
  // Marge gauche pour les graduations d'ordonnées
  const L = 46;
  // Marge droite pour ne pas couper les points
  const R = 16;
  // Marge haute du tracé
  const T = 16;
  // Marge basse du tracé
  const B = 16;

  // Extraction des valeurs numériques des prix
  const vals = points.map((p) => p.value);
  // Valeur minimale observée
  const min = vals.length ? Math.min(...vals) : 0;
  // Valeur maximale observée
  const max = vals.length ? Math.max(...vals) : 1;
  // Écart de dynamique (minimum 0.40 DT pour éviter une courbe plate)
  const span = max - min || Math.max(max * 0.1, 0.4);
  // Borne basse avec marge de respiration
  const lo = Math.max(0, min - span * 0.15);
  // Borne haute avec marge de respiration
  const hi = max + span * 0.15;

  // 3 lignes de repère horizontales (haute, médiane, basse)
  const grid = [hi, (hi + lo) / 2, lo];

  // Calcul de la coordonnée X d'un point
  const getX = (i: number) => {
    // Si un seul point est disponible, centrage horizontal
    if (points.length <= 1) return (W + L - R) / 2;
    // Répartition équidistante sur la largeur utile
    const ratio = i / (points.length - 1);
    // Inversion du sens en mode RTL si nécessaire
    const pos = isRTL ? 1 - ratio : ratio;
    // Application des marges
    return L + pos * (W - L - R);
  };

  // Calcul de la coordonnée Y d'un point selon son prix
  const getY = (v: number) => {
    // Évite la division par zéro
    if (hi === lo) return (T + (H - B)) / 2;
    // Projection linéaire inversée (l'axe Y de React Native grandit vers le bas)
    return T + ((hi - v) / (hi - lo)) * (H - T - B);
  };

  // Coordonnées formatées héritées (non rendues : le tracé réel ci-dessous utilise des View pivotées)
  const polyPoints = points.map((p, i) => `${getX(i)},${getY(p.value)}`).join(' ');

  return (
    // Boîte blanche avec coins arrondis
    <View style={styles.box}>
      {/* En-tête : Titre du graphique */}
      <Text
        style={[
          styles.title,
          { textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {title}
      </Text>

      {/* Sous-titre : Unité de mesure sous le titre */}
      <Text
        style={[
          styles.unit,
          { textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {unit}
      </Text>

      {/* Condition : message si aucun point enregistré */}
      {points.length === 0 ? (
        <Text style={[styles.empty, { textAlign: isRTL ? 'right' : 'left' }]}>
          {t('aucun_prix_enregistre')}
        </Text>
      ) : (
        // Conteneur du graphique et de ses axes ; mesure dynamiquement sa largeur réelle à l'écran via `onLayout`
        <View
          style={styles.chartArea}
          onLayout={(e) => {
            // Arrondit la largeur mesurée et ne met à jour l'état que si la variation dépasse 2px (évite les boucles de rendu)
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - containerWidth) > 2) {
              setContainerWidth(w);
            }
          }}
        >
          {/* Surface graphique de hauteur H contenant grille, segments de courbe, points et étiquettes Y */}
          <View style={{ width: '100%', height: H, position: 'relative' }}>
            {/* 3 lignes de repère horizontales grises (haut, milieu, bas) */}
            {grid.map((gVal, idx) => (
              <View
                key={`grid-${idx}`}
                style={{
                  position: 'absolute',
                  left: isRTL ? R : L,
                  right: isRTL ? L : R,
                  top: getY(gVal),
                  height: 1,
                  backgroundColor: colors.border,
                }}
              />
            ))}

            {/* Segments vert forêt reliant chaque couple de points consécutifs par trigonométrie et rotation CSS */}
            {points.length > 1 &&
              points.slice(0, -1).map((pt, i) => {
                // Coordonnées de départ (x1, y1) et d'arrivée (x2, y2) du segment
                const x1 = getX(i);
                const y1 = getY(pt.value);
                const x2 = getX(i + 1);
                const y2 = getY(points[i + 1].value);
                // Écarts horizontaux et verticaux pour calculer la distance et l'angle d'inclinaison
                const dx = x2 - x1;
                const dy = y2 - y1;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
                // Milieu du segment servant de point d'ancrage pour le centrer avant rotation
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;

                return (
                  <View
                    key={`seg-${i}`}
                    style={{
                      position: 'absolute',
                      left: midX - length / 2,
                      top: midY - 1.25,
                      width: length,
                      height: 2.5,
                      backgroundColor: colors.forest,
                      transform: [{ rotate: `${angle}deg` }],
                    }}
                  />
                );
              })}

            {/* Pastilles circulaires pleines vert forêt (9x9px) centrées sur chaque relevé de prix */}
            {points.map((pt, i) => (
              <View
                key={`dot-${i}`}
                style={{
                  position: 'absolute',
                  left: getX(i) - 4.5,
                  top: getY(pt.value) - 4.5,
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: colors.forest,
                }}
              />
            ))}

            {/* Étiquettes numériques de l'axe vertical Y (formatées à 2 décimales, placées à gauche ou à droite en RTL) */}
            {grid.map((gVal, idx) => (
              <Text
                key={`y-label-${idx}`}
                style={[
                  styles.yTick,
                  {
                    top: getY(gVal) - 7,
                    [isRTL ? 'right' : 'left']: 0,
                  },
                ]}
              >
                {dt(gVal, 2)}
              </Text>
            ))}
          </View>

          {/* Axe horizontal X affichant les libellés des mois sous les points (ordre inversé en RTL) */}
          <View
            style={[
              styles.xRow,
              {
                paddingLeft: isRTL ? R : L,
                paddingRight: isRTL ? L : R,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            {points.map((pt, i) => (
              <Text key={`x-label-${i}`} style={styles.xTick}>
                {pt.label}
              </Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

// Feuilles de styles du graphique
const styles = StyleSheet.create({
  // Boîte conteneur blanche arrondie
  box: {
    // Fond blanc pur
    backgroundColor: colors.white,
    // Coins arrondis de 16px
    borderRadius: radius.card,
    // Espacement intérieur de 16px
    padding: 16,
    // Espacement entre les blocs
    gap: 4,
  },
  // Titre principal du graphique
  title: {
    // Taille de 14px
    fontSize: 14,
    // Graisse semi-grasse 600
    fontWeight: '600',
    // Couleur vert forêt officielle
    color: colors.forest,
  },
  // Sous-titre de l'unité
  unit: {
    // Taille discrète de 12px
    fontSize: 12,
    // Couleur vert grisé doux
    color: colors.muted,
    // Marge basse avant le graphique
    marginBottom: 8,
  },
  // Zone du graphique et de ses repères
  chartArea: {
    // Positionnement relatif pour placer les labels Y
    position: 'relative',
    // Hauteur globale avec espace pour l'axe X
    paddingBottom: 20,
  },
  // Étiquette numérique sur l'axe vertical Y
  yTick: {
    // Positionnement absolu pour s'aligner sur la ligne de repère
    position: 'absolute',
    // Largeur réservée pour le texte
    width: 42,
    // Taille de police 10px
    fontSize: 10,
    // Couleur grise discrète
    color: colors.muted,
    // Alignement à droite
    textAlign: 'right',
  },
  // Ligne horizontale des mois X
  xRow: {
    // Répartition équidistante
    justifyContent: 'space-between',
    // Marge supérieure
    marginTop: 6,
  },
  // Étiquette de mois sous la courbe
  xTick: {
    // Taille de police 10px
    fontSize: 10,
    // Couleur grise discrète
    color: colors.muted,
    // Centrage du texte
    textAlign: 'center',
  },
  // Texte d'état vide
  empty: {
    // Taille 12px
    fontSize: 12,
    // Couleur atténuée
    color: colors.muted,
    // Marge verticale
    paddingVertical: 20,
  },
});
