/**
 * FICHIER : src/components/AdminDrawer.tsx
 * IDENTIFIANT : COMPOSANT-PARENT-DRAWER
 * RÔLE : Menu tiroir latéral dédié exclusivement au profil Parent (compte famille)
 *
 * MISSION DU FICHIER :
 * Fournir un tiroir latéral animé et autonome réservé au rôle Parent/Administrateur familial,
 * lui permettant de naviguer rapidement vers les écrans de gestion familiale et personnelle,
 * de changer de langue et de se déconnecter.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Monté globalement dans la mise en page racine pour les comptes parents, il centralise
 * l'accès aux 7 espaces clés du parent sans encombrer la barre d'onglets inférieure.
 *
 * DESCRIPTION DE LA FONCTION :
 * Affiche le tiroir latéral unifié du Parent avec 7 rubriques de navigation :
 * 1. Accueil (`/(tabs)`)
 * 2. Mes enfants (`/(admin)/enfants`, avec pastille du nombre d'enfants rattachés)
 * 3. Produits (`/(tabs)/produits`)
 * 4. Calendrier (`/(tabs)/calendrier`)
 * 5. Budgets & Analyses (`/(admin)/budget-analyses`)
 * 6. Notifications (`/notifications`)
 * 7. Réglages (`/(tabs)/reglages`)
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL) :
 * - Un voile semi-transparent vert forêt assombrissant le reste de l'écran (ferme le tiroir au clic).
 * - Un panneau latéral coulissant vert forêt (`colors.forest`) aux coins arrondis côté intérieur
 *   (à gauche en LTR, à droite en RTL arabe) contenant :
 *   1. L'en-tête de marque : nom « Masrouf » + logo vectoriel `MasroufLogo` vert menthe.
 *   2. Une carte profil translucide : cercle d'avatar vert menthe avec icône `person`, nom du parent,
 *      adresse e-mail et pastille « Compte Parent ».
 *   3. La liste des 7 boutons de menu (fond vert menthe + texte vert forêt pour la page active,
 *      fond transparent + texte blanc sinon, et pastille numérique sur « Mes enfants » si > 0).
 *   4. Un pied de page avec le sélecteur de langue sombre (`LanguageSelector`) et le bouton
 *      rouge corail « Déconnexion ».
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useEffect`, `useRef`, `useState`) : gestion du montage différé et des références d'animation.
 * - `react-native` (`Animated`, `Modal`, `Platform`, `Pressable`, `ScrollView`, `StyleSheet`, `Text`,
 *   `TouchableOpacity`, `useWindowDimensions`, `View`) : fenêtre modale plein écran, animation de
 *   glissement/fondu, défilement vertical et boutons tactiles.
 * - `@expo/vector-icons` (`Ionicons`) : icônes du profil, des 7 rubriques et du bouton de déconnexion.
 * - `expo-router` (`usePathname`, `useRouter`) : surlignage de la route active et navigation.
 * - `react-native-safe-area-context` (`useSafeAreaInsets`) : marges sûres haut/bas (encoche, barre système).
 * - `@/components/MasroufLogo`, `./LanguageSelector`, `./DrawerContext` : logo, sélecteur de langue et état du tiroir.
 * - `@/state/store`, `@/utils/auth`, `@/utils/i18n`, `@/constants/theme` : données enfants, session parent, traduction/RTL et palette.
 */

