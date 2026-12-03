/**
 * FICHIER : src/app/(admin)/confidentialite.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-010-CONFIDENTIALITE
 * ÉCRAN : CONFIDENTIALITÉ, PERMISSIONS & SÉCURITÉ DU FOYER (Privacy & Permissions)
 *
 * MISSION DU FICHIER :
 * Présenter les garanties de sécurité et de confidentialité du système familial :
 * 1. Architecture 100% locale sans transit cloud des données financières.
 * 2. Protection cryptographique des identifiants (salage et hachage SHA-256).
 * 3. Étanchéité stricte des profils : isolation des espaces enfants.
 * 4. Gestion des permissions locales (Appareil photo, stockage, notifications) et analyse vocale locale.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Sert de page d'information et de transparence destinée au Parent pour lui expliquer
 * comment les données financières du foyer et les comptes de ses enfants sont protégés
 * localement sur l'appareil sans serveur tiers.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - En-tête standard avec flèche retour vers le tableau de bord familial (`/(admin)/dashboard`).
 * - Surtitre, titre « Confidentialité & Permissions » et paragraphe d'introduction.
 * - 4 cartes blanches structurées présentant chacune une icône dans une pastille colorée,
 *   un titre en vert forêt et un texte explicatif aligné selon le sens de lecture (LTR / RTL).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes des 4 règles de sécurité.
 * - `expo-router` (`useRouter`) : retour vers le tableau de bord parent.
 * - `react` / `react-native` (`ScrollView`, `StyleSheet`, `Text`, `View`) : mise en page et défilement.
 * - `@/components/Screen` et `@/components/ui` : gabarit de page et typographie unifiée.
 * - `@/constants/theme` et `@/utils/i18n` : palette officielle et support bilingue/RTL.
 */

// Icônes vectorielles illustrant chaque garantie de sécurité (bouclier, cadenas, famille, micro)
import { Ionicons } from '@expo/vector-icons';
// Hook de navigation Expo Router permettant de revenir vers `/(admin)/dashboard`
import { useRouter } from 'expo-router';
// Bibliothèque React requise pour le rendu JSX du composant fonctionnel
import React from 'react';
// Primitives React Native : liste défilable, feuille de styles, textes et conteneurs visuels des cartes
import { ScrollView, StyleSheet, Text, View } from 'react-native';
// Gabarit d'écran Masrouf : fond crème, zone sûre (encoches) et en-tête avec flèche retour
import { Screen } from '@/components/Screen';
// Briques typographiques : paragraphe explicatif (`Body`), surtitre (`Eyebrow`) et titre principal (`SectionTitle`)
import { Body, Eyebrow, SectionTitle } from '@/components/ui';
// Palette de couleurs officielle Masrouf (`forest`, `white`) appliquée aux titres et fonds de cartes
import { colors } from '@/constants/theme';
// Hook d'internationalisation fournissant `isRTL` (inversion droite-à-gauche en arabe) et `t`
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DE L'ÉCRAN : PrivacyScreen
 *   Présente au Parent les 4 garanties de confidentialité et d'isolation locale du foyer
 *   (SQLite hors-ligne, hachage SHA-256, étanchéité des comptes enfants, analyse vocale locale).
 *   Écran statique informatif accessible depuis `/(admin)/dashboard`.
 */
