/**
 * FICHIER : src/app/onboarding.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-029
 * ÉCRAN : ECRAN-ONB-01, ECRAN-ONB-02, ECRAN-ONB-03 (Assistant d'Accueil en 3 Étapes)
 *
 * MISSION DU FICHIER :
 * Guider le nouvel utilisateur immédiatement après son inscription à travers un parcours
 * d'accueil pédagogique structuré en 3 étapes sans aucun écran blanc :
 * - Étape 1 (ECRAN-ONB-01) : Bienvenue et découverte des 3 piliers (Produits d'épicerie, Dépenses fixes, Suivi des prix unitaires).
 * - Étape 2 (ECRAN-ONB-02) : Sélection visuelle libre des catégories suivies via `CategoryPicker` (avec bascule 'Choisir' / '✓ Sélectionné').
 * - Étape 3 (ECRAN-ONB-03) : Récapitulatif clair de toutes les catégories cochées avec coches vertes et validation finale vers l'accueil.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il garantit un démarrage personnalisé et chaleureux. L'utilisateur ne commence pas face à un tableau de bord vide et intimidant :
 * il calibre ses rayons de courses et ses postes de dépenses préférés en quelques secondes.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Étape 1 : Surtitre '01 / 03 · BIENVENUE', grand cartouche vert forêt avec icône feuille menthe (#D9EEDD),
 *   trois cartes d'exemples de transactions et un bouton 'Choisir mes catégories'.
 * - Étape 2 : Surtitre '02 / 03 · CHOISISSEZ CE QUE VOUS SUIVEZ', grille complète des catégories tunisiennes
 *   avec boutons tactiles 'Choisir' ou '✓ Sélectionné' et bouton vert 'Vérifier mes catégories (X)'.
 * - Étape 3 : Surtitre '03 / 03 · RÉCAPITULATIF', liste élégante de toutes les catégories validées avec coches vertes '✓',
 *   bannière d'aide bleue sur le budget, bouton vert 'Aller à l'accueil' et bouton 'Modifier ma sélection'.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : jeu d'icônes vectorielles utilisé par les lignes d'exemples et de récapitulatif.
 * - `expo-router` (`useRouter`) : redirection finale vers `/(tabs)` une fois l'onboarding enregistré.
 * - `react` (`useState`) : suivi de l'étape active (`1 | 2 | 3`) et de la liste d'IDs de catégories cochées.
 * - `react-native` (`Text`, `TouchableOpacity`, `View`) : mise en page du hero banner vert forêt `#112B28`, texte blanc et conteneurs d'alignement RTL.
 * - `MasroufLogo`, `TransactionRow`, `CategoryPicker`, `Screen` : logo menthe, lignes exemples/confirmées, grille interactive de catégories et en-tête de navigation.
 * - `AlertBanner`, `Body`, `Button`, `Eyebrow`, `SectionTitle` : bannière bleue d'information, titres d'étapes et boutons d'action.
 * - `colors`, `useStore`, `useTranslation`, `getCategoryIcon` : palette, écriture dans SQLite (`completeOnboarding`), i18n RTL et résolution d'icônes par catégorie.
 */

// Icônes vectorielles Ionicons (fournissent les pictogrammes affichés dans les lignes d'exemples et de validation)
import { Ionicons } from '@expo/vector-icons';
// Hook de navigation impérative Expo Router : redirige vers `/(tabs)` lorsque l'onboarding est terminé
import { useRouter } from 'expo-router';
// React core et hook `useState` : gèrent l'étape affichée (1, 2 ou 3) et les identifiants de catégories cochés
import React, { useState } from 'react';
// Composants de base React Native : `View` forme le cartouche vert forêt `#112B28` de l'étape 1 et `Text` affiche le message d'accroche blanc
import { Text, TouchableOpacity, View } from 'react-native';
// Logo officiel Masrouf vectoriel botanique (affiché en variante claire `mint` dans le grand bandeau vert de l'étape 1)
import { MasroufLogo } from '@/components/MasroufLogo';
// Ligne stylisée avec icône, libellé et montant ou coche de confirmation (utilisée en exemples à l'étape 1 et en récapitulatif à l'étape 3)
import { TransactionRow } from '@/components/Cards';
// Sélecteur visuel interactif affichant toutes les catégories sous forme de grille tactile à l'étape 2
import { CategoryPicker } from '@/components/CategoryPicker';
// Conteneur d'écran défilable gérant le titre dynamique et la flèche retour aux étapes 2 et 3
import { Screen } from '@/components/Screen';
// Composants atomiques affichés à l'écran : bannière bleue (`AlertBanner`), surtitres (`Eyebrow`), titres (`SectionTitle`), texte (`Body`) et boutons (`Button`)
import {
  AlertBanner,
  Body,
  Button,
  Eyebrow,
  SectionTitle,
} from '@/components/ui';
// Constantes de thème (couleurs vert forêt `#112B28` et blanc `#FFFFFF` pour le hero banner)
import { colors } from '@/constants/theme';
// Magasin d'état global connecté à SQLite (fournit `db.categories`, `me` et `actions.completeOnboarding`)
import { useStore } from '@/state/store';
// Système d'internationalisation (`t`), détection RTL (`isRTL`) et traduction des noms de catégories (`traduireCategorie`)
import { useTranslation } from '@/utils/i18n';
// Résolveur d'icône représentative associant à chaque catégorie une icône Ionicons adaptée (voiture, panier, reçu...)
import { getCategoryIcon } from '@/utils/categoryIcons';

