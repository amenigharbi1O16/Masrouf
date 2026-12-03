/**
 * FICHIER : src/components/LanguageSelector.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-046
 * COMPOSANT : LanguageSelector (Sélecteur Trilingue Français / Arabe RTL / Anglais)
 *
 * MISSION DU FICHIER :
 * Fournir un sélecteur de langue réutilisable permettant à l'utilisateur de basculer
 * instantanément la langue active de l'application Masrouf entre le Français (`fr`),
 * l'Arabe (`ar`) et l'Anglais (`en`), avec activation automatique du sens d'écriture RTL pour l'arabe.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Utilisé sur l'écran de bienvenue botanique (`discreet`), les écrans d'authentification
 * et de paramètres (`pills` clair), ainsi que dans le tiroir latéral de navigation Parent
 * et Utilisateur (`drawer` ou `pills` en mode `dark`).
 *
 * RÔLE DU COMPOSANT :
 * Permet à l'utilisateur de basculer la langue active de l'application entre le Français, l'Arabe et l'Anglais.
 * Supporte trois variantes visuelles :
 * 1. 'pills' (par défaut, avec option `dark`) : pastilles interactives sur fond clair chaud ou sur fond sombre vert forêt.
 * 2. 'drawer' : sélecteur compact « عربي / FR / ANG » intégré dans le pied du menu tiroir latéral.
 * 3. 'discreet' : sélecteur minimaliste « EN / FR / عربي » en pilule translucide pour l'écran de bienvenue botanique.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT DANS L'INTERFACE UTILISATEUR :
 * - En mode `'pills'` par défaut (`dark = false`) : 3 pastilles côte à côte (« Français », « العربية », « English ») ; la langue active a un fond vert forêt et texte blanc, les autres un fond blanc et texte vert forêt.
 * - En mode `'pills'` sombre (`dark = true`) : la pastille active devient blanche avec texte vert forêt, les inactives sont translucides avec bordure et texte blancs.
 * - En mode `'drawer'` : texte compact « عربي / FR / ANG » en menthe douce avec surbrillance blanche sur la langue active.
 * - En mode `'discreet'` : capsule blanche translucide contenant « EN », « FR », « عربي », dont l'option active reçoit une pastille vert menthe.
 * - Au clic sur une langue, l'ensemble des textes est instantanément traduit et l'interface s'inverse en miroir (RTL) si l'arabe est sélectionné.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`React`, `React.Fragment`) : rendu JSX et groupement sans nœud visuel des options + séparateurs `/`.
 * - `react-native` (`Pressable`, `StyleSheet`, `Text`, `useWindowDimensions`, `View`) : boutons tactiles, styles, libellés de langue et détection petit écran (`< 360px`).
 * - `@/constants/theme` (`colors`, `radius`) : palette vert forêt / menthe / blanc / bordure et arrondi complet `pill`.
 * - `@/utils/i18n` (`LANGUES_DISPONIBLES`, `Langue`, `useTranslation`) : liste des langues supportées, typage, fonction `changerLangue` et drapeau `isRTL`.
 */

// Import de React pour le rendu JSX et `React.Fragment` (groupement de l'option + slash `/` dans la variante 'drawer')
import React from 'react';
// Primitifs React Native utilisés à l'écran :
// - `Pressable` : rend chaque bouton/pastille de langue cliquable avec retour visuel d'opacité au toucher
// - `StyleSheet` : compile les feuilles de style des variantes 'pills' (clair & dark), 'drawer' et 'discreet'
// - `Text` : affiche les libellés des langues (« Français », « العربية », « English », « FR », « ANG », « عربي », « EN ») et le séparateur `/`
// - `useWindowDimensions` : lit la largeur de l'écran pour réduire la police des pastilles (12px au lieu de 14px) sur petits téléphones (< 360px)
// - `View` : conteneur horizontal (`row` en LTR, `row-reverse` en RTL) alignant les boutons côte à côte
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
// Jetons de design Masrouf :
// - `colors` : teintes affichées (`forest` vert forêt, `white` blanc, `border` gris bordure, `mint` vert menthe, `greyGreen` vert-gris discret)
// - `radius` : fournit `radius.pill` pour les bords entièrement arrondis en pilule
import { colors, radius } from '@/constants/theme';
// Outils d'internationalisation (FR / AR / EN) :
// - `LANGUES_DISPONIBLES` : liste ordonnée des langues avec leur code et `nomNatif` affiché dans les pastilles par défaut
// - `Langue` : type TypeScript ('fr' | 'ar' | 'en') utilisé pour typer les options des variantes 'drawer' et 'discreet'
// - `useTranslation` : hook fournissant `langue` (langue active), `changerLangue` (bascule immédiate) et `isRTL` (inversion droite-à-gauche)
import { LANGUES_DISPONIBLES, Langue, useTranslation } from '@/utils/i18n';

