/**
 * FICHIER : src/app/(admin)/dashboard.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-004-FAMILY-DASHBOARD
 * ÉCRAN : TABLEAU DE BORD FAMILIAL DU PARENT (Parent Family Dashboard)
 *
 * MISSION DU FICHIER :
 * Être le centre névralgique de gestion financière du foyer :
 * 1. En-tête : Message de bienvenue, nom du parent, nom de famille et notifications.
 * 2. Synthèse Financière : Enveloppe mensuelle dédiée aux enfants (budget catégorie, déjà alloué, disponible).
 * 3. Vue des Enfants : Soldes disponibles, accès rapide aux profils et versements.
 * 4. Actions Rapides : Ajouter un enfant, Mes Enfants, Budgets, Historique.
 * 5. Activités récentes : 4 dernières allocations versées aux enfants du foyer.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Offre au Parent une vue synthétique instantanée de la santé de son enveloppe « Enfant »
 * ce mois-ci et des raccourcis directs vers la gestion des comptes enfants, le suivi
 * budgétaire analytique et l'historique familial.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Barre d'en-tête personnalisée : bouton menu tiroir (hamburger), accueil « Bonjour, [Prénom] 👋 »,
 *   nom du foyer et bouton cloche avec pastille rouge si des notifications ne sont pas lues.
 * - Grande carte vert forêt « ENVELOPPE ENFANTS · BUDGET DU MOIS » affichant le solde disponible
 *   pour les enfants, un bouton « Gérer budget » et 3 compteurs (Budget catégorie, Déjà alloué, Enfants).
 * - Rangée de 4 tuiles d'actions rapides pastel (Ajouter Enfant, Mes Enfants, Budgets, Historique).
 * - Aperçu « Mes Enfants (N) » : carte d'invitation si vide, sinon liste des fiches enfants avec solde.
 * - Section « Activité Récente » : jusqu'à 4 dernières allocations avec icône flèche vers le haut et montant.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes du menu, cloche, tuiles rapides, avatars et activités.
 * - `expo-router` (`useRouter`) : navigation vers notifications, enfants, budgets et historique.
 * - `react` / `react-native` (`ScrollView`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : interface défilable.
 * - `@/components/DrawerContext`, `@/components/Screen`, `@/components/ui` : tiroir latéral, gabarit et titres.
 * - `@/constants/theme`, `@/state/store`, `@/utils/format`, `@/utils/i18n`, `@/utils/categoryMatching`.
 */

// Icônes vectorielles Ionicons (menu, cloche, graphique, utilisateurs, cadeau, horloge, flèche)
import { Ionicons } from '@expo/vector-icons';
// Hook de navigation Expo Router pour rediriger vers `/notifications` et les sous-écrans `/(admin)/...`
import { useRouter } from 'expo-router';
// Bibliothèque React utilisée pour le rendu JSX et les calculs mémorisés `React.useMemo`
import React from 'react';
// Primitives UI React Native : défilement vertical, styles, libellés, boutons tactiles et conteneurs
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
// Contexte global du menu tiroir latéral fournissant `open()` pour le bouton menu hamburger
import { useDrawer } from '@/components/DrawerContext';
// Gabarit d'écran Masrouf en mode `plain` (masque la barre AppHeader standard au profit de l'en-tête familial sur mesure)
import { Screen } from '@/components/Screen';
// Briques typographiques : `SectionTitle` pour les titres de section en vert forêt (`Eyebrow` importé du module UI)
import { Eyebrow, SectionTitle } from '@/components/ui';
// Palette officielle (`forest`, `mint`, `white`, `gray`) et rayons (`radius`)
import { colors, radius } from '@/constants/theme';
// Store applicatif exposant la base SQLite locale (`db`), le profil connecté (`me`) et le compteur `unreadNotificationsCount`
import { useStore } from '@/state/store';
// Formateur monétaire `formatTND` (3 décimales DT) et `todayISO` (date du jour YYYY-MM-DD pour trouver le budget actif)
import { formatTND, todayISO } from '@/utils/format';
// Hook i18n fournissant `t()` (titre d'écran traduit) et `isRTL` (inversion de direction en arabe)
import { useTranslation } from '@/utils/i18n';
// Utilitaires d'harmonisation de la catégorie canonique « Enfant » (`children`) sans doublon de casse/langue
import {
  isChildrenCategory,
  findEnfantCategory,
  CANONICAL_ENFANT_ID,
} from '@/utils/categoryMatching';