/**
 * MISSION DU COMPOSANT :
 * Orchestrer le déroulement des 3 étapes de l'assistant d'accueil (Onboarding).
 *
 * RÔLE DANS L'APPLICATION :
 * Maintient l'état de l'étape courante (1, 2 ou 3) et sauvegarde la sélection finale dans SQLite à la fin du flux.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * L'écran interactif qui évolue sans rechargement brutal au fur et à mesure que l'utilisateur avance ou recule dans les étapes.
 */
export default function OnboardingScreen() {
  // Hook de navigation Expo Router pour rediriger vers la page d'accueil à la fin
  const router = useRouter();
  // Accès aux catégories de la base et à l'action de finalisation d'onboarding
  const { db, me, actions } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL, traduireCategorie } = useTranslation();

  // État local : numéro de l'étape en cours (1: Découverte, 2: Sélection, 3: Récapitulatif)
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // État local : tableau des identifiants des catégories cochées (pré-rempli si déjà enregistrées sur le profil `me`)
  const [selected, setSelected] = useState<string[]>(
    me?.categoryIds && me.categoryIds.length > 0 ? me.categoryIds : []
  );

  /**
   * MISSION DE LA FONCTION :
   * Basculer l'état coché / décoché d'une catégorie donnée lors du clic dans la grille `CategoryPicker`.
   */
  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  // Filtrage des objets catégories complets issus de SQLite correspondant aux IDs cochés (utilisé pour le récapitulatif de l'étape 3)
  const chosen = db.categories.filter((c) => selected.includes(c.id));

  /**
   * MISSION DE LA FONCTION :
   * Finaliser le parcours d'onboarding et enregistrer définitivement la sélection dans SQLite.
   *
   * RÔLE DANS L'APPLICATION :
   * Appelle `actions.completeOnboarding(selected)` qui marque `onboarded = 1` et attache les catégories à l'utilisateur.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * Redirige immédiatement l'utilisateur (`user`, `parent` ou `child`) vers son tableau de bord principal `/(tabs)`.
   */
  const finish = () => {
    // Écriture synchrone dans SQLite via le store
    actions.completeOnboarding(selected);
    // Redirection vers le tableau de bord principal
    router.replace('/(tabs)');
  };

  /**
   * MISSION DE LA FONCTION :
   * Déterminer le titre traduit de l'en-tête selon l'étape courante.
   *
   * RÔLE DANS L'APPLICATION :
   * Fournit un retour textuel immédiat sur la progression de l'utilisateur.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * 'Bienvenue' à l'étape 1, 'Vos catégories' à l'étape 2, et 'Récapitulatif' à l'étape 3.
   */
  const getTitle = () => {
    if (step === 1) return t('bienvenue');
    if (step === 2) return t('vos_categories');
    return t('recapitulatif_selection');
  };

  return (
    // Conteneur d'écran principal : masque la barre d'en-tête à l'étape 1 (`plain`) et affiche le bouton retour aux étapes 2 et 3
    <Screen
      title={getTitle()}
      back={step > 1}
      plain={step === 1}
      onBack={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : s))}
    >
      {/* =========================================================================
          ÉTAPE 1 : BIENVENUE ET DÉCOUVERTE DU CONCEPT (ECRAN-ONB-01)
          ========================================================================= */}
      {step === 1 && (
        <>
          {/* Surtitre d'étape : 01 / 03 · BIENVENUE */}
          <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
            01 / 03 · {t('onboarding_intro').toUpperCase()}
          </Eyebrow>

          {/* Grand cartouche hero banner vert forêt (#112B28) de 248px avec logo menthe et message personnalisé (spécifique si profil Enfant) */}
          <View
            style={{
              backgroundColor: colors.forest,
              borderRadius: 24,
              height: 248,
              padding: 24,
              justifyContent: 'space-between',
              alignItems: isRTL ? 'flex-end' : 'flex-start',
            }}
          >
            {/* Logo officiel Masrouf vectoriel en variante menthe pour fond sombre */}
            <MasroufLogo size={48} variant="mint" />
            {/* Message d'accroche chaleureux en lettres blanches : message d'argent de poche si rôle `child`, sinon message général */}
            <Text
              style={{
                color: colors.white,
                fontSize: 27,
                lineHeight: 36,
                fontWeight: '600',
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {me?.role === 'child'
                ? isRTL
                  ? `مرحبًا ${me.name}، دعنا نبدأ في تنظيم مصروفك!`
                  : `Bienvenue ${me.name}, découvrez comment gérer votre argent de poche !`
                : t('onboarding_titre_hero')}
            </Text>
          </View>

          {/* Titre et sous-titre de présentation */}
          <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('onboarding_intro')}
          </SectionTitle>
          <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('onboarding_decouvrez')}
          </Body>

          {/* Trois cartes exemples illustrant : 1) courses alimentaires, 2) baisse de prix unitaire, 3) dépense transport */}
          <TransactionRow
            title={traduireCategorie('Alimentation')}
            detail={t('onboarding_cat_desc')}
            amount="−42.500 DT"
          />
          <TransactionRow
            title={`${traduireCategorie('Alimentation')} · Huile d'olive`}
            detail={t('onboarding_points_desc')}
            amount="−14.500 DT"
            icon="trending-down"
          />
          <TransactionRow
            // Libellé de la catégorie Transport
            title={traduireCategorie('Transport')}
            // Description du suivi budgétaire
            detail={t('onboarding_budget_desc')}
            // Montant de démonstration
            amount="−35.000 DT"
            // Icône descriptive de transport (voiture) au lieu de l'icône de portefeuille uniforme
            icon="car-outline"
          />

          {/* Bouton vert forêt pour avancer vers l'étape 2 (choix des catégories) */}
          <Button label={t('choisir_categories')} onPress={() => setStep(2)} />
        </>
      )}

      {/* =========================================================================
          ÉTAPE 2 : SÉLECTION DES CATÉGORIES (ECRAN-ONB-02)
          ========================================================================= */}
      {step === 2 && (
        <>
          {/* Surtitre d'étape : 02 / 03 · CHOISIR CE QUE VOUS SUIVEZ */}
          <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
            02 / 03 · {t('choisir_ce_que_vous_suivez').toUpperCase()}
          </Eyebrow>

          {/* Conteneur d'en-tête aligné selon le sens RTL/LTR pour le titre de la grille de catégories */}
          <View
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 4,
              marginBottom: 4,
            }}
          >
            <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 0, flex: 1 }}>
              {t('vie_quotidienne_organisee')}
            </SectionTitle>
          </View>

          {/* Sous-titre expliquant que la sélection est modifiable à tout moment */}
          <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('changer_a_tout_moment')}
          </Body>

          {/* Grille interactive de catégories permettant de cocher/décocher librement chaque poste */}
          <CategoryPicker
            categories={db.categories}
            selected={selected}
            onToggle={toggle}
          />

          {/* Bouton vert de transition vers le récapitulatif avec compteur dynamique (désactivé si aucune catégorie cochée) */}
          <View style={{ marginTop: 12 }}>
            <Button
              label={t('verifier_categories', { count: selected.length })}
              onPress={() => setStep(3)}
              disabled={selected.length === 0}
            />
          </View>
        </>
      )}

      {/* =========================================================================
          ÉTAPE 3 : RÉCAPITULATIF ET VALIDATION FINALE (ECRAN-ONB-03)
          ========================================================================= */}
      {step === 3 && (
        <>
          {/* Surtitre d'étape : 03 / 03 · RÉCAPITULATIF DE LA SÉLECTION */}
          <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
            03 / 03 · {t('recapitulatif_selection').toUpperCase()}
          </Eyebrow>

          {/* Titre et compteur de confirmation */}
          <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('plan_qui_vous_ressemble')}
          </SectionTitle>
          <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
            {t('categories_selectionnees_compte', { count: selected.length })}
          </Body>

          {/* Liste récapitulative : chaque catégorie sélectionnée est affichée avec son icône dédiée et une coche verte vectorielle */}
          {chosen.map((c) => (
            <TransactionRow
              // Clé unique React
              key={c.id}
              // Nom traduit de la catégorie
              title={traduireCategorie(c.name)}
              // Description du type de catégorie (Produit ou Dépense)
              detail={
                c.kind === 'product'
                  ? t('categorie_produit')
                  : t('categorie_depense')
              }
              // Coche de validation vectorielle Ionicons sans caractère texte
              isConfirmed
              // Icône représentative dédiée à la catégorie (restaurant, voiture, reçu, manette, etc.)
              icon={getCategoryIcon(c.name, c.kind)}
            />
          ))}

          {/* Bannière d'aide bleue rappelant que le budget pourra être défini à l'accueil */}
          <AlertBanner
            tone="info"
            title={t('budget_quand_pret')}
            detail={t('definir_depuis_accueil')}
          />

          {/* Bouton vert forêt : enregistre la sélection et ouvre le tableau de bord */}
          <Button
            label={t('aller_a_accueil')}
            onPress={finish}
          />

          {/* Bouton secondaire clair : permet de revenir à l'étape 2 pour ajuster la liste */}
          <Button
            label={t('modifier_la_selection')}
            variant="secondary"
            onPress={() => setStep(2)}
          />
        </>
      )}
    </Screen>
  );
}
