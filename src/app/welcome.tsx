/**
 * FICHIER : src/app/welcome.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-021-WELCOME
 * ÉCRAN : PARCOURS D'ACCUEIL COMPLET (Botanique -> 3 Slides -> Choix du Type de Compte)
 *
 * MISSION DU FICHIER :
 * Fournir la séquence d'accueil officielle, fluide et pédagogique de Masrouf :
 * 1. PHASE 1 ('welcome') : Écran d'accueil botanique minimaliste et apaisant (fond crème #FBFAF6,
 *    logo vectoriel SVG `MasroufLogo`, soulignement courbé SVG, vagues organiques `BotanicalBackground`,
 *    typographie élégante "Bienvenue sur / Welcome to / مرحبًا بك في Masrouf" et sélecteur de langue).
 * 2. PHASE 2 ('slides') : Déclenchée au clic sur 'Commencer'. Carrousel pédagogique de 3 slides
 *    présentant les piliers de Masrouf (Finances personnelles, Budgets et Organisation, Gestion familiale & Enfants).
 * 3. PHASE 3 ('select_type') : Choix du type de compte ('Compte Personnel' ou 'Compte Famille / Parent')
 *    orientant vers l'inscription personnalisée (`/inscription?type=personal` ou `/inscription?type=family`).
 * 4. ACCÈS DIRECT CONNEXION : Le lien 'Déjà un compte ? Se connecter' redirige immédiatement vers `/login`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il est la vitrine d'entrée publique pour tout utilisateur non connecté. Il présente la proposition
 * de valeur de Masrouf en 3 étapes progressives sans quitter la route `/welcome`, adapte immédiatement
 * l'interface en Français, Arabe (RTL) ou Anglais, et oriente le nouvel inscrit vers le bon rôle
 * (`user` individuel ou `parent` chef de famille).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Une navigation par étapes harmonieuse et sans rupture, respectant la charte graphique botanique
 * et le sens de lecture (RTL en Arabe, LTR en Français et Anglais) :
 * - En haut (permanent) : bouton retour circulaire blanc semi-transparent (Phases 2 & 3) et sélecteur de langue discret.
 * - Phase 1 : logo SVG animé en fondu/translation, titre de marque souligné d'une courbe verte SVG, bouton vert 'Commencer' et lien 'Se connecter'.
 * - Phase 2 : indicateur d'étape (`01 / 03`), bouton 'Passer', carte blanche ombrée avec bordure supérieure colorée, icône ronde pastel, 2 puces cochées et points de progression.
 * - Phase 3 : deux cartes tactiles détaillant 'Compte Personnel' (vert forêt) et 'Compte Famille' (bleu vedette avec ruban étoilé).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : flèches retour/suivant adaptées RTL, icônes des 3 slides, coches de validation, étoile du ruban famille et icônes de profils.
 * - `expo-router` (`useRouter`) : redirection vers `/login` ou navigation vers `/inscription` avec le paramètre `type`.
 * - `react` (`useEffect`, `useRef`, `useState`) : gestion de la phase active, de l'index du slide et de la séquence d'animation d'entrée.
 * - `react-native` (`Animated`, `ScrollView`, `StyleSheet`, `Text`, `TouchableOpacity`, `useWindowDimensions`, `View`) : animations natives, défilement adaptatif et mise en page responsive.
 * - `react-native-safe-area-context` (`useSafeAreaInsets`) : respect des zones sûres haut/bas (encoche et barre système).
 * - `expo-status-bar` (`StatusBar`) : icônes sombres (`dark`) lisibles sur le fond crème `#FBFAF6`.
 * - `react-native-svg` (`Svg`, `Path`) : dessin du trait de soulignement courbé vert clair sous le nom « Masrouf ».
 * - `BotanicalBackground`, `LanguageSelector`, `MasroufLogo` : décor organique de fond, sélecteur trilingue discret et logo vectoriel officiel.
 * - `Body`, `Button`, `Eyebrow`, `SectionTitle` : typographie normalisée et boutons principaux vert forêt.
 * - `colors`, `radius`, `useTranslation` : palette Masrouf et traductions dynamiques FR/AR/EN + RTL.
 */