/**
 * MISSION DU COMPOSANT : FamilyDashboard
 *   Écran secondaire de synthèse familiale réservé au profil Parent (non lié directement dans
 *   `AdminDrawer`, mais accessible en navigation directe sur `/(admin)/dashboard`).
 *
 * CE QU'IL AFFICHE :
 *   - En-tête familial avec bouton menu tiroir et badge de notifications non lues.
 *   - Enveloppe restante dédiée à la catégorie canonique « Enfant » ce mois-ci.
 *   - Raccourcis vers `/(admin)/enfants`, `/(admin)/budget-analyses`, `/(admin)/historique`
 *     et `/(admin)/confidentialite`.
 */
export default function FamilyDashboard() {
  // Routeur Expo pour ouvrir les notifications ou les sous-écrans d'administration familiale
  const router = useRouter();
  // Action d'ouverture du tiroir latéral (`AdminDrawer`) depuis le bouton menu en haut à gauche/droite
  const { open } = useDrawer();
  // Données synchronisées SQLite (`db`), profil Parent (`me`) et nombre de notifications non lues (pastille rouge)
  const { db, me, unreadNotificationsCount } = useStore();
  // Fonctions d'internationalisation, langue courante et détection RTL pour l'arabe
  const { t, isRTL, langue } = useTranslation();
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // Calcul dynamique de la période mensuelle courante pour borner budgets et dépenses du mois en cours
  const now = new Date();
  // Clé du mois courant au format `AAAA-MM`
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  // Premier jour ISO du mois courant
  const startOfMonth = `${currentMonthKey}-01`;
  // Nombre de jours exacts du mois courant (gère 28/29/30/31)
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  // Dernier jour ISO du mois courant
  const endOfMonth = `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`;

  // Recherche de la catégorie canonique « Enfant » dans le référentiel des catégories
  const catEnfant = findEnfantCategory(db.categories);
  // Identifiant retenu pour la catégorie Enfant (ou repli sur l'identifiant canonique `'children'`)
  const catEnfantId = catEnfant?.id || CANONICAL_ENFANT_ID;

  // Sélection du budget actif du Parent : priorité au mois courant, puis période incluant aujourd'hui, puis tout budget existant
  const activeBudget =
    db.budgets.find((b) => b.userId === me?.id && b.start.slice(0, 7) === currentMonthKey) ||
    db.budgets.find((b) => b.userId === me?.id && b.start <= todayISO() && b.end >= todayISO()) ||
    db.budgets.find((b) => b.userId === me?.id);

  // Enregistrement complémentaire du budget familial du mois courant (si renseigné)
  const familyBudget = db.familyBudgets?.find(
    (b) => b.parentId === me?.id && (b.month === currentMonthKey || b.start === startOfMonth)
  );

  // Somme mémorisée des enveloppes allouées à la catégorie Enfant (cumule toutes variantes reconnues)
  const catEnfantBudget = React.useMemo(() => {
    let sum = 0;
    const allocs = activeBudget?.allocations || familyBudget?.allocations || {};
    for (const [k, v] of Object.entries(allocs)) {
      if (k === catEnfantId || isChildrenCategory(k) || isChildrenCategory(db.categories.find((c) => c.id === k))) {
        sum += Number(v) || 0;
      }
    }
    return sum;
  }, [activeBudget, familyBudget, catEnfantId, db.categories]);

  // Somme mémorisée des dépenses/allocations enregistrées par le Parent dans la catégorie Enfant ce mois-ci
  const currentEnfantSpent = React.useMemo(() => {
    return db.expenses
      .filter(
        (e) =>
          e.userId === me?.id &&
          (e.categoryId === catEnfantId ||
            isChildrenCategory(e.categoryId) ||
            isChildrenCategory(db.categories.find((c) => c.id === e.categoryId))) &&
          e.date >= startOfMonth &&
          e.date <= endOfMonth
      )
      .reduce((sum, e) => sum + e.amount, 0);
  }, [db.expenses, me?.id, catEnfantId, db.categories, startOfMonth, endOfMonth]);

  // Solde restant allouable aux enfants ce mois-ci (borné à 0 minimum)
  const remainingEnfantBudget = Math.max(0, catEnfantBudget - currentEnfantSpent);

  // Liste des comptes enfants rattachés au foyer du Parent connecté
  const childrenList = db.users.filter(
    (u) => u.role === 'child' && (u.parentId === me?.id || u.familyId === me?.familyId)
  );

  // Historique complet des allocations émises par le Parent connecté (utilisé dans la section Activité Récente)
  const myAllocations = db.allocations.filter((a) => a.parentId === me?.id);

  // Calcul mémorisé des dépenses totales mensuelles du Parent (dépenses directes + achats) sans double comptage des soldes enfants
  const totalFamilyExpenses = React.useMemo(() => {
    const parentExp = db.expenses
      .filter((e) => e.userId === me?.id && e.date >= startOfMonth && e.date <= endOfMonth)
      .reduce((sum, e) => sum + e.amount, 0);
    const parentPur = db.purchases
      .filter((p) => p.userId === me?.id && p.date >= startOfMonth && p.date <= endOfMonth)
      .reduce((sum, p) => sum + p.price, 0);
    return parentExp + parentPur;
  }, [db.expenses, db.purchases, me?.id, startOfMonth, endOfMonth]);

  return (
    // Gabarit d'écran en mode `plain` pour afficher l'en-tête familial personnalisé ci-dessous
    <Screen plain title={t('espace_familial')}>
      {/* Conteneur principal (le défilement vertical global est géré par Screen) */}
      <View style={styles.container}>
        {/* EN-TÊTE FAMILIAL : bouton menu tiroir + salutation personnalisée + cloche de notifications */}
        <View
          style={[
            styles.headerRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Bouton circulaire blanc ouvrant le menu tiroir latéral d'administration */}
          <TouchableOpacity
            style={styles.menuIconBtn}
            onPress={open}
            activeOpacity={0.7}
          >
            <Ionicons name="menu" size={24} color={colors.forest} />
          </TouchableOpacity>

          {/* Bloc central : prénom du parent connecté et nom du foyer familial */}
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text
              style={[styles.headerGreeting, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {tr(
                `Bonjour, ${me?.name?.split(' ')[0] || 'Parent'} 👋`,
                `مرحبًا، ${me?.name?.split(' ')[0] || 'الولي'} 👋`,
                `Hello, ${me?.name?.split(' ')[0] || 'Parent'} 👋`
              )}
            </Text>
            <Text
              style={[styles.headerFamily, { textAlign: isRTL ? 'right' : 'left' }]}
            >
              {`${me?.familyName || 'Masrouf'} · ${t('espace_familial')}`}
            </Text>
          </View>

          {/* Bouton cloche redirigeant vers `/notifications` avec pastille rouge si non-lues > 0 */}
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.forest} />
            {/* Point rouge indicateur de notifications non lues */}
            {unreadNotificationsCount > 0 && <View style={styles.notifBadgeDot} />}
          </TouchableOpacity>
        </View>

        {/* CARTE HÉRO VERT FORÊT : SYNTHÈSE DE L'ENVELOPPE ENFANTS DU BUDGET FAMILIAL */}
        <View style={styles.fundCard}>
          {/* Ligne supérieure : badge titre et bouton d'accès rapide « Gérer budget » */}
          <View
            style={[
              styles.fundCardHeader,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {/* Badge translucide de l'enveloppe Enfants */}
            <View style={[styles.fundBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="people-outline" size={15} color={colors.mint} />
              <Text style={styles.fundBadgeText}>
                {tr(
                  'ENVELOPPE ENFANTS · BUDGET DU MOIS',
                  'ميزانية فئة الأطفال · الشهر',
                  'CHILDREN ENVELOPE · MONTHLY BUDGET'
                )}
              </Text>
            </View>
            {/* Bouton pilule vert foncé redirigeant vers l'écran Budgets & Analyses */}
            <TouchableOpacity
              style={[styles.addFundsBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              onPress={() => router.push('/(admin)/budget-analyses')}
              activeOpacity={0.7}
            >
              <Ionicons name="pie-chart-outline" size={15} color={colors.white} />
              <Text style={styles.addFundsBtnText}>
                {tr('Gérer budget', 'الميزانية', 'Manage budget')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Grand chiffre blanc : montant encore disponible à allouer aux enfants ce mois-ci */}
          <Text
            style={[styles.fundBalanceNumber, { textAlign: isRTL ? 'right' : 'left' }]}
          >
            {formatTND(remainingEnfantBudget)}
          </Text>
          {/* Sous-titre explicatif du montant affiché */}
          <Text
            style={[styles.fundBalanceLabel, { textAlign: isRTL ? 'right' : 'left' }]}
          >
            {tr(
              'Disponible ce mois pour les allocations enfants',
              'المبلغ المتبقي المتاح للأطفال من ميزانية الشهر',
              'Available this month for children allowances'
            )}
          </Text>

          {/* Ligne séparatrice translucide */}
          <View style={styles.fundStatsDivider} />

          {/* Bandeau bas en 3 colonnes : Budget catégorie, Déjà alloué, Nombre d'enfants */}
          <View style={[styles.fundStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Colonne 1 : Enveloppe budgétaire prévue pour la catégorie Enfant */}
            <View style={styles.fundStatItem}>
              <Text style={styles.fundStatVal}>
                {formatTND(catEnfantBudget)}
              </Text>
              <Text style={styles.fundStatLbl}>
                {tr('Budget catégorie', 'ميزانية الأطفال', 'Category budget')}
              </Text>
            </View>
            <View style={styles.fundStatSep} />
            {/* Colonne 2 : Montant déjà transféré ou dépensé dans la catégorie Enfant */}
            <View style={styles.fundStatItem}>
              <Text style={styles.fundStatVal}>
                {formatTND(currentEnfantSpent)}
              </Text>
              <Text style={styles.fundStatLbl}>
                {tr('Déjà alloué', 'الموزع للأطفال', 'Already allocated')}
              </Text>
            </View>
            <View style={styles.fundStatSep} />
            {/* Colonne 3 : Effectif total des comptes enfants rattachés au foyer */}
            <View style={styles.fundStatItem}>
              <Text style={styles.fundStatVal}>
                {childrenList.length}
              </Text>
              <Text style={styles.fundStatLbl}>
                {tr('Enfants', 'الأطفال المسجلون', 'Children')}
              </Text>
            </View>
          </View>
        </View>

        {/* ACTIONS RAPIDES : grille de 4 tuiles blanches à pastilles colorées */}
        <View style={[styles.quickActionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {/* Tuile 1 (Bleu) : Ouvre l'écran Enfants pour créer un compte enfant */}
          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push('/(admin)/enfants')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="person-add" size={20} color="#1565C0" />
            </View>
            <Text style={styles.quickActionLabel}>
              {tr('Ajouter Enfant', 'إضافة طفل', 'Add Child')}
            </Text>
          </TouchableOpacity>

          {/* Tuile 2 (Vert menthe) : Accès à la liste complète des enfants */}
          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push('/(admin)/enfants')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#EAF7F0' }]}>
              <Ionicons name="people" size={20} color={colors.forest} />
            </View>
            <Text style={styles.quickActionLabel}>
              {tr('Mes Enfants', 'أطفالي', 'My Children')}
            </Text>
          </TouchableOpacity>

          {/* Tuile 3 (Violet) : Accès aux graphiques et enveloppes budgétaires */}
          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push('/(admin)/budget-analyses')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#F3E5F5' }]}>
              <Ionicons name="pie-chart" size={20} color="#7B1FA2" />
            </View>
            <Text style={styles.quickActionLabel}>{t('budgets')}</Text>
          </TouchableOpacity>

          {/* Tuile 4 (Orange) : Accès au grand livre chronologique du foyer */}
          <TouchableOpacity
            style={styles.quickActionCard}
            onPress={() => router.push('/(admin)/historique')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="time" size={20} color="#E65100" />
            </View>
            <Text style={styles.quickActionLabel}>{tr('Historique', 'السجل', 'History')}</Text>
          </TouchableOpacity>
        </View>

        {/* APERÇU DES ENFANTS DU FOYER : titre + lien « Gérer » + liste ou état vide */}
        <View style={styles.sectionWrap}>
          <View
            style={[
              styles.sectionHeaderRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <SectionTitle style={{ marginBottom: 0 }}>
              {tr(
                `Mes Enfants (${childrenList.length})`,
                `أطفالي (${childrenList.length})`,
                `My Children (${childrenList.length})`
              )}
            </SectionTitle>
            {/* Lien textuel ouvrant la gestion détaillée des comptes enfants */}
            <TouchableOpacity
              onPress={() => router.push('/(admin)/enfants')}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAllText}>{tr('Gérer', 'إدارة', 'Manage')}</Text>
            </TouchableOpacity>
          </View>

          {childrenList.length === 0 ? (
            // État vide : carte blanche incitant le Parent à créer son premier compte enfant
            <View style={styles.emptyCard}>
              {/* Icône de deux personnes en contour ardoise */}
              <Ionicons name="people-outline" size={44} color={colors.gray} />
              {/* Titre d'état vide */}
              <Text style={styles.emptyTitle}>
                {tr('Aucun enfant enregistré', 'لا يوجد أطفال مسجلون', 'No children registered')}
              </Text>
              {/* Explication incitant à la création du premier compte enfant */}
              <Text style={styles.emptySub}>
                {tr(
                  "Créez un compte pour votre enfant afin de lui allouer de l'argent de poche et lui apprendre à gérer son budget.",
                  'أنشئ حساباً لطفلك لتخصيص مصروفه ومساعدته على تعلّم إدارة ميزانيته.',
                  'Create an account for your child to allocate allowance and teach budget skills.'
                )}
              </Text>
              {/* Bouton centré d'ajout d'enfant conforme à la maquette */}
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => router.push('/(admin)/enfants')}
                activeOpacity={0.8}
              >
                {/* Texte blanc du bouton d'action */}
                <Text style={styles.emptyAddBtnText}>
                  {tr('+ Ajouter un enfant', '+ إضافة طفل', '+ Add a child')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            // Liste des cartes résumées de chaque enfant (avatar, nom, email, solde disponible, bouton Donner)
            <View style={{ gap: 10 }}>
              {childrenList.map((ch) => (
                <View
                  key={ch.id}
                  style={[
                    styles.childRowCard,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {/* Avatar circulaire vert pâle de l'enfant */}
                  <View style={styles.childAvatar}>
                    <Ionicons name="person-outline" size={22} color={colors.forest} />
                  </View>

                  {/* Identité et pastille du solde disponible actuel de l'enfant */}
                  <View style={{ flex: 1, marginHorizontal: 10 }}>
                    <Text style={[styles.childName, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {ch.name}
                    </Text>
                    <Text style={[styles.childEmail, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {ch.email}
                    </Text>
                    <View
                      style={[
                        styles.balanceTag,
                        { alignSelf: isRTL ? 'flex-end' : 'flex-start' },
                      ]}
                    >
                      <Text style={styles.balanceTagText}>
                        {tr('Solde dispo : ', 'الرصيد المتاح : ', 'Available: ')}{formatTND(ch.balance || 0)}
                      </Text>
                    </View>
                  </View>

                  {/* Bouton vert forêt « Donner » redirigeant vers l'écran Enfants pour allouer de l'argent */}
                  <TouchableOpacity
                    style={[styles.giveMoneyBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                    onPress={() => router.push('/(admin)/enfants')}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="gift-outline" size={16} color={colors.white} />
                    <Text style={styles.giveMoneyBtnText}>{tr('Donner', 'تحويل', 'Give')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ACTIVITÉ RÉCENTE DE LA FAMILLE : 4 dernières allocations versées aux enfants */}
        <View style={styles.sectionWrap}>
          <View
            style={[
              styles.sectionHeaderRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <SectionTitle style={{ marginBottom: 0 }}>
              {tr('Activité Récente', 'النشاط الأخير', 'Recent Activity')}
            </SectionTitle>
            {/* Lien vers l'historique consolidé complet (`/(admin)/historique`) */}
            <TouchableOpacity
              onPress={() => router.push('/(admin)/historique')}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAllText}>
                {tr('Historique complet', 'السجل الكامل', 'Full history')}
              </Text>
            </TouchableOpacity>
          </View>

          {myAllocations.length === 0 ? (
            // Carte compacte lorsqu'aucune allocation n'a encore été effectuée
            <View style={styles.emptyMiniCard}>
              <Text style={styles.emptyMiniText}>
                {tr(
                  'Aucun transfert d’argent réalisé pour l’instant.',
                  'لم يتم إجراء أي تحويل مالي بعد.',
                  'No money transfers made yet.'
                )}
              </Text>
            </View>
          ) : (
            // Affiche au maximum les 4 dernières allocations avec icône verte et montant négatif en rouge
            <View style={{ gap: 8 }}>
              {myAllocations.slice(0, 4).map((alloc) => (
                <View
                  key={alloc.id}
                  style={[
                    styles.activityItem,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {/* Pastille verte contenant l'icône flèche sortante */}
                  <View style={styles.activityIcon}>
                    <Ionicons name="arrow-up" size={16} color={colors.forest} />
                  </View>
                  {/* Bénéficiaire, motif (ou « Argent de poche ») et date */}
                  <View style={{ flex: 1, marginHorizontal: 8 }}>
                    <Text style={[styles.activityTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {tr(
                        `Allocation à ${alloc.childName}`,
                        `تحويل إلى ${alloc.childName}`,
                        `Allowance to ${alloc.childName}`
                      )}
                    </Text>
                    <Text style={[styles.activitySub, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {alloc.note || tr('Argent de poche', 'مصروف جيب', 'Allowance')} · {alloc.date}
                    </Text>
                  </View>
                  {/* Montant débité affiché avec signe moins en rouge corail/framboise */}
                  <Text style={styles.activityAmount}>
                    −{formatTND(alloc.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

// ============================================================================
// FEUILLE DE STYLES : EN-TÊTE, CARTE ENVELOPPE ENFANTS, TUILES ET LISTES
// ============================================================================
const styles = StyleSheet.create({
  // Marge interne globale de la zone défilable
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  // Ligne d'en-tête familial (menu, accueil, cloche)
  headerRow: {
    alignItems: 'center',
    marginBottom: 16,
  },
  // Bouton circulaire blanc ouvrant le tiroir latéral
  menuIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerGreeting: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forest,
  },
  headerFamily: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  // Bouton circulaire blanc des notifications
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Pastille rouge placée en haut à droite de l'icône cloche
  notifBadgeDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E11D48',
  },
  // Grande carte vert forêt présentant le disponible de l'enveloppe Enfants
  fundCard: {
    backgroundColor: colors.forest,
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  fundCardHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  fundBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  fundBadgeText: {
    color: colors.mint,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  addFundsBtn: {
    // Disposition horizontale de l'icône plus et du libellé
    flexDirection: 'row',
    // Alignement centré sur l'axe vertical
    alignItems: 'center',
    // Espacement horizontal entre l'icône et le texte
    gap: 4,
    // Fond vert foncé identique à la maquette Family Space
    backgroundColor: '#1B4E44',
    // Rembourrage horizontal confortable
    paddingHorizontal: 12,
    // Rembourrage vertical adapté au format pilule
    paddingVertical: 6,
    // Coins arrondis en pilule
    borderRadius: 14,
  },
  addFundsBtnText: {
    // Texte blanc contrasté sur fond vert foncé
    color: colors.white,
    // Taille de police nette
    fontSize: 12,
    // Graisse semi-bold affirmée
    fontWeight: '700',
  },
  fundBalanceNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: 1,
  },
  fundBalanceLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  fundStatsDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: 14,
  },
  fundStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fundStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  fundStatVal: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  fundStatLbl: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.65)',
    marginTop: 2,
  },
  fundStatSep: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
    textAlign: 'center',
  },
  quickActionBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#E11D48',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  quickActionBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
  },
  // Styles hérités / réservés pour d'éventuelles demandes enfants ou modales d'alerte
  requestCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  requestChildAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF3E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestChildName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
  requestReason: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  requestAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: '#E65100',
    marginTop: 2,
  },
  requestBtnCol: {
    gap: 6,
  },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forest,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  childRowCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  childAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EAF7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forest,
  },
  childEmail: {
    fontSize: 11,
    color: colors.gray,
    marginTop: 1,
  },
  balanceTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#EAF7F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  balanceTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
  giveMoneyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forest,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  giveMoneyBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.forest,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: colors.gray,
    textAlign: 'center',
    lineHeight: 18,
    marginVertical: 10,
  },
  emptyAddBtn: {
    // Fond vert forêt officiel
    backgroundColor: colors.forest,
    // Rembourrage horizontal généreux
    paddingHorizontal: 22,
    // Rembourrage vertical
    paddingVertical: 10,
    // Coins arrondis doux
    borderRadius: 10,
    // Espacement supérieur
    marginTop: 6,
  },
  emptyAddBtnText: {
    // Texte blanc contrasté
    color: colors.white,
    // Taille de police nette
    fontSize: 13,
    // Graisse semi-bold affirmée
    fontWeight: '700',
  },
  emptyMiniCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  emptyMiniText: {
    fontSize: 13,
    color: colors.gray,
  },
  activityItem: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EAF7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
  },
  activitySub: {
    fontSize: 11,
    color: colors.gray,
    marginTop: 2,
  },
  activityAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: '#E11D48',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forest,
  },
  modalSub: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  modalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnGroup: {
    gap: 10,
    marginTop: 14,
  },
  warningAlertBox: {
    backgroundColor: '#FEF2F2',
    borderColor: colors.coral,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginVertical: 10,
  },
  warningAlertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.coral,
  },
  warningAlertText: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 18,
  },
});