export default function PrivacyScreen() {
  // Instance du routeur utilisée par le bouton retour de la barre d'en-tête
  const router = useRouter();
  // `isRTL` adapte l'alignement du texte et le sens `row-reverse` des cartes en arabe
  const { t, isRTL } = useTranslation();

  // Tableau statique des 4 cartes affichées à l'écran (icône, couleur d'accent, fond pastille, titre, description)
  const rules = [
    {
      // Règle 1 : Pastille vert menthe + bouclier vert forêt expliquant le stockage SQLite 100% local
      icon: 'shield-checkmark-outline' as const,
      color: colors.forest,
      bg: '#EAF7F0',
      title: 'Stockage 100% Local (SQLite)',
      desc: 'Toutes les données de votre foyer, transactions, soldes et budgets sont enregistrées exclusivement sur la mémoire sécurisée de votre téléphone. Aucun serveur tiers n’y a accès.',
    },
    {
      // Règle 2 : Pastille bleu clair + cadenas bleu expliquant le salage et hachage SHA-256
      icon: 'lock-closed-outline' as const,
      color: '#1565C0',
      bg: '#E3F2FD',
      title: 'Sécurité Cryptographique des Mots de Passe',
      desc: 'Les mots de passe des parents et des enfants sont salés individuellement et hachés de manière irréversible via l’algorithme SHA-256 avant toute écriture en base.',
    },
    {
      // Règle 3 : Pastille violet pâle + icône famille expliquant le cloisonnement des comptes enfants
      icon: 'people-outline' as const,
      color: '#7B1FA2',
      bg: '#F3E5F5',
      title: 'Étanchéité des Profils Enfants',
      desc: 'Chaque enfant possède un espace autonome et ne peut en aucun cas consulter les soldes de ses frères et sœurs ni accéder aux fonctions de gestion du parent.',
    },
    {
      // Règle 4 : Pastille orange doux + micro expliquant le traitement vocal local sans stockage audio
      icon: 'mic-outline' as const,
      color: '#E65100',
      bg: '#FFF3E0',
      title: 'Reconnaissance Vocale Respectueuse',
      desc: 'L’analyse sémantique vocale pour vos achats et dépenses s’exécute localement. Aucune empreinte audio n’est stockée ni transmise.',
    },
  ];

  return (
    // Gabarit de page avec titre « Confidentialité » et flèche retour vers le tableau de bord familial
    <Screen
      title="Confidentialité"
      back
      onBack={() => router.replace('/(admin)/dashboard')}
    >
      {/* Zone défilable verticalement contenant l'introduction et les 4 cartes de garanties */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 36 }}
      >
        {/* Surtitre grisé indiquant le contexte sécurité du foyer */}
        <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
          SÉCURITÉ & DONNÉES PRIVÉES · FOYER
        </Eyebrow>

        {/* Titre principal de section en vert forêt */}
        <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 6 }}>
          Confidentialité & Permissions
        </SectionTitle>

        {/* Paragraphe introductif résumant la souveraineté locale des données */}
        <Body style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 18 }}>
          Masrouf place la souveraineté de vos données familiales au cœur de son
          architecture. Vos finances restent strictement privées.
        </Body>

        {/* Liste verticale espacée des 4 cartes blanches de règles de confidentialité */}
        <View style={{ gap: 14 }}>
          {rules.map((rule, idx) => (
            // Carte blanche individuelle avec bordure gris clair
            <View key={idx} style={styles.ruleCard}>
              {/* En-tête de carte : pastille icône + titre, inversés horizontalement si RTL */}
              <View
                style={[
                  styles.ruleHeader,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {/* Pastille circulaire colorée contenant l'icône Ionicons */}
                <View style={[styles.iconWrap, { backgroundColor: rule.bg }]}>
                  <Ionicons name={rule.icon} size={22} color={rule.color} />
                </View>
                {/* Intitulé en gras de la garantie */}
                <Text
                  style={[
                    styles.ruleTitle,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {rule.title}
                </Text>
              </View>
              {/* Paragraphe descriptif détaillant la mesure de protection */}
              <Text
                style={[
                  styles.ruleDesc,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {rule.desc}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

// ============================================================================
// FEUILLE DE STYLES : CARTES DE CONFIDENTIALITÉ ET TYPOGRAPHIE ASSOCIÉE
// ============================================================================
const styles = StyleSheet.create({
  // Carte blanche arrondie encadrant chaque règle de sécurité
  ruleCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Ligne d'en-tête alignant verticalement la pastille icône et le titre
  ruleHeader: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  // Cercle pastel de 42x42 px hébergeant l'icône Ionicons
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Titre de règle en vert forêt gras (flex: 1 pour retour à la ligne propre)
  ruleTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forest,
    flex: 1,
  },
  // Corps descriptif gris ardoise foncé avec interlignage confortable
  ruleDesc: {
    fontSize: 13,
    color: '#4A5568',
    lineHeight: 19,
  },
});