// Icônes vectorielles Ionicons : affichent les flèches retour/avance (inversées en RTL), les icônes thématiques des 3 slides, les coches vertes/bleues, l'étoile du ruban et les pictogrammes des cartes compte
import { Ionicons } from '@expo/vector-icons';
// Hook Expo Router : aide à naviguer vers `/inscription?type=...` après choix du profil ou à remplacer l'écran par `/login`
import { useRouter } from 'expo-router';
// React core + hooks : `useState` gère la phase et le slide courant, `useRef` conserve les valeurs animées, `useEffect` lance l'animation d'entrée au montage
import React, { useEffect, useRef, useState } from 'react';
// Composants React Native : `Animated` anime l'apparition fluide du logo/texte/CTA, `ScrollView` rend les phases 2 et 3 défilables, `useWindowDimensions` adapte les tailles sur petits écrans (`isCompact`)
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
// Marges de sécurité matérielles : évite que la barre supérieure et les boutons du bas chevauchent l'encoche ou la barre de navigation système
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Barre de statut Expo : affiche l'heure et les icônes système en foncé (`style="dark"`) sur l'arrière-plan crème `#FBFAF6`
import { StatusBar } from 'expo-status-bar';
// Dessin vectoriel SVG : trace à l'écran la courbe décorative vert clair (`colors.lightGreen`) juste sous le titre « Masrouf » / « مصروف »
import Svg, { Path } from 'react-native-svg';
// Arrière-plan botanique : dessine les vagues organiques et filigranes végétaux derrière les 3 phases d'accueil
import { BotanicalBackground } from '@/components/BotanicalBackground';
// Sélecteur de langue : affiche en haut à droite/gauche une pilule discrète permettant de basculer entre AR (RTL), FR et EN
import { LanguageSelector } from '@/components/LanguageSelector';
// Logo officiel Masrouf (SVG) : affiche l'emblème vert botanique dimensionné dynamiquement (`logoSize`) au centre de la Phase 1
import { MasroufLogo } from '@/components/MasroufLogo';
// Composants UI atomiques : `Button` affiche les boutons pleins vert forêt, `Eyebrow`/`SectionTitle`/`Body` structurent les titres de la Phase 3
import { Body, Button, Eyebrow, SectionTitle } from '@/components/ui';
// Thème visuel Masrouf : fournit les couleurs officielles (`forest`, `mint`, `lightGreen`, `deepGreen`, `white`, `gray`) et rayons d'arrondi
import { colors, radius } from '@/constants/theme';
// Hook d'internationalisation : traduit tous les libellés (`t`), fournit la langue active (`langue`) et pilote l'inversion RTL (`isRTL`)
import { useTranslation } from '@/utils/i18n';

// Définition des 3 étapes séquentielles du parcours d'accueil sur la même route `/welcome`
type Phase = 'welcome' | 'slides' | 'select_type';

/**
 * MISSION DU COMPOSANT : WelcomeScreen
 * Composant racine du parcours de bienvenue et de sélection de profil.
 * CE QU'IL FAIT :
 * Gère la transition d'étapes entre l'accueil botanique, les 3 slides de présentation
 * et la sélection finale du type de compte sans quitter l'écran.
 * CE QU'IL AFFICHE :
 * L'écran botanique avec animations douces, puis le carrousel explicatif, puis les cartes de choix de compte.
 */
