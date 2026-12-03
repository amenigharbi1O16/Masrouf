/**
 * FICHIER : src/components/AppHeader.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-041
 * COMPOSANT : AppHeader (Barre d'En-Tête Universelle)
 *
 * MISSION DU FICHIER :
 * Offrir une barre d'en-tête homogène, accessible et bidirectionnelle (LTR/RTL) en haut des
 * écrans de l'application, regroupant navigation (menu ou retour), titre adaptatif, accès rapide
 * aux notifications et accès au profil/réglages.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Intégré sur la quasi-totalité des pages (`Screen` ou écrans autonomes), il évite de dupliquer
 * la logique d'ouverture du tiroir, le bouton retour sécurisé (`canGoBack` + repli vers `/(tabs)`),
 * l'affichage du compteur de notifications non lues et le raccourci vers les réglages.
 *
 * RÔLE DU COMPOSANT :
 * Barre supérieure commune à tous les écrans de l'application :
 * - À gauche (ou à droite en RTL) :
 *   - Si `back === true` : bouton retour avec chevron dynamique (‹ en LTR, › en RTL).
 *   - Sinon : bouton burger `menu` ouvrant le tiroir de navigation latéral (`useDrawer().open()`).
 * - Au centre : titre de l'écran en vert forêt foncé (`colors.forest`), réduit sur petits écrans (< 360px) et ajusté sur une ligne.
 * - À droite (ou à gauche en RTL) :
 *   - Bouton cloche (`notifications` / `notifications-outline`) ouvrant `/notifications`, avec pastille rouge corail
 *     affichant le nombre d'alertes non lues (plafonné à `9+`) si `unreadNotificationsCount > 0`.
 *   - Bouton profil (`person-circle-outline`) ouvrant `/(tabs)/reglages`.
 * - Si `plain === true` (écrans de login, inscription, félicitations) : seul le titre est affiché (aucun bouton).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 * En-tête aéré d'au moins 56px de hauteur alignant horizontalement l'icône gauche (menu ou flèche),
 * le titre vert forêt, puis à l'opposé l'icône cloche (avec badge corail blanc chiffré si non-lus) et
 * l'icône profil circulaire, avec inversion automatique en langue arabe.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : affiche les icônes menu, chevron retour, cloche et profil.
 * - `expo-router` (`useRouter`) : effectue le retour arrière ou les redirections vers `/notifications` et `/(tabs)/reglages`.
 * - `react` : construction du composant fonctionnel JSX.
 * - `react-native` (`Pressable`, `StyleSheet`, `Text`, `useWindowDimensions`, `View`) : zones tactiles avec `hitSlop`,
 *   titre adaptatif (`adjustsFontSizeToFit`), mesure de largeur d'écran et mise en ligne.
 * - `@/constants/theme` (`colors`) : teintes vert forêt et rouge corail du badge.
 * - `@/utils/auth` (`useAuth`), `@/state/store` (`useStore`), `@/utils/i18n` (`useTranslation`), `./DrawerContext` (`useDrawer`) :
 *   contexte utilisateur, compteur de notifications, libellés accessibles/RTL et ouverture du tiroir.
 */

// Icônes vectorielles Ionicons : affiche menu burger, chevron retour, cloche de notifications et icône profil
import { Ionicons } from '@expo/vector-icons';
// Hook Expo Router : aide à revenir à l'écran précédent ou ouvrir `/notifications`, `/(tabs)/reglages` et `/(tabs)`
import { useRouter } from 'expo-router';
// Support React pour le composant JSX
import React from 'react';
// Composants React Native : zones tactiles (`Pressable`), styles (`StyleSheet`), titre/badge (`Text`), détection petit écran (`useWindowDimensions`) et conteneurs (`View`)
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
// Constantes de thème : fournit `colors.forest` pour le texte/icônes et `colors.coral` pour la pastille de notifications
import { colors } from '@/constants/theme';
// Hook d'authentification : récupère l'indicateur `isAdmin` du compte connecté
import { useAuth } from '@/utils/auth';
// Accès au store global Masrouf : fournit `unreadNotificationsCount` pour afficher le badge numérique sur la cloche
import { useStore } from '@/state/store';
// Système d'internationalisation (FR, EN, AR) : fournit les libellés d'accessibilité (`t`) et inverse l'en-tête en arabe (`isRTL`)
import { useTranslation } from '@/utils/i18n';
// Contexte du menu tiroir latéral : fournit `open()` déclenché par le bouton menu burger
import { useDrawer } from './DrawerContext';

/**
 * Propriétés du composant AppHeader.
 */
interface Props {
  /** Libellé du titre affiché au centre de la barre d'en-tête */
  title: string;
  /** Afficher une flèche de retour au lieu du bouton de menu */
  back?: boolean;
  /** Action personnalisée de retour arrière (remplace router.back() si fournie) */
  onBack?: () => void;
  /** Mode épuré sans menu ni bouton de profil (ex: connexion, inscription) */
  plain?: boolean;
}

/**
 * Composant de barre d'en-tête de page.
 */
