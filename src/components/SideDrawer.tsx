/**
 * FICHIER : src/components/SideDrawer.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-051
 * COMPOSANT : SideDrawer (Menu Tiroir Coulissant Universel avec Support RTL)
 *
 * MISSION DU FICHIER :
 * Fournir le moteur d'affichage animé du menu latéral coulissant pour les comptes Utilisateur standard,
 * Enfant et le mode administrateur hérité :
 * - Animation fluide d'entrée (200 ms) et de sortie (180 ms) avec glissement depuis la gauche en FR/EN
 *   et depuis la droite en arabe (RTL), sans clignotement lors d'un basculement de langue en direct.
 * - Adaptation responsive aux petits téléphones (< 360 px de large ou < 750 px de haut) et tablettes.
 * - Mise en valeur de la page active, pastilles de compteur, sélecteur trilingue et déconnexion.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Consommé par `AppDrawer` (`src/components/AppDrawer.tsx`) qui lui transmet les 7 rubriques
 * de navigation et le sous-titre de rôle. Il centralise la mécanique de modale, les animations,
 * la gestion des zones de sécurité (`SafeArea`) et le RTL en un seul composant réutilisable.
 *
 * RÔLE DU COMPOSANT :
 * Composant de navigation latérale coulissante avec rideau translucide pour Utilisateur standard, Enfant et mode hérité :
 * - Animation fluide d'entrée et de sortie (glisse depuis la gauche en FR/EN, depuis la droite en AR).
 * - En-tête avec avatar, nom du profil, badge de rôle et feuille décorative Masrouf.
 * - Liste des options de menu avec icônes IonIcons et état actif mis en valeur.
 * - Pied de menu avec sélecteur de langue trilingue et bouton de déconnexion stylisé.
 * - Adaptabilité totale aux petits et grands écrans avec défilement tactile au curseur.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Un voile semi-transparent vert forêt (`colors.forest` à 25% d'opacité) couvrant tout l'écran (ferme le tiroir au clic).
 * - Un panneau latéral vert forêt (largeur 80% bornée entre 260 px et 340 px) aux coins intérieurs arrondis (24 px) :
 *   1. En-tête de marque : nom « Masrouf » (`nom_app`) + logo botanique vert menthe `MasroufLogo`.
 *   2. Bloc profil : cercle d'avatar menthe avec icône (`sparkles` enfant, `person-circle` utilisateur, `shield-checkmark` admin hérité),
 *      nom complet du profil et pastille de rôle (« Compte Enfant » ou `subtitle`).
 *   3. Liste verticale des boutons `items` avec icône Ionicons, libellé adaptatif, pastille numérique éventuelle (`it.badge`)
 *      et surlignage translucide + liseré vertical vert menthe (4 px) sur la route active.
 *   4. Pied de tiroir séparé par un filet fin : libellé langue, sélecteur `LanguageSelector` (« عربي / FR / ANG »)
 *      et bouton de déconnexion rouge corail translucide avec icône `log-out-outline` inversée en RTL.
 *
 * IMPACT DANS L'INTERFACE UTILISATEUR :
 * Offre un accès rapide à toutes les rubriques de l'application sans encombrer la zone d'affichage principale.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useEffect`, `useRef`, `useState`) : gestion du montage différé, des références d'animation et de la synchronisation d'ouverture.
 * - `react-native` (`Animated`, `Modal`, `Platform`, `Pressable`, `ScrollView`, `StyleSheet`, `Text`, `useWindowDimensions`, `View`) :
 *   fenêtre modale transparente, animations de glissement/fondu, défilement adaptatif et mise en page native/Web.
 * - `@expo/vector-icons` (`Ionicons`) : icônes de l'avatar, des rubriques du menu et du bouton de déconnexion.
 * - `expo-router` (`usePathname`, `useRouter`) : détection de la page courante (surlignage actif) et navigation vers l'écran choisi.
 * - `react-native-safe-area-context` (`useSafeAreaInsets`) : marges sûres haut/bas évitant l'encoche et la barre système.
 * - `@/components/MasroufLogo` (`MasroufLogo`) : logo botanique SVG en variante vert menthe dans l'en-tête.
 * - `@/constants/theme` (`colors`) : palette officielle (`forest`, `mint`, `white`).
 * - `@/utils/auth` (`useAuth`) : données utilisateur connecté (`user`), indicateurs de rôle (`isAdmin`, `isChild`) et `logout`.
 * - `@/utils/i18n` (`useTranslation`, `LANGUES_DISPONIBLES`) : traductions (`t`), direction (`isRTL`) et langue active (`langue`).
 * - `./DrawerContext` (`useDrawer`) : état d'ouverture (`visible`) et fermeture (`close`) partagés globalement.
 * - `./LanguageSelector` (`LanguageSelector`) : sélecteur de langue compact intégré dans le pied du tiroir.
 */