// Importation des icônes vectorielles Ionicons : affiche l'avatar utilisateur, les 7 icônes de menu et l'icône de sortie
import { Ionicons } from '@expo/vector-icons';
// Logo officiel Masrouf vectoriel botanique : affiche la feuille/emblème en variante vert menthe en haut du tiroir
import { MasroufLogo } from '@/components/MasroufLogo';
// Importation des hooks de navigation d'Expo Router : `usePathname` aide à surligner la page active, `useRouter` déclenche le changement d'écran
import { usePathname, useRouter } from 'expo-router';
// Importation de React et des hooks : gèrent l'état de montage (`useState`), les valeurs animées persistantes (`useRef`) et la synchronisation d'ouverture (`useEffect`)
import React, { useEffect, useRef, useState } from 'react';
// Importation des composants graphiques et utilitaires de React Native
import {
  // Pilote les transitions fluides de glissement latéral (`x`) et d'opacité du fond (`fade`)
  Animated,
  // Affiche le tiroir au-dessus de toute l'application dans une fenêtre superposée transparente
  Modal,
  // Détecte le web vs mobile pour activer `useNativeDriver` sur iOS/Android
  Platform,
  // Rend le voile semi-transparent d'arrière-plan cliquable pour refermer le tiroir
  Pressable,
  // Permet de faire défiler verticalement le menu sur les petits smartphones
  ScrollView,
  // Crée la feuille de styles native et fournit `StyleSheet.absoluteFill`
  StyleSheet,
  // Affiche le nom de la marque, le profil parent, les libellés du menu et le texte de déconnexion
  Text,
  // Boutons tactiles avec retour visuel d'opacité pour chaque rubrique et le bouton Déconnexion
  TouchableOpacity,
  // Lit la largeur d'écran afin de dimensionner le tiroir à ~82% (borné entre 270 et 340 px)
  useWindowDimensions,
  // Conteneurs de mise en page pour l'en-tête, la carte profil, le séparateur et les badges
  View,
} from 'react-native';
// Importation du gestionnaire de marges de sécurité écran : protège le haut et le bas du tiroir contre l'encoche et la barre système
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Importation de la charte graphique : fournit les couleurs (`forest`, `mint`, `white`, `coral`), rayons, espacements et typographie
import { colors, radius, space, type } from '@/constants/theme';
// Importation du magasin de données global : aide à lire `db.users` pour compter le nombre d'enfants affichés en pastille
import { useStore } from '@/state/store';
// Importation du hook d'authentification : fournit les infos du parent affiché (`user`) et l'action `logout`
import { useAuth } from '@/utils/auth';
// Importation du système de traduction trilingue : traduit tous les textes (`t`) et inverse le côté d'ouverture en arabe (`isRTL`)
import { useTranslation } from '@/utils/i18n';
// Importation du contexte de contrôle du tiroir : fournit `visible` (ouvert/fermé) et `close()`
import { useDrawer } from './DrawerContext';
// Importation du sélecteur de langue universel : affiche en pied de tiroir les 3 boutons FR / EN / AR sur fond sombre
import { LanguageSelector } from './LanguageSelector';

/**
 * MISSION DU COMPOSANT : AdminDrawer
 * Affiche le tiroir de navigation latéral réservé au rôle Parent.
 */