export default function WelcomeScreen() {
  // Hook de navigation Expo Router utilisé pour basculer vers `/inscription` ou `/login`
  const router = useRouter();
  // Traduction (`t`), direction d'affichage (`isRTL`) et code langue actif (`langue` : 'fr' | 'ar' | 'en')
  const { t, isRTL, langue } = useTranslation();
  // Marges matérielles haut/bas de l'appareil (encoche et barre de gestes)
  const insets = useSafeAreaInsets();
  // Dimensions dynamiques de la fenêtre pour adapter la taille du logo, du titre et du soulignement SVG
  const { width, height } = useWindowDimensions();

  // Détection des smartphones compacts (< 700px de haut ou < 360px de large) pour réduire légèrement le logo et le titre
  const isCompact = height < 700 || width < 360;

  // Phase affichée à l'écran : 'welcome' (Phase 1), 'slides' (Phase 2) ou 'select_type' (Phase 3)
  const [phase, setPhase] = useState<Phase>('welcome');
  // Index du slide actuellement visible dans la Phase 2 (0 = Suivi dépenses, 1 = Budgets, 2 = Famille)
  const [activeSlide, setActiveSlide] = useState<number>(0);

  // Valeurs animées du logo SVG (apparition de 0 à 1 et montée de +18px vers 0px)
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoTranslateY = useRef(new Animated.Value(18)).current;

  // Valeurs animées du bloc titre + soulignement SVG (apparition de 0 à 1 et montée de +14px vers 0px)
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(14)).current;

  // Valeur animée des boutons d'action en bas de la Phase 1 (apparition douce en fondu)
  const ctaOpacity = useRef(new Animated.Value(0)).current;

  // Effet déclenché une seule fois au montage : orchestre l'entrée en 2 temps de la Phase 1 (logo d'abord sur 550ms, puis textes et boutons sur 400ms)
  useEffect(() => {
    Animated.sequence([
      // Temps 1 : le logo SVG Masrouf apparaît en fondu tout en glissant doucement vers le haut
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: 550,
          useNativeDriver: true,
        }),
      ]),
      // Temps 2 : le texte d'accueil, le soulignement SVG et les boutons du bas apparaissent simultanément
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(ctaOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  // Données des 3 diapositives pédagogiques de la Phase 2 : chaque slide possède sa couleur d'accent, son cercle pastel, son titre/description traduits et 2 points clés bilingues/trilingues
  const slides = [
    {
      icon: 'wallet-outline' as const,
      color: colors.forest,
      bg: '#EAF7F0',
      title: t('slide1_titre'),
      desc: t('slide1_desc'),
      bullet1: isRTL ? 'تتبع مشتريات البقالة والأسعار الفردية' : 'Suivi des achats d’épicerie et prix unitaires',
      bullet2: isRTL ? 'إدارة النفقات الثابتة والاشتراكات' : 'Gestion des dépenses fixes et abonnements',
    },
    {
      icon: 'pie-chart-outline' as const,
      color: colors.mint,
      bg: '#E8F5E9',
      title: t('slide2_titre'),
      desc: t('slide2_desc'),
      bullet1: isRTL ? 'تخصيص الميزانيات الشهرية حسب الفئات' : 'Enveloppes budgétaires mensuelles',
      bullet2: isRTL ? 'تنبيهات فورية لتفادي تجاوز الميزانية' : 'Alertes visuelles de dépassement et économies',
    },
    {
      icon: 'people-outline' as const,
      color: '#1E88E5',
      bg: '#E3F2FD',
      title: t('slide3_titre'),
      desc: t('slide3_desc'),
      bullet1: isRTL ? 'إنشاء حسابات مستقلة للأبناء بكلمات سر مؤقتة' : 'Création de comptes enfants avec accès sécurisé',
      bullet2: isRTL ? 'ميزانية عائلية مركزية ومصروف جيب للأطفال' : 'Budget familial centralisé & argent de poche des enfants',
    },
  ];

  /**
   * MISSION DE LA FONCTION : handleNextSlide
   * RÔLE : Avance d'un slide dans le carrousel de la Phase 2, ou passe à la Phase 3 (`select_type`) après le 3e slide.
   * CE QU'ELLE MET À JOUR À L'ÉCRAN : Actualise la carte affichée et les points de progression, puis révèle les 2 cartes de choix de compte.
   */
  const handleNextSlide = () => {
    if (activeSlide < slides.length - 1) {
      setActiveSlide(activeSlide + 1);
    } else {
      setPhase('select_type');
    }
  };

  /**
   * MISSION DE LA FONCTION : handleSkip
   * RÔLE : Permet de sauter les diapositives restantes au clic sur « Passer ».
   * CE QU'ELLE MET À L'ÉCRAN : Bascule immédiatement vers la Phase 3 (`select_type`).
   */
  const handleSkip = () => {
    setPhase('select_type');
  };

  /**
   * MISSION DE LA FONCTION : handleSelectAccount
   * RÔLE : Ouvre le formulaire d'inscription en pré-sélectionnant le type choisi (`personal` -> Utilisateur individuel ou `family` -> Parent).
   * CE QU'ELLE DÉCLENCHE : Navigation vers `/inscription?type=...`.
   */
  const handleSelectAccount = (type: 'personal' | 'family') => {
    router.push({
      pathname: '/inscription',
      params: { type },
    } as never);
  };

  /**
   * MISSION DE LA FONCTION : handleBack
   * RÔLE : Gère le retour arrière progressif à l'intérieur des 3 phases de `/welcome` via la flèche en haut de l'écran.
   * CE QU'ELLE MET À L'ÉCRAN : `select_type` revient aux `slides`, `slides` recule d'une diapositive ou revient à l'accueil botanique `welcome`.
   */
  const handleBack = () => {
    if (phase === 'select_type') {
      setPhase('slides');
    } else if (phase === 'slides') {
      if (activeSlide > 0) {
        setActiveSlide(activeSlide - 1);
      } else {
        setPhase('welcome');
      }
    }
  };

  // Préfixe d'accueil affiché au-dessus du nom de la marque en Phase 1 selon la langue sélectionnée
  const welcomePrefix =
    langue === 'ar'
      ? 'مرحبًا بك في'
      : langue === 'en'
      ? 'Welcome to'
      : 'Bienvenue sur';

  // Nom de la marque affiché en grand et en gras (calligraphie arabe « مصروف » ou latin « Masrouf »)
  const brandName = langue === 'ar' ? 'مصروف' : 'Masrouf';

  // Dimension responsive du logo SVG Masrouf (76px compact, 104px tablette/grand écran, 88px mobile standard)
  const logoSize = isCompact ? 76 : width > 480 ? 104 : 88;
  // Largeur responsive du trait de soulignement courbé SVG (130px sur écran compact, 160px standard)
  const underlineWidth = isCompact ? 130 : 160;

  return (
    // Conteneur racine plein écran sur fond crème chaud (#FBFAF6)
    <View style={styles.rootContainer}>
      {/* Barre de statut sombre pour contraster sur le fond clair */}
      <StatusBar style="dark" />

      {/* Décoration d'arrière-plan avec vagues organiques botaniques dessinées derrière tout le parcours */}
      <BotanicalBackground />

      {/* =========================================================================
          ZONE SUPÉRIEURE : Navigation et Sélecteur de langue (commun aux 3 phases)
          ========================================================================= */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top + 8, 20),
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        {/* Bouton retour circulaire blanc semi-transparent affiché uniquement en Phase 2 ('slides') et Phase 3 ('select_type') */}
        {phase !== 'welcome' ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('retour_liste')}
          >
            {/* Flèche orientée vers la gauche en LTR ou vers la droite en arabe RTL */}
            <Ionicons
              name={isRTL ? 'arrow-forward' : 'arrow-back'}
              size={22}
              color={colors.forest}
            />
          </TouchableOpacity>
        ) : (
          // Espaceur de 40px maintenant le sélecteur de langue aligné au bord opposé en Phase 1
          <View style={{ width: 40 }} />
        )}

        {/* Sélecteur de langue discret permettant de basculer à tout moment entre عربي / FR / EN */}
        <LanguageSelector variant="discreet" />
      </View>

      {/* =========================================================================
          PHASE 1 : ACCUEIL BOTANIQUE OFFICIEL (WELCOME BOTANICAL)
          ========================================================================= */}
      {phase === 'welcome' && (
        <View style={styles.welcomeContainer}>
          {/* ZONE CENTRALE : Logo vectoriel SVG Masrouf, typographie d'accueil et soulignement courbé SVG */}
          <View style={styles.centerContainer}>
            {/* Conteneur animé du logo SVG (fondu + remontée verticale) */}
            <Animated.View
              style={[
                styles.logoWrap,
                {
                  opacity: logoOpacity,
                  transform: [{ translateY: logoTranslateY }],
                },
              ]}
            >
              {/* Logo officiel Masrouf rendu en SVG avec variante verte par défaut */}
              <MasroufLogo size={logoSize} variant="default" />
            </Animated.View>

            {/* Conteneur animé de la typographie et du soulignement courbé SVG */}
            <Animated.View
              style={[
                styles.textWrap,
                {
                  opacity: textOpacity,
                  transform: [{ translateY: textTranslateY }],
                },
              ]}
            >
              {/* Ligne d'introduction traduite ('Bienvenue sur', 'Welcome to', 'مرحبًا بك في') */}
              <Text
                style={[
                  styles.welcomePrefixText,
                  { fontSize: isCompact ? 18 : 21 },
                ]}
              >
                {welcomePrefix}
              </Text>

              {/* Titre principal de la marque ('Masrouf' ou 'مصروف') en vert forêt gras */}
              <Text
                style={[
                  styles.brandTitleText,
                  { fontSize: isCompact ? 34 : width > 480 ? 46 : 40 },
                ]}
              >
                {brandName}
              </Text>

              {/* Soulignement courbé vectoriel SVG : trace un arc souple vert clair (#4DBB78 / lightGreen) sous le nom Masrouf */}
              <View style={styles.underlineContainer}>
                <Svg
                  width={underlineWidth}
                  height={12}
                  viewBox="0 0 160 12"
                  fill="none"
                >
                  {/* Courbe de Bézier cubique aux extrémités arrondies évoquant une feuille / signature calligraphique */}
                  <Path
                    d="M 12 3 C 55 11, 105 11, 148 3"
                    stroke={colors.lightGreen}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </Animated.View>
          </View>

          {/* ZONE INFÉRIEURE : Bouton principal Commencer (ouvre la Phase 2) et lien direct Connexion */}
          <Animated.View
            style={[
              styles.bottomBar,
              {
                paddingBottom: Math.max(insets.bottom + 16, 24),
                opacity: ctaOpacity,
              },
            ]}
          >
            {/* Bouton vert forêt : déclenche la transition vers le carrousel pédagogique ('slides') */}
            <Button
              label={t('commencer')}
              onPress={() => setPhase('slides')}
            />

            {/* Lien secondaire centré permettant aux membres existants d'aller directement sur `/login` */}
            <TouchableOpacity
              style={[styles.loginLink, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={() => router.replace('/login')}
              activeOpacity={0.7}
            >
              <Text style={styles.loginLinkPrefix}>{t('deja_compte')} </Text>
              <Text style={styles.loginLinkHighlight}>{t('se_connecter')}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}

      {/* =========================================================================
          PHASE 2 : LES 3 SLIDES D'INTRODUCTION (CARROUSEL PÉDAGOGIQUE)
          ========================================================================= */}
      {phase === 'slides' && (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Barre d'en-tête du carrousel : indicateur numérique (01 / 03) et lien 'Passer' vers le choix de compte */}
          <View
            style={[
              styles.slideHeader,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Text style={styles.slideStepLabel}>
              0{activeSlide + 1} / 0{slides.length}
            </Text>
            <TouchableOpacity onPress={handleSkip} activeOpacity={0.7}>
              <Text style={styles.skipButtonText}>{t('passer')}</Text>
            </TouchableOpacity>
          </View>

          {/* Carte blanche ombrée du slide courant avec liseré coloré de 4px au sommet */}
          <View
            style={[
              styles.slideCard,
              { borderTopColor: slides[activeSlide].color, borderTopWidth: 4 },
            ]}
          >
            {/* Pastille circulaire pastel de 80px contenant l'icône thématique du slide */}
            <View
              style={[
                styles.slideIconWrap,
                { backgroundColor: slides[activeSlide].bg },
              ]}
            >
              <Ionicons
                name={slides[activeSlide].icon}
                size={44}
                color={slides[activeSlide].color}
              />
            </View>

            {/* Titre du pilier Masrouf aligné selon le sens de lecture (LTR / RTL) */}
            <Text
              style={[
                styles.slideTitle,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {slides[activeSlide].title}
            </Text>

            {/* Paragraphe explicatif du slide courant */}
            <Text
              style={[
                styles.slideDesc,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {slides[activeSlide].desc}
            </Text>

            {/* Deux puces récapitulatives séparées par une fine bordure grise supérieure */}
            <View style={styles.bulletList}>
              {/* Puce 1 : icône coche ronde + premier avantage clé */}
              <View
                style={[
                  styles.bulletItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={slides[activeSlide].color}
                />
                <Text
                  style={[
                    styles.bulletText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {slides[activeSlide].bullet1}
                </Text>
              </View>
              {/* Puce 2 : icône coche ronde + deuxième avantage clé */}
              <View
                style={[
                  styles.bulletItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={slides[activeSlide].color}
                />
                <Text
                  style={[
                    styles.bulletText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {slides[activeSlide].bullet2}
                </Text>
              </View>
            </View>
          </View>

          {/* Indicateurs visuels de progression (3 points, le point actif s'allonge à 24px et prend la couleur du slide) */}
          <View style={[styles.dotsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {slides.map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  idx === activeSlide && styles.dotActive,
                  idx === activeSlide && {
                    backgroundColor: slides[activeSlide].color,
                  },
                ]}
              />
            ))}
          </View>

          {/* Bouton principal ('Suivant' sur les slides 1-2, 'Choisir le type de compte' sur le dernier) et lien Connexion */}
          <View style={styles.ctaGroup}>
            <Button
              label={
                activeSlide === slides.length - 1
                  ? t('choisir_type_compte')
                  : t('suivant')
              }
              onPress={handleNextSlide}
            />

            {/* Raccourci direct vers `/login` pour les utilisateurs déjà inscrits */}
            <TouchableOpacity
              style={[styles.loginLink, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={() => router.replace('/login')}
              activeOpacity={0.7}
            >
              <Text style={styles.loginLinkPrefix}>{t('deja_compte')} </Text>
              <Text style={styles.loginLinkHighlight}>{t('se_connecter')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* =========================================================================
          PHASE 3 : SÉLECTION DU TYPE DE COMPTE (PERSONNEL VS FAMILLE)
          ========================================================================= */}
      {phase === 'select_type' && (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Surtitre majuscule de l'étape de choix du compte */}
          <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
            MASROUF · {isRTL ? 'اختيار نوع الحساب' : 'CHOIX DU COMPTE'}
          </Eyebrow>

          {/* Titre de section invitant à sélectionner le mode de compte */}
          <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('choisir_type_compte')}
          </SectionTitle>

          {/* Texte introductif présentant la différence entre usage individuel et foyer familial */}
          <Body style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 20 }}>
            {t('choisir_type_compte_desc')}
          </Body>

          {/* CARTE 1 : COMPTE PERSONNEL (rôle 'user' autonome — charte vert forêt / menthe #EAF7F0) */}
          <TouchableOpacity
            style={styles.accountCard}
            onPress={() => handleSelectAccount('personal')}
            activeOpacity={0.85}
          >
            {/* En-tête de la carte : pastille icône personne + titre + badge 'Individuel' + sous-titre */}
            <View
              style={[
                styles.accountCardHeader,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View
                style={[styles.accountIconWrap, { backgroundColor: '#EAF7F0' }]}
              >
                <Ionicons name="person" size={26} color={colors.forest} />
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <View
                  style={[
                    styles.titleRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={styles.accountTitle}>
                    {t('compte_personnel_titre')}
                  </Text>
                  <View style={styles.personalBadge}>
                    <Text style={styles.badgeText}>
                      {t('compte_personnel_badge')}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.accountSubtitle,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('compte_personnel_desc')}
                </Text>
              </View>
            </View>

            {/* Séparateur horizontal léger entre l'en-tête et la liste des fonctionnalités */}
            <View style={styles.featureDivider} />

            {/* Liste des 3 avantages clés du Compte Personnel avec coches vert forêt */}
            <View style={styles.featureList}>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color={colors.forest} />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'إدارة مالية فردية ومستقلة' : 'Gestion financière individuelle et autonome'}
                </Text>
              </View>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color={colors.forest} />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'مشتريات، نفقات يومية وميزانيات شهرية' : 'Achats, dépenses quotidiennes et enveloppes budgétaires'}
                </Text>
              </View>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color={colors.forest} />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'تتبع الأسعار الفردية ومؤشرات التوفير' : 'Suivi des prix unitaires et économies'}
                </Text>
              </View>
            </View>

            {/* Pied de carte cliquable : libellé 'Choisir Compte Personnel' + flèche directionnelle */}
            <View
              style={[
                styles.cardActionRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={styles.cardActionText}>
                {t('choisir_compte_personnel')}
              </Text>
              <Ionicons
                name={isRTL ? 'arrow-back' : 'arrow-forward'}
                size={18}
                color={colors.forest}
              />
            </View>
          </TouchableOpacity>

          {/* CARTE 2 : COMPTE FAMILLE / PARENT (rôle 'parent' mis en avant — bordure bleue #1976D2 et ruban étoilé) */}
          <TouchableOpacity
            style={[styles.accountCard, styles.accountCardFeatured]}
            onPress={() => handleSelectAccount('family')}
            activeOpacity={0.85}
          >
            {/* Ruban flottant bleu roi adapté LTR/RTL mettant en valeur l'expérience familiale complète */}
            <View
              style={[
                styles.featuredRibbon,
                {
                  right: isRTL ? undefined : 18,
                  left: isRTL ? 18 : undefined,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Ionicons name="star" size={12} color={colors.white} />
              <Text style={styles.ribbonText}>
                {langue === 'ar'
                  ? 'الخيار العائلي'
                  : langue === 'en'
                  ? 'FULL EXPERIENCE'
                  : 'EXPÉRIENCE COMPLÈTE'}
              </Text>
            </View>

            {/* En-tête de la carte Famille : pastille bleue #E3F2FD avec icône groupe, titre, badge bleu et description */}
            <View
              style={[
                styles.accountCardHeader,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View
                style={[styles.accountIconWrap, { backgroundColor: '#E3F2FD' }]}
              >
                <Ionicons name="people" size={26} color="#1565C0" />
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <View
                  style={[
                    styles.titleRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={styles.accountTitle}>
                    {t('compte_famille_titre')}
                  </Text>
                  <View style={styles.familyBadge}>
                    <Text style={[styles.badgeText, { color: '#0D47A1' }]}>
                      {t('compte_famille_badge')}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.accountSubtitle,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('compte_famille_desc')}
                </Text>
              </View>
            </View>

            {/* Séparateur horizontal léger */}
            <View style={styles.featureDivider} />

            {/* Liste des 4 fonctionnalités familiales avec coches bleues (#1565C0) */}
            <View style={styles.featureList}>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color="#1565C0" />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'مساحة شخصية + مساحة عائلية موحدة' : 'Espace Personnel + Espace Familial'}
                </Text>
              </View>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color="#1565C0" />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'إنشاء حسابات مستقلة للأبناء بكلمات سر مؤقتة' : 'Création de comptes enfants avec accès sécurisé'}
                </Text>
              </View>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color="#1565C0" />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'ميزانية عائلية مركزية، تحديد مصروف الأبناء ومتابعة المصاريف' : 'Budget familial centralisé, argent de poche & suivi des dépenses'}
                </Text>
              </View>
              <View
                style={[
                  styles.featureItem,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="checkmark-sharp" size={16} color="#1565C0" />
                <Text
                  style={[
                    styles.featureText,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {isRTL ? 'ميزانية موحدة ورسوم بيانية شاملة للأسرة' : 'Budgets et rapports analytiques consolidés de la famille'}
                </Text>
              </View>
            </View>

            {/* Pied de carte cliquable bleu : ouvre `/inscription?type=family` */}
            <View
              style={[
                styles.cardActionRow,
                { borderTopColor: '#BBDEFB', flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={[styles.cardActionText, { color: '#1565C0' }]}>
                {t('choisir_compte_famille')}
              </Text>
              <Ionicons
                name={isRTL ? 'arrow-back' : 'arrow-forward'}
                size={18}
                color="#1565C0"
              />
            </View>
          </TouchableOpacity>

          {/* Lien de connexion en bas de page pour utilisateur déjà inscrit */}
          <TouchableOpacity
            style={[
              styles.loginLink,
              { marginTop: 16, flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
            onPress={() => router.replace('/login')}
            activeOpacity={0.7}
          >
            <Text style={styles.loginLinkPrefix}>{t('deja_compte')} </Text>
            <Text style={styles.loginLinkHighlight}>{t('se_connecter')}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

// Styles graphiques harmonisés avec la charte botanique Masrouf (#FBFAF6, vert forêt, bleu famille)
const styles = StyleSheet.create({
  // --- Structure générale & barre supérieure (Phases 1, 2, 3) ---
  rootContainer: {
    flex: 1,
    backgroundColor: '#FBFAF6',
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 20,
  },
  // Bouton retour rond translucide affiché à partir de la Phase 2
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  // --- Phase 1 : Accueil botanique, logo SVG, typographie & soulignement SVG ---
  welcomeContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    marginTop: -20,
  },
  logoWrap: {
    marginBottom: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    alignItems: 'center',
  },
  welcomePrefixText: {
    color: colors.deepGreen,
    fontWeight: '400',
    letterSpacing: 0.3,
    marginBottom: 4,
    textAlign: 'center',
  },
  brandTitleText: {
    color: colors.forest,
    fontWeight: '800',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  // Conteneur centrant la courbe SVG vert clair sous le nom de marque
  underlineContainer: {
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Zone d'action fixe en bas de l'accueil (bouton Commencer + lien Se connecter)
  bottomBar: {
    paddingHorizontal: 24,
    gap: 12,
  },
  loginLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  loginLinkPrefix: {
    fontSize: 14,
    color: colors.gray,
  },
  loginLinkHighlight: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
    textDecorationLine: 'underline',
  },

  // --- Phase 2 : Carrousel de 3 slides & indicateurs de progression ---
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  slideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 8,
  },
  slideStepLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forest,
    letterSpacing: 1,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.gray,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  // Carte blanche ombrée du slide courant
  slideCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E8ECEF',
  },
  slideIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  slideTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forest,
    marginBottom: 10,
  },
  slideDesc: {
    fontSize: 14,
    color: '#4A5568',
    lineHeight: 22,
    marginBottom: 20,
  },
  bulletList: {
    width: '100%',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F4F8',
    paddingTop: 16,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bulletText: {
    fontSize: 13,
    color: '#2D3748',
    fontWeight: '500',
    flex: 1,
  },
  // Ligne des points de pagination sous la carte slide
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginVertical: 20,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 24,
    height: 10,
    borderRadius: 5,
  },
  ctaGroup: {
    marginTop: 10,
    gap: 12,
  },

  // --- Phase 3 : Cartes de sélection de compte (Personnel vs Famille / Parent) ---
  accountCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  // Mise en relief bleue spécifique à la carte Compte Famille / Parent
  accountCardFeatured: {
    borderColor: '#1976D2',
    backgroundColor: '#FAFBFD',
  },
  // Ruban étoilé positionné en haut à droite de la carte Famille
  featuredRibbon: {
    position: 'absolute',
    top: -10,
    right: 18,
    backgroundColor: '#1565C0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  ribbonText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  accountCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  accountIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  accountTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forest,
  },
  personalBadge: {
    backgroundColor: '#EAF7F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  familyBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
  accountSubtitle: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  featureDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  featureList: {
    gap: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  featureText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
    flex: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cardActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
});