// ============================================================================
// IMPORTS ET DÉPENDANCES TECHNIQUES DU TIROIR LATÉRAL
// ============================================================================

// Icônes vectorielles Ionicons : affiche l'icône d'avatar du profil, l'icône de chaque rubrique du menu et l'icône de sortie
import { Ionicons } from '@expo/vector-icons';
// Logo officiel Masrouf vectoriel botanique : affiche l'emblème à deux feuilles en variante vert menthe au sommet du tiroir
import { MasroufLogo } from '@/components/MasroufLogo';
// Hooks de navigation Expo Router : `usePathname` aide à surligner la rubrique active, `useRouter` ouvre l'écran sélectionné
import { usePathname, useRouter } from 'expo-router';
// React et hooks : `useState` diffère le démontage (`mounted`), `useRef` conserve les animations (`x`, `fade`, `wasVisible`), `useEffect` lance les transitions
import React, { useEffect, useRef, useState } from 'react';
// Primitifs visuels et système de React Native utilisés pour construire et animer le tiroir
import {
  // Pilote les animations fluides de glissement latéral (`translateX`) et de fondu du voile (`opacity`)
  Animated,
  // Affiche le tiroir dans une couche superposée plein écran transparente au-dessus de toute l'application
  Modal,
  // Détecte le Web vs iOS/Android pour désactiver `useNativeDriver` sur Web et activer le défilement CSS à la souris
  Platform,
  // Rend interactifs le voile d'arrière-plan (fermeture au clic), chaque rubrique du menu et le bouton de déconnexion
  Pressable,
  // Permet le défilement vertical du contenu avec barre visible sur petits téléphones et à la molette sur Web
  ScrollView,
  // Compile les styles natifs et fournit `StyleSheet.absoluteFill` et `StyleSheet.hairlineWidth`
  StyleSheet,
  // Affiche le titre Masrouf, le nom du profil, le badge de rôle, les libellés du menu, les compteurs et la déconnexion
  Text,
  // Lit dynamiquement `width` et `height` de l'écran pour adapter la largeur (260-340 px) et les espacements compacts
  useWindowDimensions,
  // Conteneurs flexibles structurant l'en-tête, la carte profil, l'avatar, les badges et le pied de tiroir
  View,
} from 'react-native';
// Gestion des zones de sécurité (encoche du haut, barre d'accueil iOS/Android) : ajoute un padding sûr en haut et en bas du ScrollView
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Tokens visuels du thème Masrouf : fournit `colors.forest` (fond du tiroir/voile), `colors.mint` (accents actifs/logo) et `colors.white` (textes)
import { colors } from '@/constants/theme';
// Contexte d'authentification : fournit `user` (nom affiché), `isAdmin`/`isChild` (avatar, badge et échelle UI) et `logout` (déconnexion)
import { useAuth } from '@/utils/auth';
// Internationalisation : `useTranslation` traduit les libellés (`t`), inverse le côté d'ouverture (`isRTL`) et lit `langue` ; `LANGUES_DISPONIBLES` reste disponible pour la configuration multilingue (rendue via LanguageSelector)
import { LANGUES_DISPONIBLES, useTranslation } from '@/utils/i18n';
// Contexte global du tiroir : lit `visible` pour animer l'ouverture/fermeture et appelle `close` lors d'un clic extérieur ou navigation
import { useDrawer } from './DrawerContext';
// Sélecteur de langue réutilisable : affiche la ligne « عربي / FR / ANG » en bas du tiroir (`variant="drawer"`)
import { LanguageSelector } from './LanguageSelector';