/** Interface pour les options de personnalisation d'affichage du sélecteur de langue */
interface LanguageSelectorProps {
  /** Style personnalisé optionnel transmis au conteneur principal */
  style?: object;
  /** 
   * Variante visuelle :
   * - 'pills' : boutons sous forme de pastilles rondes (pour les écrans Login, Inscription, Réglages).
   * - 'drawer' : boutons textuels épurés séparés par des slashes pour le tiroir latéral.
   * - 'discreet' : sélecteur minimaliste et discret pour l'écran de bienvenue botanique.
   */
  variant?: 'pills' | 'drawer' | 'discreet';
  /**
   * Indique si le sélecteur est affiché dans le tiroir utilisateur (taille de police légèrement augmentée pour lisibilité)
   */
  isUserDrawer?: boolean;
  /**
   * Mode sombre pour affichage sur arrière-plan foncé (ex: tiroir latéral vert forêt).
   * La langue choisie se colore en blanc (texte vert forêt) et les langues non sélectionnées restent en blanc (texte et bordure blanche, sans fond blanc).
   */
  dark?: boolean;
}

/**
 * 🎯 COMPOSANT : LanguageSelector (`src/components/LanguageSelector.tsx`)
 * 📌 Mission : Permettre à l'utilisateur de basculer la langue de l'application entre Français, Arabe et Anglais.
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - En mode 'pills' (variante par défaut, `dark = false`) : 3 pastilles cliquables côte à côte (« Français », « العربية », « English ») dont la langue active est colorée en vert forêt avec texte blanc.
 *    - En mode 'pills' sombre (`dark = true`) : sur fond foncé, la pastille active devient blanche avec texte vert forêt et les inactives sont translucides avec texte/bordure blancs.
 *    - En mode 'drawer' : une ligne discrète « عربي / FR / ANG » en bas du menu latéral.
 *    - En mode 'discreet' : une capsule blanche semi-transparente avec « EN », « FR », « عربي » et une pilule vert menthe sur la langue choisie.
 *    - Lorsqu'on clique sur une langue, l'ensemble de l'interface change de langue instantanément et bascule en mode RTL si l'arabe est sélectionné.
 */