export function AppHeader({ title, back, onBack, plain }: Props) {
  // Instance du routeur Expo Router pour la navigation impérative (back, push, replace)
  const router = useRouter();
  // Méthode d'ouverture du menu tiroir latéral gauche via le contexte global
  const { open } = useDrawer();
  // Rôle de l'utilisateur connecté (permet d'orienter vers les réglages admin ou utilisateur)
  const { isAdmin } = useAuth();
  // Décompte réactif des notifications non lues pour alimenter la pastille rouge (badge)
  const { unreadNotificationsCount } = useStore();
  // Outils de traduction multilingue et indicateur d'inversion bidirectionnelle RTL
  const { t, isRTL } = useTranslation();
  // Largeur physique de l'écran pour adapter les tailles de polices sur petits appareils
  const { width } = useWindowDimensions();
  // Détection des écrans étroits (<360px) pour éviter les débordements textuels
  const isSmall = width < 360;

  /**
   * Action : retour en arrière ou retour à l'accueil si aucune route historique.
   */
  const goBack = () => {
    // 1. Exécution du rappel personnalisé s'il est défini
    if (onBack) {
      onBack();
    // 2. Navigation vers la page précédente dans l'historique si possible
    } else if (router.canGoBack()) {
      router.back();
    // 3. Repli de sécurité : redirection vers l'écran d'accueil des onglets
    } else {
      router.replace('/(tabs)' as never);
    }
  };

  return (
    <View
      style={[
        // Conteneur en ligne alignant les éléments horizontalement (flexDirection dynamique LTR/RTL)
        styles.row,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
    >
      {/* 1. Bouton d'action gauche (ou droit en RTL) : flèche Retour si `back`, sinon icône Burger Menu ; masqué si `plain` */}
      {plain ? null : (
        <Pressable
          onPress={back ? goBack : open}
          hitSlop={12}
          style={styles.slot}
          accessibilityRole="button"
          accessibilityLabel={back ? t('retour') : t('ouvrir_menu')}
        >
          {/* Icône Ionicons adaptée au mode retour/menu et au sens LTR/RTL */}
          <Ionicons
            name={
              back
                ? isRTL
                  ? 'chevron-forward'
                  : 'chevron-back'
                : 'menu'
            }
            size={24}
            color={colors.forest}
          />
        </Pressable>
      )}

      {/* 2. Titre principal de l'écran en vert forêt, avec taille réduite sur petit écran (< 360px) et ajustement automatique sur 1 ligne */}
      <Text
        style={[
          // Style typographique du titre principal avec écriture bidirectionnelle
          styles.title,
          {
            fontSize: isSmall ? 18 : 22,
            lineHeight: isSmall ? 26 : 32,
            textAlign: isRTL ? 'right' : 'left',
            writingDirection: isRTL ? 'rtl' : 'ltr',
          },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {title}
      </Text>

      {/* 3. Groupe de boutons droits (ou gauches en RTL) : Cloche Notifications + Profil/Réglages ; masqué si `plain` */}
      {plain ? null : (
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
          {/* Bouton cloche des notifications avec pastille rouge corail si des alertes sont non lues */}
          <Pressable
            onPress={() => router.push('/notifications')}
            hitSlop={8}
            style={styles.slot}
            accessibilityRole="button"
            accessibilityLabel={t('notifications')}
          >
            {/* Cloche pleine si des alertes non lues existent, sinon cloche contour */}
            <Ionicons
              name={unreadNotificationsCount > 0 ? 'notifications' : 'notifications-outline'}
              size={22}
              color={colors.forest}
            />
            {/* Pastille rouge corail en haut à droite de la cloche affichant jusqu'à '9+' */}
            {unreadNotificationsCount > 0 && (
              <View
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  backgroundColor: colors.coral,
                  borderRadius: 7,
                  minWidth: 15,
                  height: 15,
    // Alignement vertical centré des icônes et du texte
                  alignItems: 'center',
    // Centrage horizontal et vertical de l'icône vectorielle
                  justifyContent: 'center',
                  paddingHorizontal: 2,
                }}
              >
                {/* Chiffre blanc du nombre d'alertes non lues (plafonné à 9+) */}
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </Text>
              </View>
            )}
          </Pressable>

          {/* Bouton profil & réglages - dirige vers les réglages universels */}
          <Pressable
            onPress={() => router.navigate('/(tabs)/reglages' as never)}
            hitSlop={8}
            style={styles.slot}
            accessibilityRole="button"
            accessibilityLabel={t('profil_et_reglages')}
          >
            {/* Icône circulaire de profil utilisateur en vert forêt */}
            <Ionicons
              name="person-circle-outline"
              size={24}
              color={colors.forest}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Ligne horizontale contenant l'en-tête de page
  row: {
    // Alignement vertical centré des icônes et du texte
    alignItems: 'center',
    // Hauteur minimale standardisée de 56px assurant une zone tactile confortable
    minHeight: 56,
    // Espacement régulier de 8px entre les boutons et le titre
    gap: 8,
  },
  // Zone réservée pour les boutons d'action cliquables (32x32)
  slot: {
    // Largeur fixe de la case
    width: 32,
    // Hauteur fixe de la case
    height: 32,
    // Alignement vertical centré des icônes et du texte
    alignItems: 'center',
    // Centrage horizontal et vertical de l'icône vectorielle
    justifyContent: 'center',
  },
  // Style typographique du titre de page
  title: {
    // Occupe tout l'espace disponible entre les boutons gauche et droite
    flex: 1,
    // Taille de police généreuse pour une visibilité optimale
    fontSize: 22,
    // Hauteur de ligne proportionnelle
    lineHeight: 32,
    // Graisse semi-grasse élégante
    fontWeight: '600',
    // Teinte vert forêt emblématique de Masrouf
    color: colors.forest,
  },
});