export function AdminDrawer() {
  // Récupération de l'état d'ouverture et de fermeture du tiroir
  const { visible, close } = useDrawer();
  // Récupération des informations du parent connecté et de la méthode de déconnexion
  const { user, logout } = useAuth();
  // Accès aux données globales en mémoire
  const { db } = useStore();
  // Fonctions de traduction et direction d'affichage droite-à-gauche
  const { t, isRTL } = useTranslation();
  // Outil de redirection de page
  const router = useRouter();
  // Récupération de l'adresse de la page actuelle
  const pathname = usePathname();
  // Marges de sécurité pour éviter l'encoche et la barre inférieure
  const insets = useSafeAreaInsets();
  // Récupération de la largeur et hauteur de l'écran du smartphone
  const { width } = useWindowDimensions();

  // Calcul de la largeur optimale du tiroir (environ 82% de l'écran)
  const drawerW = Math.min(Math.max(Math.round(width * 0.82), 270), 340);
  // Position horizontale de masquage adaptée au sens RTL ou LTR
  const hiddenX = isRTL ? drawerW : -drawerW;

  // Valeur animée de translation horizontale du tiroir
  const x = useRef(new Animated.Value(hiddenX)).current;
  // Valeur animée d'opacité du voile d'arrière-plan
  const fade = useRef(new Animated.Value(0)).current;
  // État local indiquant si le composant est monté dans l'arbre d'affichage
  const [mounted, setMounted] = useState(false);
  // Référence mémorisant l'état de visibilité précédent
  const wasVisible = useRef(false);

  // Effet d'animation à l'ouverture ou fermeture du tiroir
  useEffect(() => {
    // Activation du pilote natif sur mobile pour une fluidité maximale
    const useNativeDriver = Platform.OS !== 'web';
    // Si le tiroir doit s'afficher
    if (visible) {
      // Si le tiroir n'était pas encore visible
      if (!wasVisible.current) {
        // Enregistre que le tiroir est visible
        wasVisible.current = true;
        // Monte le modal à l'écran
        setMounted(true);
        // Positionne le panneau hors de l'écran
        x.setValue(hiddenX);
        // Lance les animations de glissement et de fondu en parallèle
        Animated.parallel([
          Animated.timing(x, { toValue: 0, duration: 200, useNativeDriver }),
          Animated.timing(fade, { toValue: 0.3, duration: 200, useNativeDriver }),
        ]).start();
      } else {
        // Maintient la position ouverte
        x.setValue(0);
        fade.setValue(0.3);
      }
    } else if (wasVisible.current) {
      // Enregistre que le tiroir se ferme
      wasVisible.current = false;
      // Lance l'animation de sortie
      Animated.parallel([
        Animated.timing(x, { toValue: hiddenX, duration: 180, useNativeDriver }),
        Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver }),
      ]).start(() => setMounted(false));
    }
  }, [visible, hiddenX, fade, x]);

  // Si le tiroir est fermé et démonté, rien n'est affiché
  if (!mounted) return null;

  // Récupération de la liste des enfants rattachés au parent
  const childrenList = db.users.filter(
    (u) => u.role === 'child' && (u.parentId === user?.id || u.familyId === user?.familyId)
  );

  // Fonction de navigation vers une route interne
  const navigateTo = (href: string) => {
    // Ferme le tiroir
    close();
    // Navigue vers la destination
    router.navigate(href as never);
  };

  // Fonction de vérification si un lien est actuellement actif à l'écran
  const isActive = (href: string) => {
    // Cas particulier de la page d'accueil
    if (href === '/(tabs)') {
      return pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index';
    }
    // Vérification par préfixe d'URL
    return pathname.startsWith(href);
  };

  // Les rubriques officielles du tiroir Parent (saisie_rapide supprimée conformément aux consignes)
  const menuItems: Array<{
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
    badge?: number;
  }> = [
      // 1. Accueil
      { label: t('accueil'), icon: 'home-outline', href: '/(tabs)' },
      // 2. Enfants
      { label: t('enfants'), icon: 'people-outline', href: '/(admin)/enfants', badge: childrenList.length },
      // 3. Produits
      { label: t('produits'), icon: 'bag-outline', href: '/(tabs)/produits' },
      // 4. Calendrier & Historique
      { label: t('calendrier_historique') || 'Calendrier & Historique', icon: 'calendar-outline', href: '/(tabs)/calendrier' },
      // 5. Budgets & Analyses
      { label: t('budgets_analyses'), icon: 'pie-chart-outline', href: '/(admin)/budget-analyses' },
      // 6. Notifications
      { label: t('notifications'), icon: 'notifications-outline', href: '/notifications' },
      // 7. Réglages
      { label: t('reglages'), icon: 'settings-outline', href: '/(tabs)/reglages' },
    ];

  return (
    // Modal plein écran transparent pour contenir le tiroir
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View style={[StyleSheet.absoluteFill, { direction: 'ltr' }]}>
        {/* Voile sombre transparent fermant le tiroir au clic */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.forest, opacity: fade },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>

        {/* Panneau coulissant vert forêt */}
        <Animated.View
          style={[
            styles.drawer,
            isRTL
              ? {
                right: 0,
                left: undefined,
                borderTopLeftRadius: radius.hero,
                borderBottomLeftRadius: radius.hero,
                borderTopRightRadius: 0,
                borderBottomRightRadius: 0,
              }
              : {
                left: 0,
                right: undefined,
                borderTopRightRadius: radius.hero,
                borderBottomRightRadius: radius.hero,
                borderTopLeftRadius: 0,
                borderBottomLeftRadius: 0,
              },
            {
              width: drawerW,
              transform: [{ translateX: x }],
            },
          ]}
        >
          {/* Défilement vertical pour assurer la compatibilité sur tous les écrans */}
          <ScrollView
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: Math.max(insets.top + 12, space.lg),
                paddingBottom: Math.max(insets.bottom + 16, space.xl),
              },
            ]}
          >
            {/* Logo officiel Masrouf */}
            <View
              style={[
                styles.brandRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {/* Titre textuel de la marque */}
              <Text style={styles.brandTitle}>{t('nom_app')}</Text>
              {/* Logo officiel Masrouf vectoriel en variante menthe */}
              <MasroufLogo size={26} variant="mint" />
            </View>

            {/* En-tête profil du Parent : carte translucide avec avatar, nom, e-mail et badge « Compte Parent » */}
            <View
              style={[
                styles.profileBox,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {/* Pastille circulaire vert menthe contenant l'icône silhouette */}
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={24} color={colors.forest} />
              </View>

              {/* Colonne d'identité du parent connecté */}
              <View style={{ flex: 1, minWidth: 0, marginHorizontal: space.sm }}>
                {/* Nom complet du parent (ou 'Parent' par défaut) sur une ligne */}
                <Text
                  style={[styles.userName, { textAlign: isRTL ? 'right' : 'left' }]}
                  numberOfLines={1}
                >
                  {user?.name || 'Parent'}
                </Text>

                {/* Adresse e-mail du compte parent en blanc atténué */}
                <Text
                  style={[styles.userEmail, { textAlign: isRTL ? 'right' : 'left' }]}
                  numberOfLines={1}
                >
                  {user?.email}
                </Text>

                {/* Badge de rôle Parent unique */}
                <View
                  style={[
                    styles.roleBadge,
                    { alignSelf: isRTL ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  <Text style={styles.roleBadgeText}>
                    {t('famille_administrateur') || 'Compte Parent'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Séparateur fin horizontal entre la carte profil et la liste des rubriques */}
            <View style={styles.divider} />

            {/* Liste unique des 7 rubriques du Parent */}
            <View style={styles.menuGroup}>
              {menuItems.map((item, index) => {
                // Indique si la route courante correspond à cette rubrique pour la surligner en vert menthe
                const active = isActive(item.href);
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.menuItem,
                      active && styles.menuItemActive,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                    onPress={() => navigateTo(item.href)}
                    activeOpacity={0.7}
                  >
                    {/* Icône vectorielle de la rubrique (vert forêt si active, blanche sinon) */}
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={active ? colors.forest : colors.white}
                    />
                    {/* Libellé traduit de la rubrique */}
                    <Text
                      style={[
                        styles.menuItemText,
                        active && styles.menuItemTextActive,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {/* Pastille numérique optionnelle (affichée sur « Mes enfants » si au moins 1 enfant est rattaché) */}
                    {item.badge !== undefined && item.badge > 0 && (
                      <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{item.badge}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Pied du tiroir : Sélecteur de langue et Déconnexion */}
            <View style={styles.footerWrap}>
              {/* Sélecteur trilingue FR / EN / AR adapté au fond sombre du tiroir */}
              <LanguageSelector dark />

              {/* Bouton rouge corail fermant le tiroir puis déconnectant la session */}
              <TouchableOpacity
                style={[
                  styles.logoutBtn,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
                onPress={() => {
                  close();
                  logout();
                }}
                activeOpacity={0.8}
              >
                {/* Icône de sortie rouge corail retournée en miroir en arabe RTL */}
                <Ionicons
                  name="log-out-outline"
                  size={20}
                  color={colors.coral}
                  style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
                />
                {/* Libellé traduit « Déconnexion » en rouge corail */}
                <Text style={styles.logoutText}>{t('deconnexion')}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// Feuille de styles du tiroir Parent (couleurs vert forêt/menthe, ombres et espacements)
const styles = StyleSheet.create({
  // Panneau coulissant principal ancré verticalement en vert forêt avec ombre portée
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.forest,
    shadowColor: colors.forest,
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 20,
  },
  // Marge horizontale interne et extension verticale du ScrollView pour pousser le footer en bas
  scrollContent: {
    paddingHorizontal: space.lg,
    flexGrow: 1,
  },
  // Ligne de marque regroupant le nom Masrouf et le logo vectoriel
  brandRow: {
    alignItems: 'center',
    gap: space.sm,
    marginBottom: space.lg,
  },
  // Titre de l'application en blanc gras espacé
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 1,
  },
  // Encart translucide de présentation du compte parent
  profileBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radius.card,
    padding: space.md,
    marginBottom: space.md,
  },
  // Pastille circulaire vert menthe de 44px contenant l'icône avatar
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Nom affiché du parent en blanc gras
  userName: {
    fontSize: type.body.fontSize,
    fontWeight: '700',
    color: colors.white,
  },
  // E-mail du parent en blanc semi-transparent
  userEmail: {
    fontSize: type.label.fontSize,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  // Pilule d'identification du rôle « Compte Parent »
  roleBadge: {
    backgroundColor: 'rgba(217, 240, 228, 0.2)',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    marginTop: 4,
  },
  // Texte vert menthe miniature du badge rôle
  roleBadgeText: {
    color: colors.mint,
    fontSize: 10,
    fontWeight: '700',
  },
  // Ligne horizontale discrète de séparation
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: space.md,
  },
  // Conteneur vertical des 7 boutons de navigation occupant l'espace restant
  menuGroup: {
    gap: space.xs,
    flex: 1,
  },
  // Ligne cliquable d'une rubrique du menu
  menuItem: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
  // Surbrillance vert menthe appliquée à la rubrique correspondant à l'écran actif
  menuItemActive: {
    backgroundColor: colors.mint,
  },
  // Libellé blanc par défaut d'une rubrique
  menuItemText: {
    flex: 1,
    fontSize: type.body.fontSize,
    fontWeight: '600',
    color: colors.white,
  },
  // Libellé vert forêt gras lorsque la rubrique est active
  menuItemTextActive: {
    color: colors.forest,
    fontWeight: '700',
  },
  // Pastille numérique translucide (compteur d'enfants)
  countBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  // Chiffre blanc en gras à l'intérieur du badge compteur
  countBadgeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  // Zone inférieure regroupant le sélecteur de langue et la déconnexion
  footerWrap: {
    marginTop: space.xl,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    gap: space.md,
  },
  // Bouton de déconnexion aligné en ligne
  logoutBtn: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
  },
  // Texte rouge corail « Déconnexion »
  logoutText: {
    fontSize: type.body.fontSize,
    fontWeight: '600',
    color: colors.coral,
  },
});