// ============================================================================
// INTERFACE DE CONFIGURATION DES LIENS DE NAVIGATION
// ============================================================================

/**
 * Interface décrivant un élément individuel cliquable dans le tiroir de navigation.
 */
export interface DrawerItem {
  // Libellé textuel affiché à l'utilisateur (ex: "Tableau de bord", "Utilisateurs")
  label: string;
  // Nom de l'icône vectorielle IonIcons associée (ex: "grid-outline", "people-outline")
  icon: keyof typeof Ionicons.glyphMap;
  // Chemin de redirection interne dans l'arborescence Expo Router (ex: "/(admin)/dashboard")
  href: string;
  // Badge numérique optionnel pour les notifications non lues ou compteurs
  badge?: number;
}

/**
 * 🎯 COMPOSANT : SideDrawer (`src/components/SideDrawer.tsx`)
 * 📌 Mission : Tiroir de navigation latéral coulissant pour Utilisateur standard, Enfant et mode hérité.
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Un voile sombre semi-transparent qui assombrit l'arrière-plan de l'application.
 *    - Le volet latéral vert forêt qui glisse avec fluidité depuis le bord (gauche en français/anglais, droite en arabe).
 *    - Le logo "MASROUF" avec une feuille vert menthe au sommet.
 *    - Le profil complet avec avatar dédié (étincelles pour l'enfant, profil pour l'utilisateur, bouclier pour le mode élevé), nom et badge de rôle stylisé.
 *    - Les boutons de menu fournis via `items` (7 rubriques pour Utilisateur/Enfant via `AppDrawer`) avec icônes distinctes et mise en surbrillance de la page active.
 *    - Le sélecteur de langue rapide pour basculer facilement en Arabe (RTL), Français ou Anglais.
 *    - Le bouton de déconnexion clair et sécurisé.
 *    - Défilement fluide au curseur (molette de souris, barre de défilement visible, touch/drag) adapté à toutes les tailles de téléphone.
 */