export function LanguageSelector({
  style,
  variant = 'pills',
  isUserDrawer = false,
  dark = false,
}: LanguageSelectorProps) {
  // Récupération de la langue active, de la fonction de bascule et du sens d'écriture
  // Hook d'internationalisation : code langue courant, fonction de changement et drapeau RTL
  const { langue, changerLangue, isRTL } = useTranslation();
  // Mesure de la largeur d'écran pour l'adaptation responsive des pastilles
  const { width } = useWindowDimensions();
  // Indicateur de téléphone compact pour adapter la taille de police
  const isSmall = width < 360;

  // ============================================================================
  // VARIANTE 1 : 'drawer' (sélection compacte en pied du menu tiroir latéral)
  // Affiché à l'écran : une ligne épurée « عربي / FR / ANG » sur fond vert foncé.
  // ============================================================================
  if (variant === 'drawer') {
    // Options courtes affichées dans le tiroir latéral
    const drawerOptions: { code: Langue; label: string }[] = [
      { code: 'ar', label: 'عربي' },
      { code: 'fr', label: 'FR' },
      { code: 'en', label: 'ANG' },
    ];

    return (
      // Conteneur horizontal alignant les codes de langue (inversé de droite à gauche si RTL actif)
      <View style={[styles.drawerContainer, { flexDirection: isRTL ? 'row-reverse' : 'row' }, style]}>
        {drawerOptions.map((opt, i) => {
          // Détermine si ce bouton correspond à la langue actuellement active
          const active = langue === opt.code;
          return (
            <React.Fragment key={opt.code}>
              {/* Séparateur slash `/` affiché uniquement entre deux langues (taille rehaussée pour le tiroir utilisateur) */}
              {i > 0 && (
                <Text style={[styles.drawerSlash, isUserDrawer && { fontSize: 14 }]}>
                  {' '}
                  /
                  {' '}
                </Text>
              )}

              {/* Bouton tactile pour sélectionner cette langue ; fond menthe translucide si active */}
              <Pressable
                onPress={() => changerLangue(opt.code)}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.drawerButton,
                  active && styles.drawerButtonActive,
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={opt.label}
                accessibilityState={{ selected: active }}
              >
                {/* Libellé de langue en menthe atténuée, ou blanc gras si actif (14.5px dans le tiroir utilisateur) */}
                <Text
                  style={[
                    styles.drawerText,
                    isUserDrawer && { fontSize: 14.5 },
                    active && styles.drawerTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>
    );
  }

  // ============================================================================
  // VARIANTE 2 : 'discreet' (capsule discrète pour l'écran de bienvenue botanique)
  // Affiché à l'écran : petite pilule blanche translucide contenant « EN », « FR », « عربي » ;
  // la langue active reçoit un fond vert menthe et un texte vert forêt très gras.
  // ============================================================================
  if (variant === 'discreet') {
    // Trois libellés courts affichés dans la capsule de bienvenue
    const discreetOptions: { code: Langue; label: string }[] = [
      { code: 'en', label: 'EN' },
      { code: 'fr', label: 'FR' },
      { code: 'ar', label: 'عربي' },
    ];

    return (
      // Capsule blanche translucide encadrée alignant les 3 boutons (inversée en RTL)
      <View style={[styles.discreetContainer, { flexDirection: isRTL ? 'row-reverse' : 'row' }, style]}>
        {discreetOptions.map((opt) => {
          // Vrai si la langue courante correspond à cette option
          const active = langue === opt.code;
          return (
            // Zone cliquable individuelle : pastille vert menthe si sélectionnée, transparente sinon
            <Pressable
              key={opt.code}
              onPress={() => changerLangue(opt.code)}
              hitSlop={6}
              style={({ pressed }) => [
                styles.discreetButton,
                active && styles.discreetButtonActive,
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected: active }}
            >
              {/* Libellé compact : vert forêt gras (800) si actif, gris-vert discret sinon */}
              <Text
                style={[
                  styles.discreetText,
                  active ? styles.discreetTextActive : styles.discreetTextInactive,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  // ============================================================================
  // VARIANTE 3 (PAR DÉFAUT) : 'pills' — Pastilles larges (Login, Inscription, Réglages, Tiroirs)
  // Supporte deux apparences selon la prop `dark` :
  // - `dark = false` (mode clair par défaut) : active = fond vert forêt + texte blanc ; inactive = fond blanc + bordure grise + texte vert forêt.
  // - `dark = true` (mode sombre sur fond foncé) : active = fond blanc + texte vert forêt ; inactive = fond translucide + bordure et texte blancs.
  // ============================================================================
  return (
    // Conteneur en ligne répartissant équitablement les 3 pastilles sur la largeur (inversé en RTL)
    <View style={[styles.container, { flexDirection: isRTL ? 'row-reverse' : 'row' }, style]}>
      {LANGUES_DISPONIBLES.map((cfg) => {
        // Vrai si cette pastille correspond à la langue actuellement active
        const active = langue === cfg.code;
        return (
          // Pastille cliquable pleine largeur (`flex: 1`) changeant de couleur selon `dark` et `active`
          <Pressable
            key={cfg.code}
            onPress={() => changerLangue(cfg.code)}
            style={({ pressed }) => [
              styles.pill,
              dark
                ? (active ? styles.pillActiveDark : styles.pillInactiveDark)
                : (active ? styles.pillActive : styles.pillInactive),
              pressed && { opacity: 0.8 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={cfg.nomNatif}
            accessibilityState={{ selected: active }}
          >
            {/* Libellé natif de la langue (ex: Français, العربية, English), réduit à 12px si écran étroit (< 360px) */}
            <Text
              style={[
                styles.label,
                { fontSize: isSmall ? 12 : 14 },
                dark
                  ? (active ? styles.labelActiveDark : styles.labelInactiveDark)
                  : (active ? styles.labelActive : styles.labelInactive),
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {cfg.nomNatif}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Styles graphiques pour les deux variantes (pastilles et tiroir) */
const styles = StyleSheet.create({
  // Conteneur horizontal pour les pastilles de langue
  container: {
    // Disposition en ligne horizontale
    flexDirection: 'row',
    // Alignement vertical centré des pastilles
    alignItems: 'center',
    // Centrage horizontal des pastilles sur la largeur disponible
    justifyContent: 'center',
    // Espacement harmonieux de 8px entre chaque pastille
    gap: 8,
    // Marges verticales aérant le sélecteur dans le formulaire
    marginVertical: 12,
    width: '100%',
  },
  // Style commun d'une pastille de langue individuelle
  pill: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 8,
    // Rayon de bordure maximal créant une forme de pilule entièrement arrondie
    borderRadius: radius.pill,
    // Hauteur minimale ergonomique pour une cible tactile optimale
    minHeight: 38,
    // Alignement vertical centré des pastilles
    alignItems: 'center',
    // Centrage horizontal des pastilles sur la largeur disponible
    justifyContent: 'center',
    // Bordure fine délimitant la pastille
    borderWidth: 1,
  },
  // Style de la pastille correspondant à la langue actuellement active
  pillActive: {
    // Fond vert forêt identifiant la sélection courante
    backgroundColor: colors.forest,
    // Bordure vert forêt assortie
    borderColor: colors.forest,
  },
  // Style des pastilles inactives non sélectionnées
  pillInactive: {
    // Fond blanc contrastant
    backgroundColor: colors.white,
    // Bordure grise discrète
    borderColor: colors.border,
  },
  // Style de la pastille active en mode sombre (tiroir latéral Parent / Utilisateur) : pastille blanche éclatante
  pillActiveDark: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  // Style des pastilles inactives en mode sombre : translucide avec bordure blanche fine
  pillInactiveDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  // Typographie de base commune aux libellés des pastilles ('pills')
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Typographie du texte de la pastille active
  labelActive: {
    // Texte blanc pour un contraste élevé sur fond vert forêt
    color: colors.white,
    // Graisse grasse marquant l'état sélectionné
    fontWeight: '700',
  },
  // Typographie du texte des pastilles inactives
  labelInactive: {
    // Texte vert forêt sur fond blanc
    color: colors.forest,
    fontWeight: '500',
  },
  // Typographie du texte de la pastille active en mode sombre : texte vert forêt sur pastille blanche
  labelActiveDark: {
    color: colors.forest,
    fontWeight: '700',
  },
  // Typographie du texte des pastilles inactives en mode sombre : texte blanc lisible
  labelInactiveDark: {
    color: colors.white,
    fontWeight: '600',
  },

  // Styles spécifiques au tiroir latéral (fond vert foncé)
  // Conteneur spécifique pour le sélecteur intégré en bas du menu tiroir
  drawerContainer: {
    // Alignement vertical centré des pastilles
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingVertical: 8,
  },
  // Séparateur slash stylisé entre les codes de langue dans le tiroir
  drawerSlash: {
    color: colors.mint,
    fontSize: 14,
    fontWeight: '400',
    opacity: 0.6,
  },
  // Bouton individuel de langue dans le tiroir
  drawerButton: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
  },
  // Surbrillance douce semi-transparente pour la langue active dans le tiroir
  drawerButtonActive: {
    backgroundColor: 'rgba(217, 240, 228, 0.2)',
  },
  // Libellé de langue dans le menu tiroir
  drawerText: {
    color: colors.mint,
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },
  // Libellé de langue actif en blanc soutenu
  drawerTextActive: {
    // Texte blanc pour un contraste élevé sur fond vert forêt
    color: colors.white,
    // Graisse grasse marquant l'état sélectionné
    fontWeight: '700',
    opacity: 1,
  },

  // Styles de la variante discrète ('discreet') pour l'écran de bienvenue botanique
  // Capsule blanche semi-transparente avec bordure fine entourant les 3 options
  discreetContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(226, 231, 223, 0.7)',
  },
  // Bouton individuel d'une langue dans la capsule discrète
  discreetButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  // Surbrillance vert menthe appliquée sur le bouton de la langue active
  discreetButtonActive: {
    backgroundColor: colors.mint,
  },
  // Typographie de base du texte dans la variante discrète
  discreetText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Texte vert forêt très gras pour la langue active sur fond menthe
  discreetTextActive: {
    color: colors.forest,
    fontWeight: '800',
  },
  // Texte gris-vert discret pour les langues non sélectionnées
  discreetTextInactive: {
    color: colors.greyGreen,
  },
});