export function SideDrawer({ items, subtitle }: { items: DrawerItem[]; subtitle: string }) {
  // Contexte global pour savoir si le tiroir est ouvert ou fermé, et fonction de fermeture
  const { visible, close } = useDrawer();

  // Données de l'utilisateur connecté, indicateurs de rôle (`isAdmin`, `isChild`) et fonction de déconnexion
  const { user, logout, isAdmin, isChild } = useAuth();
  // Booléen consolidé identifiant un compte Enfant (via hook `isChild`, rôle `'child'` ou type de compte `'child'`)
  const isChildUser = isChild || user?.role === 'child' || user?.accountType === 'child';

  // Traduction et gestion de l'alignement RTL pour l'arabe
  const { t, isRTL, langue } = useTranslation();

  // Outils de navigation d'Expo Router
  const router = useRouter();
  const pathname = usePathname();

  // Marges de sécurité pour éviter l'encoche du haut et la barre du bas
  const insets = useSafeAreaInsets();

  // Dimensions dynamiques de l'écran : largeur et hauteur
  const { width, height } = useWindowDimensions();

  // Largeur adaptative du tiroir : proportionnelle (80%) avec bornes responsive (260px - 340px)
  // garantissant un affichage parfait sur les petits écrans (iPhone SE 320px), les grands téléphones (430px) et tablettes
  const drawerW = Math.min(Math.max(Math.round(width * 0.80), 260), 340);

  // Détection des écrans courts (hauteur < 750px comme iPhone SE / 8) et des écrans étroits (< 360px)
  const isShortScreen = height < 750;
  const isSmallScreen = width < 360;

  // Hauteur et espacement adaptatifs des boutons de menu selon le nombre d'éléments, le rôle et la hauteur d'écran
  // Pour l'utilisateur (!isAdmin), boutons légèrement plus hauts et plus espacés pour une lisibilité optimale
  const itemMinHeight = !isAdmin
    ? (isShortScreen ? 48 : 52)
    : (isShortScreen || items.length >= 8 ? 42 : 46);
  // Espacement vertical harmonieux entre les items
  const itemGap = !isAdmin
    ? (isShortScreen ? 7 : 9)
    : (isShortScreen || items.length >= 8 ? 6 : 8);
  // Marge supérieure séparant le bloc profil de la liste de navigation (réduite sur petit écran)
  const menuMarginTop = isShortScreen ? 14 : 20;

  // Position hors-champ : à gauche (-drawerW) pour LTR, à droite (+drawerW) pour RTL
  const hiddenX = isRTL ? drawerW : -drawerW;

  // Variables animées pour la translation horizontale (x) et le fondu sombre (fade)
  const x = useRef(new Animated.Value(hiddenX)).current;
  const fade = useRef(new Animated.Value(0)).current;
  // État de montage local : garde la modale montée pendant l'animation de sortie avant de la retirer du DOM/arbre natif
  const [mounted, setMounted] = useState(false);
  // Mémoire de visibilité précédente : distingue l'ouverture initiale d'un changement de `hiddenX` (basculer FR <-> AR) tiroir ouvert
  const wasVisible = useRef(false);

  /**
   * 🎬 Cycle d'animation du tiroir :
   * - À l'ouverture : fait glisser le tiroir en 200ms et assombrit l'arrière-plan.
   * - Si déjà ouvert lors d'un changement de langue : reste ouvert à x=0 de manière fluide sans clignotement.
   * - À la fermeture : fait glisser le tiroir en sens inverse puis démonte le composant.
   */
  useEffect(() => {
    // Variable indiquant l'activation du pilote natif (désactivé sur Web pour éviter les avertissements console)
    const useNativeDriver = Platform.OS !== 'web';

    if (visible) {
      if (!wasVisible.current) {
        // Ouverture initiale : glisse depuis le bord masqué
        wasVisible.current = true;
        setMounted(true);
        x.setValue(hiddenX);
        Animated.parallel([
          Animated.timing(x, { toValue: 0, duration: 200, useNativeDriver }),
          Animated.timing(fade, { toValue: 0.25, duration: 200, useNativeDriver }),
        ]).start();
      } else {
        // Déjà ouvert pendant le changement de langue en direct :
        // Maintien instantané et stable sans repli ni clignotement
        x.setValue(0);
        fade.setValue(0.25);
      }
    } else if (wasVisible.current) {
      // Fermeture du tiroir
      wasVisible.current = false;
      Animated.parallel([
        Animated.timing(x, { toValue: hiddenX, duration: 180, useNativeDriver }),
        Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver }),
      ]).start(() => setMounted(false));
    }
  }, [visible, hiddenX]);

  // Si le tiroir est fermé et non monté, aucun composant n'est rendu pour économiser la mémoire
  if (!mounted) return null;

  /** Action de navigation : ferme le tiroir puis redirige vers l'écran demandé */
  const go = (href: string) => {
    close();
    router.navigate(href as never);
  };

  /** Détecte si un lien du menu correspond à la page actuellement affichée pour la surligner */
  const active = (href: string) => {
    if (href === '/' || href === '/(tabs)') {
      return pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index';
    }
    const clean = href.replace('/(admin)/', '').replace('/(tabs)/', '');
    return pathname.includes(clean);
  };

  return (
    // Fenêtre modale transparente superposée plein écran (sans animation native car animée manuellement par `Animated`)
    <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { direction: 'ltr' }]}>
        {/* Voile sombre d'arrière-plan vert forêt (opacité 0 -> 0.25) : un clic dessus referme le tiroir */}
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.forest, opacity: fade }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close menu" />
        </Animated.View>

        {/* Panneau coulissant du tiroir : ancré à droite avec coins gauches arrondis en RTL (arabe), ou à gauche avec coins droits arrondis en LTR (FR/EN) */}
        <Animated.View
          style={[
            styles.drawer,
            isRTL
              ? {
                right: 0,
                left: undefined,
                borderTopLeftRadius: 24,
                borderBottomLeftRadius: 24,
                borderTopRightRadius: 0,
                borderBottomRightRadius: 0,
              }
              : {
                left: 0,
                right: undefined,
                borderTopRightRadius: 24,
                borderBottomRightRadius: 24,
                borderTopLeftRadius: 0,
                borderBottomLeftRadius: 0,
              },
            {
              width: drawerW,
              transform: [{ translateX: x }],
            },
          ]}
        >
          {/* Défilement avec barre de défilement visible et déplaçable au curseur (souris, molette, touch) et marges SafeArea haut/bas */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: Math.max(insets.top + (isShortScreen ? 12 : 16), 20),
                paddingBottom: Math.max(insets.bottom + (isShortScreen ? 14 : 20), 24),
              },
            ]}
            showsVerticalScrollIndicator={true}
            persistentScrollbar={true}
            bounces={true}
            keyboardShouldPersistTaps="handled"
          >
            <View>
              {/* En-tête : Titre de l'application et logo feuille (taille de police 26px pour l'utilisateur) */}
              <View style={[styles.brandRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {/* Titre textuel de l'application */}
                <Text style={[styles.brand, !isAdmin && styles.userBrand]}>{t('nom_app')}</Text>
                {/* Logo officiel Masrouf vectoriel en variante menthe */}
                <MasroufLogo size={!isAdmin ? 28 : 24} variant="mint" />
              </View>

              {/* Profil : Avatar (bouclier pour admin), nom complet et badge de rôle clairement affiché */}
              <View
                style={[
                  styles.profile,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  isShortScreen && { marginTop: 12 },
                ]}
              >
                {/* Cadre circulaire de l'avatar avec dimension confortable pour l'utilisateur et icône adaptée au rôle */}
                <View
                  style={[
                    styles.avatarWrapper,
                    isAdmin ? styles.adminAvatarWrapper : styles.userAvatarWrapper,
                  ]}
                >
                  {/* Icône d'avatar menthe : bouclier si mode élevé, étincelles si compte enfant, silhouette si utilisateur standard */}
                  <Ionicons
                    name={isAdmin ? 'shield-checkmark' : (isChildUser ? 'sparkles' : 'person-circle')}
                    size={isAdmin ? 24 : 36}
                    color={colors.mint}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {/* Nom d'utilisateur (avec repli traduit selon le rôle si absent, police rehaussée à 18px pour l'utilisateur régulier) */}
                  <Text
                    style={[
                      styles.name,
                      !isAdmin && styles.userName,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {user?.name || (isAdmin ? t('administrateur') : (isChildUser ? (t('compte_enfant') || 'Compte Enfant') : t('compte_personnel')))}
                  </Text>
                  {/* Badge de rôle aligné à gauche (LTR) ou à droite (RTL) : affiche « Compte Enfant » pour un enfant ou `subtitle` sinon */}
                  <View
                    style={[
                      styles.roleBadge,
                      !isAdmin && styles.userRoleBadge,
                      { alignSelf: isRTL ? 'flex-end' : 'flex-start' },
                      isAdmin && styles.adminRoleBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBadgeText,
                        !isAdmin && styles.userRoleBadgeText,
                        isAdmin && styles.adminRoleBadgeText,
                      ]}
                      numberOfLines={1}
                    >
                      {isChildUser ? (t('compte_enfant') || 'Compte Enfant') : subtitle}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Liste verticale de tous les boutons de navigation avec mise en surbrillance de l'écran courant */}
              <View style={{ gap: itemGap, marginTop: menuMarginTop }}>
                {items.map((it) => {
                  const on = active(it.href);
                  return (
                    <Pressable
                      key={it.href}
                      onPress={() => go(it.href)}
                      style={[
                        styles.item,
                        {
                          flexDirection: isRTL ? 'row-reverse' : 'row',
                          minHeight: itemMinHeight,
                        },
                        on && [
                          styles.itemActive,
                          {
                            borderLeftWidth: !isRTL ? 4 : 0,
                            borderRightWidth: isRTL ? 4 : 0,
                          },
                        ],
                      ]}
                      accessibilityRole="button"
                    >
                      {/* Icône de la rubrique : vert menthe plein si active, blanc à 85% d'opacité sinon */}
                      <Ionicons
                        name={it.icon}
                        size={!isAdmin ? (isShortScreen ? 22 : 24) : (isShortScreen ? 20 : 22)}
                        color={on ? colors.mint : colors.white}
                        style={{ opacity: on ? 1 : 0.85 }}
                      />
                      {/* Libellé du menu : police adaptative à la largeur d'écran et mise en gras sur la page active */}
                      <Text
                        style={[
                          styles.itemText,
                          !isAdmin && styles.userItemText,
                          {
                            fontSize: !isAdmin
                              ? (isSmallScreen ? 15 : 16.5)
                              : (isSmallScreen ? 14 : 15.5),
                          },
                          on && styles.itemTextActive,
                          { textAlign: isRTL ? 'right' : 'left' },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {it.label}
                      </Text>
                      {/* Pastille numérique optionnelle (ex: compteur de notifications non lues), inversée en menthe/forêt si la ligne est active */}
                      {it.badge !== undefined && it.badge > 0 && (
                        <View style={[styles.countBadge, on && styles.countBadgeActive]}>
                          <Text style={[styles.countBadgeText, on && styles.countBadgeTextActive]}>
                            {it.badge}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Pied du tiroir : Sélecteur de langue et déconnexion */}
            <View style={[styles.footer, isShortScreen && { marginTop: 14, paddingTop: 8 }]}>
              {/* Titre du sélecteur rapide de langue (12.5px pour l'utilisateur, aligné selon LTR/RTL) */}
              <Text
                style={[
                  styles.langLabel,
                  !isAdmin && styles.userLangLabel,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('langue_label')}
              </Text>
              {/* Sélecteur de langue en mode compact « عربي / FR / ANG » adapté au tiroir utilisateur */}
              <LanguageSelector variant="drawer" isUserDrawer={!isAdmin} />

              {/* Bouton de déconnexion stylisé en rouge corail translucide : ferme le tiroir puis réinitialise la session */}
              <Pressable
                onPress={() => {
                  close();
                  logout();
                }}
                style={[
                  styles.logout,
                  !isAdmin && styles.userLogout,
                  {
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    minHeight: !isAdmin ? (isShortScreen ? 42 : 46) : (isShortScreen ? 38 : 42),
                    marginTop: isShortScreen ? 10 : 14,
                  },
                ]}
                accessibilityRole="button"
              >
                {/* Icône de déconnexion retournée horizontalement (effet miroir) en mode arabe RTL */}
                <Ionicons
                  name="log-out-outline"
                  size={!isAdmin ? 22 : 20}
                  color={colors.white}
                  style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
                />
                {/* Libellé de déconnexion (16px pour l'utilisateur vs 14.5px admin) */}
                <Text style={[styles.logoutText, !isAdmin && styles.userLogoutText]}>
                  {t('se_deconnecter')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Styles graphiques du tiroir, typographie et dimensions */
const styles = StyleSheet.create({
  // Panneau principal coulissant vert forêt (colors.forest = #112B28) occupant toute la hauteur d'écran
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.forest,
    overflow: 'hidden',
  },
  // Zone de défilement vertical avec support natif et curseur de souris pour le Web
  scrollView: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web'
      ? {
          overflowY: 'auto' as never,
          scrollbarWidth: 'thin' as never,
        }
      : {}),
  },
  // Conteneur interne extensible garantissant la séparation entre en-tête et pied
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  // Ligne de marque au sommet associant le titre "MASROUF" et la feuille verte
  brandRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  // Typographie du logo Masrouf (25px en standard, 26px pour l'utilisateur)
  brand: { color: colors.white, fontSize: 25, fontWeight: '700' },
  // Bloc profil regroupant l'avatar, le nom complet et le badge de rôle
  profile: {
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    paddingHorizontal: 4,
  },
  // Cadre circulaire entourant l'avatar avec fond vert menthe translucide
  avatarWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(217, 240, 228, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Cadre d'avatar renforcé (mode administrateur hérité / mise en valeur)
  adminAvatarWrapper: {
    backgroundColor: 'rgba(217, 240, 228, 0.22)',
    borderWidth: 1,
    borderColor: colors.mint,
  },
  // Nom de l'utilisateur connecté affiché en blanc bold
  name: { color: colors.white, fontSize: 17, fontWeight: '600' },
  // Badge rectangulaire stylisé sous le nom indiquant le rôle (Personnel ou Enfant)
  roleBadge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(217, 240, 228, 0.12)',
  },
  // Variante renforcée du badge pour le mode élevé (historiquement nommé adminRoleBadge)
  adminRoleBadge: {
    backgroundColor: 'rgba(217, 240, 228, 0.24)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(217, 240, 228, 0.4)',
  },
  // Typographie du badge de rôle en vert menthe
  roleBadgeText: {
    color: colors.mint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  // Texte blanc renforcé pour le badge élevé (historiquement nommé adminRoleBadgeText)
  adminRoleBadgeText: {
    color: colors.white,
    fontWeight: '700',
  },
  // Bouton de menu individuel avec espacement tactile confortable et coins arrondis
  item: {
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  // État actif du bouton de menu : fond translucide et liseré vertical menthe
  itemActive: {
    backgroundColor: 'rgba(217, 240, 228, 0.20)',
    borderLeftColor: colors.mint,
    borderRightColor: colors.mint,
  },
  // Libellé textuel de menu (15.5px admin, rehaussé à 16.5px pour l'utilisateur)
  itemText: { color: colors.white, fontSize: 15.5, flex: 1, minWidth: 0 },
  // Mise en gras blanc de la rubrique actuellement consultée
  itemTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  // Pastille numérique badge pour les notifications et alertes
  countBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  // Fond vert menthe plein sur la pastille lorsque l'entrée de menu correspondante est active
  countBadgeActive: {
    backgroundColor: colors.mint,
  },
  // Chiffre blanc gras affiché dans la pastille numérique
  countBadgeText: {
    color: colors.white,
    fontSize: 11.5,
    fontWeight: '700',
  },
  // Chiffre vert forêt contrasté sur fond vert menthe lorsque la rubrique est active
  countBadgeTextActive: {
    color: colors.forest,
  },
  // Pied du tiroir séparé par un trait fin regroupant langue et déconnexion
  footer: {
    marginTop: 18,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(217, 240, 228, 0.25)',
  },
  // Titre informatif au-dessus des boutons de sélection de langue
  langLabel: {
    color: colors.mint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    paddingHorizontal: 4,
  },
  // Bouton de déconnexion stylisé en rouge corail translucide d'avertissement
  logout: {
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(220, 119, 112, 0.16)',
  },
  // Libellé de déconnexion en blanc bold (16px pour l'utilisateur)
  logoutText: { color: colors.white, fontSize: 15.5, fontWeight: '600' },
  // Typographie, espacements et arrondis optimisés spécifiquement pour le tiroir utilisateur
  userBrand: { fontSize: 26, fontWeight: '800' },
  // Cadre d'avatar élargi à 48px pour le profil utilisateur
  userAvatarWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(217, 240, 228, 0.16)',
  },
  // Nom d'utilisateur rehaussé à 18px pour une lisibilité optimale
  userName: { fontSize: 18, fontWeight: '700' },
  // Badge de rôle avec marges ajustées pour le profil utilisateur
  userRoleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  // Texte de rôle rehaussé à 12.5px pour l'utilisateur
  userRoleBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  // Police de menu rehaussée à 16.5px pour l'utilisateur
  userItemText: {
    fontSize: 16.5,
    fontWeight: '500',
  },
  // Titre de sélecteur de langue rehaussé à 12.5px pour l'utilisateur
  userLangLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  // Bouton de déconnexion utilisateur avec dimensions généreuses
  userLogout: {
    paddingVertical: 10,
    borderRadius: 12,
  },
  // Texte de déconnexion utilisateur rehaussé à 16px
  userLogoutText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
