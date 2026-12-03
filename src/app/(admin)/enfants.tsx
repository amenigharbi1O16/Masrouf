/**
 * FICHIER : src/app/(admin)/enfants.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-005-ENFANTS
 * ÉCRAN : GESTION DES COMPTES ENFANTS (Children Management)
 *
 * MISSION DU FICHIER :
 * Permettre au parent tuteur :
 * 1. De visualiser la liste de tous ses enfants rattachés avec leur solde disponible et allocations reçues.
 * 2. De créer un compte enfant indépendant avec identifiants de connexion dédiés (email et mot de passe).
 * 3. De sécuriser la transmission des identifiants au parent pour que l'enfant puisse se connecter seul.
 * 4. D'allouer rapidement de l'argent de poche directement depuis la fiche de chaque enfant (avec alerte en cas de dépassement d'enveloppe).
 * 5. De réinitialiser le mot de passe d'un enfant et consulter sa progression budgétaire sur 4 mois.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Est l'écran central d'administration des profils enfants du foyer : création des accès,
 * versements d'argent de poche reliés à la catégorie canonique « Enfant », gestion de secours
 * des mots de passe et suivi mensuel agrégé respectant la vie privée des achats de l'enfant.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - En-tête avec compteur « Mes Enfants (N) » et bouton vert forêt « Ajouter un enfant ».
 * - Carte d'état vide si aucun enfant n'est rattaché, ou liste des cartes enfants contenant :
 *   - Avatar vert menthe, nom, email, date d'inscription et badge « Enfant ».
 *   - Grille 3 colonnes : Alloué, Dépensé (corail), Restant, plus une jauge de consommation.
 *   - Deux boutons d'action : « Donner de l'argent » (vert forêt) et « Réinitialiser mot de passe » (menthe).
 *   - Un panneau accordéon « Progression & Comparaison des mois » affichant les 4 derniers mois SQLite.
 * - 5 fenêtres modales superposées : création de compte, affichage des identifiants créés,
 *   allocation d'argent avec bandeau d'alerte de dépassement rouge, saisie de nouveau mot de passe
 *   temporaire, et confirmation des nouveaux identifiants réinitialisés.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes des fiches, boutons, alertes et modales.
 * - `expo-router` (`useRouter`) : navigation retour vers les onglets principaux (`/(tabs)`).
 * - `react` (`useState`, `React.useMemo`) : états des 5 modales, accordéon et calculs budgétaires mémorisés.
 * - `react-native` (`Alert`, `Modal`, `ScrollView`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : UI et popups.
 * - `@/components/Screen`, `@/components/ui`, `@/constants/theme`, `@/state/store`, `@/state/types`.
 * - `@/utils/format`, `@/utils/i18n`, `@/utils/security`, `@/utils/categoryMatching`.
 */

// Icônes vectorielles Ionicons (ajout personne, billet, clé, calendrier, coche, avertissement, croix)
import { Ionicons } from '@expo/vector-icons';
// Hook Expo Router permettant au bouton retour de renvoyer vers l'accueil `(tabs)`
import { useRouter } from 'expo-router';
// Bibliothèque React : `useState` gère les 5 modales et l'accordéon ; `React.useMemo` mémorise budget et dépenses Enfant
import React, { useState } from 'react';
// Primitives React Native : `Alert` (confirmation virement), `Modal` (5 fenêtres superposées), `ScrollView`, styles et éléments visuels
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
// Conteneur clavier sécurisé multi-plateforme (Android / iOS / Web) + verrou directionnel LTR pour modales
import { KeyboardModalContainer } from '@/components/KeyboardModalContainer';
// Gabarit d'écran Masrouf : fond crème, zone sûre, barre de titre traduite et bouton retour
import { Screen } from '@/components/Screen';
// Composants UI atomiques : `AlertBanner` (erreurs), `Body`, `Button`, `Eyebrow`, `Input` (formulaires modales), `SectionTitle`
import { AlertBanner, Body, Button, Eyebrow, Input, SectionTitle } from '@/components/ui';
// Palette officielle (`forest`, `mint`, `coral`, `warm`, `white`, `gray`, `muted`, `border`) et rayons (`radius`)
import { colors, radius } from '@/constants/theme';
// Store applicatif exposant `db`, le Parent connecté `me` et les actions `createChild`, `allocateMoney`, `resetChildPassword`
import { useStore } from '@/state/store';
// Type TypeScript `User` utilisé pour typer l'enfant ciblé lors d'un virement ou d'une réinitialisation
import type { User } from '@/state/types';
// Utilitaires de formatage : `formatTND` (montants en DT à 3 décimales) et `todayISO` (date du jour pour détecter le budget actif)
import { formatTND, todayISO } from '@/utils/format';
// Hook d'internationalisation fournissant `t()` et `isRTL` (adaptation visuelle droite-à-gauche en arabe)
import { useTranslation } from '@/utils/i18n';
// Utilitaires de sécurité : `isValidGmail` valide le format Gmail à la création (`passwordChecks` importé du module sécurité)
import { isValidGmail, passwordChecks } from '@/utils/security';
// Utilitaires d'identification de la catégorie canonique « Enfant » (`children`) pour calculer l'enveloppe disponible
import {
  isChildrenCategory,
  findEnfantCategory,
  CANONICAL_ENFANT_ID,
  CANONICAL_ENFANT_NAME,
} from '@/utils/categoryMatching';

/**
 * MISSION DE L'ÉCRAN : ChildrenScreen
 *   Gère le cycle de vie complet des comptes enfants du foyer (création, allocation
 *   budgétaire avec contrôle de dépassement, réinitialisation du mot de passe et suivi 4 mois).
 */
export default function ChildrenScreen() {
  // Routeur Expo utilisé pour revenir vers `/(tabs)` depuis la barre d'en-tête
  const router = useRouter();
  // Base locale SQLite, profil Parent (`me`) et actions d'écriture du store
  const { db, me, actions } = useStore();
  // Traductions, sens de lecture et langue active pour un rendu complet FR / AR / EN
  const { t, isRTL, langue } = useTranslation();

  // Helper trilingue léger garantissant aucun texte résiduel d'une autre langue
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // États de la modale de création d'un nouveau compte Enfant (formulaire + erreur + chargement)
  const [createModal, setCreateModal] = useState(false);
  const [childName, setChildName] = useState('');
  const [childEmail, setChildEmail] = useState('');
  const [childPassword, setChildPassword] = useState('');
  const [childError, setChildError] = useState('');
  const [createBusy, setCreateBusy] = useState(false);

  // État de la modale d'affichage sécurisé des identifiants juste après la création du compte enfant
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    pass: string;
  } | null>(null);

  // États de la modale « Donner de l'argent » (allocation à un enfant + avertissement si dépassement d'enveloppe)
  const [giveModal, setGiveModal] = useState(false);
  const [selectedChild, setSelectedChild] = useState<User | null>(null);
  const [giveAmount, setGiveAmount] = useState('');
  const [giveNote, setGiveNote] = useState('');
  const [giveError, setGiveError] = useState('');
  const [giveBusy, setGiveBusy] = useState(false);
  const [showOverBudgetWarning, setShowOverBudgetWarning] = useState(false);

  // États de la modale de réinitialisation du mot de passe d'un enfant existant
  const [resetModal, setResetModal] = useState(false);
  const [childToReset, setChildToReset] = useState<User | null>(null);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  // État de la modale récapitulative affichant le nouveau mot de passe temporaire après réinitialisation
  const [resetSuccessCreds, setResetSuccessCreds] = useState<{
    name: string;
    email: string;
    pass: string;
  } | null>(null);


  // Bornes calendaires du mois courant pour calculer l'enveloppe « Enfant » restante avant un virement
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const startOfMonth = `${currentMonthKey}-01`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const endOfMonth = `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`;

  // Détection de la catégorie canonique « Enfant » dans le référentiel local
  const catEnfant = findEnfantCategory(db.categories);
  const catEnfantId = catEnfant?.id || CANONICAL_ENFANT_ID;

  // Budget actif du Parent pour le mois courant (ou période couvrant aujourd'hui)
  const activeBudget =
    db.budgets.find((b) => b.userId === me?.id && b.start.slice(0, 7) === currentMonthKey) ||
    db.budgets.find((b) => b.userId === me?.id && b.start <= todayISO() && b.end >= todayISO()) ||
    db.budgets.find((b) => b.userId === me?.id);

  // Budget familial du mois courant (table `family_budgets`) utilisé en complément si besoin
  const familyBudget = db.familyBudgets?.find(
    (b) => b.parentId === me?.id && (b.month === currentMonthKey || b.start === startOfMonth)
  );

  // Somme mémorisée des enveloppes prévues pour la catégorie Enfant dans le budget du Parent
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

  // Somme mémorisée des montants déjà dépensés ou alloués dans la catégorie Enfant ce mois-ci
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

  // Reliquat disponible dans l'enveloppe Enfant avant alerte de dépassement
  const remainingEnfantBudget = Math.max(0, catEnfantBudget - currentEnfantSpent);

  // Liste filtrée des comptes enfants rattachés au Parent ou au même foyer
  const childrenList = db.users.filter(
    (u) => u.role === 'child' && (u.parentId === me?.id || u.familyId === me?.familyId)
  );

  // État dictionnaire mémorisant quels accordéons d'historique mensuel sont dépliés (`{ [childId]: boolean }`)
  const [expandedChildHistory, setExpandedChildHistory] = useState<Record<string, boolean>>({});

  /**
   * MISSION DE LA FONCTION : toggleChildHistory
   *   Déplie ou replie le volet d'historique budgétaire sur 4 mois d'un enfant donné.
   */
  const toggleChildHistory = (childId: string) => {
    setExpandedChildHistory((prev) => ({
      ...prev,
      [childId]: !prev[childId],
    }));
  };

  /**
   * MISSION DE LA FONCTION : getChildMonthlyHistory
   *   Calcule à partir des tables SQLite locales (budgets, allocations, dépenses, achats)
   *   les totaux mensuels agrégés des 4 derniers mois pour un enfant (alloué, dépensé, restant, %).
   *   Respecte la vie privée : aucun libellé d'achat ou dépense individuelle n'est retourné.
   */
  const getChildMonthlyHistory = (childId: string) => {
    const months = [];
    const baseDate = new Date();
    for (let i = 0; i < 4; i++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const mStart = `${mKey}-01`;
      const mEnd = `${mKey}-${String(lastDay).padStart(2, '0')}`;

      // Budget de l'enfant pour ce mois
      const b = db.budgets.find(
        (bg) => bg.userId === childId && bg.start <= mEnd && bg.end >= mStart
      );

      // Allocations reçues pour ce mois
      const allocsInMonth = db.allocations
        .filter((a) => a.childId === childId && a.date >= mStart && a.date <= mEnd)
        .reduce((s, a) => s + a.amount, 0);

      const allocated = b?.total || allocsInMonth;

      // Dépenses de l'enfant pour ce mois
      const eTot = db.expenses
        .filter((e) => e.userId === childId && e.date >= mStart && e.date <= mEnd)
        .reduce((s, e) => s + e.amount, 0);

      // Achats de l'enfant pour ce mois
      const pTot = db.purchases
        .filter((p) => p.userId === childId && p.date >= mStart && p.date <= mEnd)
        .reduce((s, p) => s + p.price, 0);

      const spent = eTot + pTot;
      const remaining = Math.max(0, allocated - spent);
      const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

      const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
      const monthNamesAr = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      const monthLabel = isRTL
        ? `${monthNamesAr[d.getMonth()]} ${d.getFullYear()}`
        : `${monthNames[d.getMonth()]} ${d.getFullYear()}`;

      months.push({
        monthKey: mKey,
        monthLabel,
        allocated,
        spent,
        remaining,
        pct,
      });
    }
    return months;
  };

  /**
   * MISSION DE LA FONCTION : handleOpenCreate
   *   Réinitialise le formulaire et ouvre la modale de création d'un nouveau compte Enfant.
   */
  const handleOpenCreate = () => {
    // Remise à zéro des champs nom, Gmail, mot de passe et message d'erreur
    setChildName('');
    setChildEmail('');
    setChildPassword('');
    setChildError('');
    // Ouverture de la modale bottom sheet de création
    setCreateModal(true);
  };

  /**
   * MISSION DE LA FONCTION : submitCreateChild
   *   Valide nom, email Gmail et mot de passe (>= 8 caractères), appelle `actions.createChild`
   *   pour créer le compte Enfant rattaché au Parent en SQLite, puis ouvre la modale des identifiants.
   */
  const submitCreateChild = async () => {
    // Vérification du nom non vide
    if (!childName.trim()) {
      setChildError(t('erreur_nom_requis'));
      return;
    }

    // Vérification du format Gmail strict imposé à la création
    if (!isValidGmail(childEmail.trim())) {
      setChildError(t('erreur_email_gmail_requis'));
      return;
    }

    // Vérification de la longueur minimale du mot de passe (8 caractères)
    if (childPassword.length < 8) {
      setChildError(
        tr(
          'Le mot de passe doit contenir au moins 8 caractères.',
          'يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل.',
          'Password must contain at least 8 characters.'
        )
      );
      return;
    }

    // Verrouillage du bouton pendant la persistance SQLite et le hachage SHA-256
    setCreateBusy(true);
    setChildError('');

    const res = await actions.createChild(
      childName.trim(),
      childEmail.trim(),
      childPassword
    );

    setCreateBusy(false);

    if (!res.ok) {
      // Affiche l'erreur métier renvoyée par le store (ex. email déjà utilisé)
      setChildError(
        res.error ??
          tr(
            'Erreur lors de la création du compte enfant.',
            'حدث خطأ أثناء إنشاء حساب الطفل.',
            'Error creating the child account.'
          )
      );
    } else {
      // Ferme le formulaire puis affiche la carte récapitulative des identifiants au Parent
      setCreateModal(false);
      setCreatedCredentials({
        name: childName.trim(),
        email: childEmail.trim().toLowerCase(),
        pass: childPassword,
      });
    }
  };

  /**
   * MISSION DE LA FONCTION : handleOpenGive
   *   Ouvre la modale d'allocation financière (« Donner de l'argent ») ciblée sur l'enfant sélectionné.
   */
  const handleOpenGive = (ch: User) => {
    // Cible l'enfant bénéficiaire et réinitialise montant, motif, erreur et bannière de dépassement
    setSelectedChild(ch);
    setGiveAmount('');
    setGiveNote('');
    setGiveError('');
    setShowOverBudgetWarning(false);
    setGiveModal(true);
  };

  /**
   * MISSION DE LA FONCTION : executeAllocation
   *   Exécute l'allocation vers l'enfant dans SQLite (`family_allocation`, mise à jour `user` et `budget` enfant)
   *   via `actions.allocateMoney`, puis affiche une alerte confirmant le transfert (avec mention éventuelle de dépassement).
   */
  const executeAllocation = async (num: number) => {
    // Garde anti-double clic ou absence de bénéficiaire sélectionné
    if (!selectedChild || giveBusy) return;
    setGiveBusy(true);
    setGiveError('');

    try {
      // Exécute le crédit sur le solde de l'enfant et enregistre la dépense dans la catégorie Enfant du Parent
      const res = await actions.allocateMoney(
        selectedChild.id,
        num,
        giveNote.trim() || undefined
      );

      if (!res.ok) {
        setGiveError(res.error ?? 'Erreur lors de l’allocation.');
      } else {
        // Ferme la modale et notifie le succès via une boîte native (précise si l'enveloppe Enfant est dépassée)
        setGiveModal(false);
        setShowOverBudgetWarning(false);
        const isExceeded = (catEnfantBudget > 0 && currentEnfantSpent + num > catEnfantBudget) || catEnfantBudget === 0;
        Alert.alert(
          isRTL ? 'تأكيد العملية' : 'Allocation réussie',
          isRTL
            ? `تم تحويل ${formatTND(num)} إلى ${selectedChild.name}.${isExceeded ? ' تم تسجيل التحويل مع تجاوز الميزانية وسيعرض باللون الأحمر في التحليلات.' : ''}`
            : `${formatTND(num)} ont été crédités sur le solde de ${selectedChild.name}.${isExceeded ? ' (Dépassement enregistré et visible en rouge dans les analyses)' : ''}`
        );
      }
    } finally {
      setGiveBusy(false);
    }
  };

  /**
   * MISSION DE LA FONCTION : submitGiveMoney
   *   Valide le montant saisi (> 0) et contrôle s'il dépasse l'enveloppe « Enfant » du Parent.
   *   En cas de dépassement non confirmé, bascule l'état `showOverBudgetWarning` avant d'appeler `executeAllocation`.
   */
  const submitGiveMoney = async () => {
    if (!selectedChild || giveBusy) return;
    // Normalise la virgule décimale et vérifie un montant strictement positif
    const num = parseFloat(giveAmount.replace(',', '.'));
    if (isNaN(num) || num <= 0) {
      setGiveError(isRTL ? 'الرجاء إدخال مبلغ صحيح أكبر من صفر.' : 'Veuillez saisir un montant valide supérieur à 0.');
      return;
    }

    // Projection du cumul mensuel dans la catégorie Enfant après ce virement
    const projectedSpent = currentEnfantSpent + num;
    const willExceed = (catEnfantBudget > 0 && projectedSpent > catEnfantBudget) || catEnfantBudget === 0;

    // Avertir le parent en deux étapes si le montant dépasse le budget alloué à la catégorie Enfants (ou si budget = 0)
    if (willExceed && !showOverBudgetWarning) {
      setShowOverBudgetWarning(true);
      return;
    }

    // Allocation validée (ou confirmation de dépassement acceptée par le Parent)
    await executeAllocation(num);
  };

  /**
   * MISSION DE LA FONCTION : handleOpenReset
   *   Ouvre le formulaire modal de réinitialisation du mot de passe de l'enfant ciblé.
   */
  const handleOpenReset = (ch: User) => {
    // Sélection de l'enfant à réinitialiser
    setChildToReset(ch);
    // Mot de passe temporaire par défaut suggéré
    setNewTempPassword('Masrouf2026!');
    // Réinitialisation de l'erreur éventuelle
    setResetError('');
    // Affichage de la boîte modale
    setResetModal(true);
  };

  /**
   * MISSION DE LA FONCTION : submitResetPassword
   *   Exécute la mise à jour du mot de passe de l'enfant dans SQLite via le store.
   */
  const submitResetPassword = async () => {
    // Si aucun enfant ciblé, abandon immédiat
    if (!childToReset) return;
    // Contrôle de longueur minimale (8 caractères)
    if (newTempPassword.length < 8) {
      setResetError(
        tr(
          'Le mot de passe doit contenir au moins 8 caractères.',
          'يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل.',
          'Password must contain at least 8 characters.'
        )
      );
      return;
    }

    // Indicateur de chargement actif
    setResetBusy(true);
    // Réinitialisation de l'erreur
    setResetError('');

    // Appel à l'action de réinitialisation sécurisée
    const res = await actions.resetChildPassword(childToReset.id, newTempPassword);
    // Fin du chargement
    setResetBusy(false);

    // En cas d'erreur
    if (!res.ok) {
      setResetError(
        res.error ??
          tr(
            'Erreur lors de la réinitialisation.',
            'حدث خطأ أثناء إعادة تعيين كلمة المرور.',
            'Error resetting the password.'
          )
      );
    } else {
      // Fermeture du modal de saisie
      setResetModal(false);
      // Affichage du modal récapitulatif des nouveaux identifiants pour le parent
      setResetSuccessCreds({
        name: childToReset.name,
        email: childToReset.email,
        pass: newTempPassword,
      });
    }
  };

  return (
    // Gabarit de page standard avec titre « Enfants » et bouton retour vers `/(tabs)`
    <Screen title={t('enfants')} back onBack={() => router.replace('/(tabs)')}>
      {/* Surtitre en majuscules aligné selon le sens de lecture */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {tr(
          'FOYER & FAMILLE · GESTION DES ENFANTS',
          'الأسرة والعائلة · إدارة حسابات الأطفال',
          'HOUSEHOLD & FAMILY · CHILDREN MANAGEMENT'
        )}
      </Eyebrow>

      {/* En-tête de section : titre avec compteur et bouton vert forêt « Ajouter un enfant » */}
      <View
        style={[
          styles.headerRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <SectionTitle style={{ marginBottom: 0, flex: 1, textAlign: isRTL ? 'right' : 'left' }}>
          {tr(
            `Mes Enfants (${childrenList.length})`,
            `أطفالي (${childrenList.length})`,
            `My Children (${childrenList.length})`
          )}
        </SectionTitle>

        {/* Bouton pilule vert forêt ouvrant la modale de création d'un compte enfant */}
        <TouchableOpacity
          style={[styles.addBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          onPress={handleOpenCreate}
          activeOpacity={0.8}
        >
          <Ionicons name="person-add" size={18} color={colors.white} />
          <Text style={styles.addBtnText}>
            {tr('Ajouter un enfant', 'إضافة طفل', 'Add child')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Paragraphe introductif rappelant le rôle éducatif des comptes enfants */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 16 }}>
        {tr(
          'Chaque enfant dispose de son propre compte sécurisé pour suivre son argent de poche et apprendre à gérer son budget en autonomie.',
          'يمتلك كل طفل حسابه الآمن لمتابعة مصروفه وتعلّم إدارة ميزانيته باستقلالية.',
          'Each child has a secure account to track their allowance and learn to manage their budget independently.'
        )}
      </Body>

      {/* LISTE DES CARTES ENFANTS : état vide illustré ou cartes détaillées par enfant */}
      {childrenList.length === 0 ? (
        // Carte d'état vide centrée avec icône grise et bouton de création rapide
        <View style={styles.emptyCard}>
          <Ionicons name="people-outline" size={48} color={colors.gray} />
          <Text style={styles.emptyTitle}>
            {tr('Aucun enfant pour le moment', 'لا يوجد أطفال حالياً', 'No children yet')}
          </Text>
          <Text style={styles.emptySub}>
            {tr(
              'Cliquez sur le bouton ci-dessous pour créer le premier compte enfant de votre foyer.',
              'اضغط على الزر أدناه لإنشاء أول حساب طفل لعائلتك.',
              'Tap the button below to create your household’s first child account.'
            )}
          </Text>
          <Button
            label={tr('+ Ajouter un enfant', '+ إضافة طفل', '+ Add a child')}
            onPress={handleOpenCreate}
          />
        </View>
      ) : (
        // Liste verticale des cartes individuelles de chaque enfant rattaché
        <View style={{ gap: 14 }}>
          {childrenList.map((ch) => {
            // Recherche du budget personnel actif de l'enfant dans la base
            const chBudget =
              db.budgets.find(
                (b) => b.userId === ch.id && b.start <= todayISO() && todayISO() <= b.end
              ) || db.budgets.find((b) => b.userId === ch.id);
            // Montant total alloué à l'enfant sur la période
            const allocated = chBudget?.total || ch.allocatedTotal || 0;
            // Somme des dépenses directes de l'enfant sur la période
            const chExpenses = db.expenses
              .filter((e) => e.userId === ch.id && (chBudget ? e.date >= chBudget.start && e.date <= chBudget.end : true))
              .reduce((s, e) => s + e.amount, 0);
            // Somme des achats de produits de l'enfant sur la période
            const chPurchases = db.purchases
              .filter((p) => p.userId === ch.id && (chBudget ? p.date >= chBudget.start && p.date <= chBudget.end : true))
              .reduce((s, p) => s + p.price, 0);
            // Total cumulé dépensé par l'enfant
            const spent = chExpenses + chPurchases;
            // Solde disponible restant (jamais négatif à l'affichage)
            const remaining = Math.max(0, allocated - spent);
            // Pourcentage budgétaire consommé utilisé pour la jauge et le libellé
            const pct = allocated > 0 ? Math.round((spent / allocated) * 100) : 0;

            return (
              // Carte blanche ombrée regroupant identité, compteurs, jauge, boutons et historique 4 mois
              <View key={ch.id} style={styles.childCard}>
                {/* Haut de carte : avatar circulaire menthe, nom/email/date d'inscription et badge « Enfant » */}
                <View
                  style={[
                    styles.childCardTop,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <View style={styles.childAvatarWrap}>
                    <Ionicons name="person" size={26} color={colors.forest} />
                  </View>

                  <View style={{ flex: 1, marginHorizontal: 12 }}>
                    <Text style={[styles.childCardName, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {ch.name}
                    </Text>
                    <Text style={[styles.childCardEmail, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {ch.email}
                    </Text>
                    <Text style={[styles.childCardDate, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {tr(
                        `Inscrit le ${ch.createdAt?.split('T')[0] || 'Récemment'}`,
                        `مسجل في ${ch.createdAt?.split('T')[0] || 'حديثاً'}`,
                        `Joined ${ch.createdAt?.split('T')[0] || 'Recently'}`
                      )}
                    </Text>
                  </View>

                  {/* Badge descriptif du compte enfant sans mention d'état de blocage */}
                  <View style={styles.childBadge}>
                    <Text style={styles.childBadgeText}>{t('compte_enfant') || tr('Enfant', 'طفل', 'Child')}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                {/* Synthèse budgétaire en 3 colonnes : Alloué (vert forêt), Dépensé (corail), Restant (vert forêt) */}
                <View style={[styles.statsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.statCol}>
                    <Text style={styles.statLabel}>{tr('Alloué', 'المخصّص', 'Allocated')}</Text>
                    <Text style={styles.statValAllocated}>
                      {formatTND(allocated)}
                    </Text>
                  </View>

                  <View style={styles.statSep} />

                  <View style={styles.statCol}>
                    <Text style={styles.statLabel}>{tr('Dépensé', 'المصروف', 'Spent')}</Text>
                    <Text style={styles.statValSpent}>
                      {formatTND(spent)}
                    </Text>
                  </View>

                  <View style={styles.statSep} />

                  <View style={styles.statCol}>
                    <Text style={styles.statLabel}>{tr('Restant', 'المتبقي', 'Remaining')}</Text>
                    <Text style={styles.statValBalance}>
                      {formatTND(remaining)}
                    </Text>
                  </View>
                </View>

                {/* Barre horizontale de progression du budget de l'enfant (devient rouge corail si > 100 %) */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.min(pct, 100)}%` },
                        pct > 100 && { backgroundColor: colors.coral },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.progressPctText,
                      { textAlign: isRTL ? 'left' : 'right' },
                      pct > 100 && { color: colors.coral },
                    ]}
                  >
                    {tr(`${pct}% consommé`, `مستهلك ${pct}%`, `${pct}% used`)}
                  </Text>
                </View>

                {/* Actions disponibles pour le parent : allouer de l'argent ou réinitialiser le mot de passe */}
                <View style={styles.actionRow}>
                  {/* Bouton vert forêt ouvrant la modale d'allocation (« Donner de l'argent ») */}
                  <TouchableOpacity
                    style={[styles.giveBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                    onPress={() => handleOpenGive(ch)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="cash-outline" size={16} color={colors.white} />
                    <Text style={styles.giveBtnText}>
                      {tr("Donner de l'argent", 'منح مصروف', 'Give allowance')}
                    </Text>
                  </TouchableOpacity>

                  {/* Bouton vert menthe ouvrant la modale de réinitialisation du mot de passe */}
                  <TouchableOpacity
                    style={[styles.resetPwBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                    onPress={() => handleOpenReset(ch)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="key-outline" size={16} color={colors.forest} />
                    <Text style={styles.resetPwBtnText}>
                      {tr('Réinitialiser mot de passe', 'إعادة تعيين كلمة المرور', 'Reset password')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Bouton accordéon pour afficher ou masquer l'historique budgétaire sur les 4 derniers mois */}
                <TouchableOpacity
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 10,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: '#F4F7F6',
                    gap: 6,
                  }}
                  onPress={() => toggleChildHistory(ch.id)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={expandedChildHistory[ch.id] ? 'chevron-up' : 'calendar-outline'}
                    size={16}
                    color={colors.forest}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.forest }}>
                    {expandedChildHistory[ch.id]
                      ? (isRTL ? 'إخفاء المقارنة الشهرية' : 'Masquer la comparaison mensuelle')
                      : (isRTL ? 'مقارنة الأشهر السابقة والتقدم' : 'Progression & Comparaison des mois')}
                  </Text>
                </TouchableOpacity>

                {/* Vue dépliante de comparaison des 4 derniers mois (totaux SQLite agrégés sans achats privés) */}
                {expandedChildHistory[ch.id] && (
                  <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E8ECEF', gap: 10 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.forest, textAlign: isRTL ? 'right' : 'left' }}>
                      {isRTL ? 'سجل الأشهر السابقة (SQLite)' : 'Historique des 4 derniers mois (SQLite)'}
                    </Text>

                    {getChildMonthlyHistory(ch.id).map((hm) => (
                      // Carte compacte pour un mois civil : libellé mois, % consommé, mini-jauge et Alloué/Dépensé/Restant
                      <View
                        key={hm.monthKey}
                        style={{
                          backgroundColor: '#FAFCFB',
                          borderRadius: 10,
                          padding: 10,
                          borderWidth: 1,
                          borderColor: '#EDF2F0',
                          gap: 6,
                        }}
                      >
                        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.forest }}>
                            {hm.monthLabel}
                          </Text>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '800',
                              color: hm.pct > 100 ? colors.coral : colors.forest,
                            }}
                          >
                            {hm.pct}% consommé
                          </Text>
                        </View>

                        {/* Mini-barre de progression mensuelle (corail si > 100 %, vert forêt sinon) */}
                        <View style={{ height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                          <View
                            style={{
                              height: '100%',
                              width: `${Math.min(hm.pct, 100)}%`,
                              backgroundColor: hm.pct > 100 ? colors.coral : colors.forest,
                            }}
                          />
                        </View>

                        {/* Ligne de synthèse des montants Alloué / Dépensé / Restant du mois */}
                        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 11, color: colors.gray }}>
                            {isRTL ? 'المخصص : ' : 'Alloué : '}{formatTND(hm.allocated)}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.gray }}>
                            {isRTL ? 'المصروف : ' : 'Dépensé : '}{formatTND(hm.spent)}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.forest, fontWeight: '600' }}>
                            {isRTL ? 'المتبقي : ' : 'Restant : '}{formatTND(hm.remaining)}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* MODALE 1 — CRÉATION ENFANT : bottom sheet défilant avec protection clavier multi-plateforme */}
      <Modal
        visible={createModal}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateModal(false)}
      >
        <KeyboardModalContainer visible={createModal} placement="bottom">
          <View style={styles.sheet}>
            {/* En-tête de la modale création : titre et bouton croix de fermeture */}
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.modalTitle, { flex: 1, textAlign: isRTL ? 'right' : 'left' }]}>
                {tr('Ajouter un enfant', 'إضافة حساب طفل', 'Add a child')}
              </Text>
              <TouchableOpacity
                onPress={() => setCreateModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={colors.forest} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={styles.modalScrollBody}
            >
              {/* Bannière d'erreur rouge si nom manquant, email non-Gmail ou mot de passe < 8 caractères */}
              {childError ? (
                <AlertBanner tone="danger" title={t('erreur')} detail={childError} />
              ) : null}

              {/* Champ texte : nom complet de l'enfant */}
              <Input
                label={tr("Nom complet de l'enfant", 'الاسم الكامل للطفل', "Child's full name")}
                value={childName}
                onChangeText={(txt) => {
                  setChildName(txt);
                  setChildError('');
                }}
                placeholder={tr('Ex: Youssef Ben Ali', 'مثال: يوسف بن علي', 'Ex: Youssef Ben Ali')}
                autoFocus
              />

              {/* Champ email Gmail dédié à la connexion autonome de l'enfant */}
              <Input
                label={tr(
                  'Adresse email de connexion (Gmail)',
                  'البريد الإلكتروني للدخول (Gmail)',
                  'Sign-in email address (Gmail)'
                )}
                value={childEmail}
                onChangeText={(txt) => {
                  setChildEmail(txt);
                  setChildError('');
                }}
                keyboardType="email-address"
                placeholder="youssef.enfant@gmail.com"
              />

              {/* Champ mot de passe masqué (minimum 8 caractères requis) */}
              <Input
                label={tr(
                  'Mot de passe initial (8+ caractères)',
                  'كلمة المرور الأولية (8 أحرف على الأقل)',
                  'Initial password (8+ chars)'
                )}
                value={childPassword}
                onChangeText={(txt) => {
                  setChildPassword(txt);
                  setChildError('');
                }}
                secure
                placeholder={tr('Mot de passe secret', 'كلمة المرور السرية', 'Secret password')}
              />

              {/* Boutons de soumission (avec état de chargement) et d'annulation */}
              <View style={styles.modalBtnGroup}>
                <Button
                  label={tr('Créer le compte enfant', 'إنشاء حساب الطفل', 'Create child account')}
                  onPress={submitCreateChild}
                  loading={createBusy}
                />
                <Button
                  label={t('annuler')}
                  variant="secondary"
                  onPress={() => setCreateModal(false)}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>

      {/* MODALE 2 — SUCCÈS & IDENTIFIANTS : carte centrée défilante sur petits écrans */}
      <Modal
        visible={!!createdCredentials}
        transparent
        animationType="fade"
        onRequestClose={() => setCreatedCredentials(null)}
      >
        <KeyboardModalContainer visible={!!createdCredentials} placement="center">
          <View style={styles.credCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.credCardScroll}
            >
              {/* Icône coche verte de validation */}
              <View style={styles.credIconWrap}>
                <Ionicons name="checkmark-circle" size={44} color={colors.forest} />
              </View>

              <Text style={styles.credTitle}>
                {tr('Compte Enfant Créé !', 'تم إنشاء حساب الطفل!', 'Child Account Created!')}
              </Text>
              <Text style={styles.credSub}>
                {tr(
                  "Transmettez ces identifiants à votre enfant pour qu'il puisse se connecter à son Espace Enfant sur son téléphone :",
                  'سلّم هذه البيانات لطفلك ليتمكن من تسجيل الدخول إلى مساحته الخاصة على هاتفه:',
                  'Share these credentials with your child so they can sign in on their phone:'
                )}
              </Text>

              {/* Encadré beige crème affichant les 3 informations de connexion en clair une seule fois */}
              <View style={styles.credBox}>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Nom :', 'الاسم:', 'Name:')}</Text>
                  <Text style={styles.credValue}>{createdCredentials?.name}</Text>
                </View>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Email :', 'البريد:', 'Email:')}</Text>
                  <Text style={styles.credValue}>{createdCredentials?.email}</Text>
                </View>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Mot de passe :', 'كلمة المرور:', 'Password:')}</Text>
                  <Text style={[styles.credValue, { fontWeight: '800' }]}>
                    {createdCredentials?.pass}
                  </Text>
                </View>
              </View>

              {/* Bouton de fermeture de la carte d'identifiants */}
              <View style={{ width: '100%' }}>
                <Button
                  label={tr("C'est noté, fermer", 'تم الحفظ، إغلاق', 'Got it, close')}
                  onPress={() => setCreatedCredentials(null)}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>

      {/* MODALE 3 — ALLOCATION (« DONNER DE L'ARGENT ») + ALERTE DÉPASSEMENT D'ENVELOPPE ENFANT */}
      <Modal
        visible={giveModal}
        transparent
        animationType="slide"
        onRequestClose={() => setGiveModal(false)}
      >
        <KeyboardModalContainer visible={giveModal} placement="bottom">
          <View style={styles.sheet}>
            {/* En-tête : prénom de l'enfant bénéficiaire + rappel du budget et disponible de la catégorie Enfant */}
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr(
                    `Allouer à ${selectedChild?.name}`,
                    `تخصيص مصروف لـ ${selectedChild?.name}`,
                    `Allocate to ${selectedChild?.name}`
                  )}
                </Text>
                <Text style={[styles.modalSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Budget catégorie Enfant : ', 'ميزانية فئة الأطفال : ', 'Child category budget: ')}
                  <Text style={{ fontWeight: '700', color: colors.forest }}>
                    {formatTND(catEnfantBudget)}
                  </Text>
                  {` · ${tr('Disponible : ', 'المتبقي : ', 'Available: ')}`}
                  <Text
                    style={{
                      fontWeight: '700',
                      color: remainingEnfantBudget > 0 ? colors.forest : colors.coral,
                    }}
                  >
                    {formatTND(remainingEnfantBudget)}
                  </Text>
                </Text>
              </View>
              {/* Bouton croix réinitialisant aussi l'état d'avertissement de dépassement */}
              <TouchableOpacity
                onPress={() => {
                  setGiveModal(false);
                  setShowOverBudgetWarning(false);
                }}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={colors.forest} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={styles.modalScrollBody}
            >
              {/* Bannière d'erreur rouge si le montant saisi est vide, <= 0 ou en cas d'échec store */}
              {giveError ? (
                <AlertBanner tone="danger" title={t('erreur')} detail={giveError} />
              ) : null}

              {/* ALERTE DÉPASSEMENT : encadré rouge affiché si le virement dépasse l'enveloppe Enfant ou si aucun budget Enfant n'est défini */}
              {showOverBudgetWarning ? (
                <View style={styles.warningAlertBox}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Ionicons name="warning" size={18} color={colors.coral} />
                    <Text style={[styles.warningAlertTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {tr(
                        'Attention : Dépassement du budget Enfant',
                        'تنبيه : تجاوز ميزانية فئة الأطفال',
                        'Warning: Child budget exceeded'
                      )}
                    </Text>
                  </View>
                  <Text style={[styles.warningAlertText, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {catEnfantBudget > 0
                      ? tr(
                          `Cette allocation de ${formatTND(parseFloat(giveAmount.replace(',', '.')) || 0)} dépasse le budget alloué à la catégorie « Enfant » (Budget restant : ${formatTND(remainingEnfantBudget)} / Prévu : ${formatTND(catEnfantBudget)}). Le virement sera effectué et apparaîtra en rouge dans vos analyses.`,
                          `هذا المبلغ (${formatTND(parseFloat(giveAmount.replace(',', '.')) || 0)}) يتجاوز الميزانية المخصصة لفئة الأطفال (المتبقي: ${formatTND(remainingEnfantBudget)} / المخطط: ${formatTND(catEnfantBudget)}). سيتم تسجيل التحويل وتحديده باللون الأحمر في التحليلات.`,
                          `This ${formatTND(parseFloat(giveAmount.replace(',', '.')) || 0)} allowance exceeds the Children category budget (Remaining: ${formatTND(remainingEnfantBudget)} / Planned: ${formatTND(catEnfantBudget)}). It will be saved and highlighted in red in analytics.`
                        )
                      : tr(
                          `Aucun budget n'a été alloué à la catégorie « Enfant » ce mois-ci (0.000 DT). Ce montant sera enregistré et mis en évidence en rouge dans vos analyses.`,
                          `لم يتم تخصيص ميزانية مسبقة لفئة الأطفال لهذا الشهر (0.000 د.ت). سيتم تسجيل هذا المبلغ كتجاوز للميزانية وتوضيحه باللون الأحمر في التحليلات.`,
                          `No budget was allocated to the Children category this month (0.000 DT). This transfer will be logged and highlighted in red in analytics.`
                        )}
                  </Text>
                </View>
              ) : null}

              {/* Champ montant décimal en Dinars Tunisiens (réinitialise l'alerte si modifié) */}
              <Input
                label={tr("Montant de l'allocation (TND)", 'مبلغ التخصيص (د.ت)', 'Allowance amount (TND)')}
                value={giveAmount}
                onChangeText={(txt) => {
                  setGiveAmount(txt);
                  setGiveError('');
                  setShowOverBudgetWarning(false);
                }}
                keyboardType="decimal-pad"
                placeholder="Ex: 25.000"
                autoFocus
              />

              {/* Champ motif / note facultative visible dans le journal d'allocations */}
              <Input
                label={tr("Motif ou note pour l'enfant", 'السبب أو ملاحظة للطفل', 'Reason or note for child')}
                value={giveNote}
                onChangeText={setGiveNote}
                placeholder={tr(
                  'Ex: Semaine de cours, félicitations...',
                  'مثال: مصروف الأسبوع، مكافأة...',
                  'Ex: Weekly allowance, reward...'
                )}
              />

              {/* Boutons adaptatifs : passe en rouge (`danger`) pour confirmer un dépassement, et permet de modifier le montant */}
              <View style={styles.modalBtnGroup}>
                <Button
                  label={
                    showOverBudgetWarning
                      ? tr('Confirmer malgré le dépassement', 'تأكيد التحويل رغم التجاوز', 'Confirm despite over-budget')
                      : tr('Confirmer le virement', 'تأكيد التحويل', 'Confirm transfer')
                  }
                  variant={showOverBudgetWarning ? 'danger' : 'primary'}
                  onPress={submitGiveMoney}
                  loading={giveBusy}
                  disabled={giveBusy}
                />
                <Button
                  label={
                    showOverBudgetWarning
                      ? tr('Modifier le montant', 'تعديل المبلغ', 'Edit amount')
                      : t('annuler')
                  }
                  variant="secondary"
                  onPress={() => {
                    if (showOverBudgetWarning) {
                      setShowOverBudgetWarning(false);
                    } else {
                      setGiveModal(false);
                    }
                  }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>

      {/* MODALE 4 — RÉINITIALISATION MOT DE PASSE : bottom sheet défilant pour définir un nouveau mot de passe temporaire */}
      <Modal
        visible={resetModal}
        transparent
        animationType="slide"
        onRequestClose={() => setResetModal(false)}
      >
        <KeyboardModalContainer visible={resetModal} placement="bottom">
          <View style={styles.sheet}>
            {/* En-tête rappelant le nom et l'email du compte enfant ciblé */}
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Réinitialiser le mot de passe', 'إعادة تعيين كلمة المرور', 'Reset password')}
                </Text>
                <Text style={[styles.modalSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Compte :', 'الحساب:', 'Account:')} {childToReset?.name} ({childToReset?.email})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setResetModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={colors.forest} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={styles.modalScrollBody}
            >
              {/* Bannière d'erreur si le mot de passe temporaire contient moins de 8 caractères */}
              {resetError ? (
                <AlertBanner tone="danger" title={t('erreur')} detail={resetError} />
              ) : null}

              {/* Champ texte pré-rempli (`Masrouf2026!`) modifiable par le Parent */}
              <Input
                label={tr(
                  'Nouveau mot de passe temporaire (8+ car.)',
                  'كلمة مرور مؤقتة جديدة (8 أحرف على الأقل)',
                  'New temporary password (8+ chars)'
                )}
                value={newTempPassword}
                onChangeText={(txt) => {
                  setNewTempPassword(txt);
                  setResetError('');
                }}
                placeholder="Ex: Masrouf2026!"
                autoFocus
              />

              {/* Boutons de validation et d'annulation */}
              <View style={styles.modalBtnGroup}>
                <Button
                  label={tr('Valider le nouveau mot de passe', 'تأكيد كلمة المرور الجديدة', 'Confirm new password')}
                  onPress={submitResetPassword}
                  loading={resetBusy}
                />
                <Button
                  label={t('annuler')}
                  variant="secondary"
                  onPress={() => setResetModal(false)}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>

      {/* MODALE 5 — SUCCÈS RÉINITIALISATION MOT DE PASSE : carte centrée récapitulant les nouveaux accès */}
      <Modal
        visible={!!resetSuccessCreds}
        transparent
        animationType="fade"
        onRequestClose={() => setResetSuccessCreds(null)}
      >
        <KeyboardModalContainer visible={!!resetSuccessCreds} placement="center">
          <View style={styles.credCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.credCardScroll}
            >
              {/* Icône clé vert forêt */}
              <View style={styles.credIconWrap}>
                <Ionicons name="key" size={44} color={colors.forest} />
              </View>

              <Text style={styles.credTitle}>
                {tr('Mot de passe réinitialisé !', 'تم إعادة تعيين كلمة المرور!', 'Password Reset!')}
              </Text>
              <Text style={styles.credSub}>
                {tr(
                  'Transmettez ce nouveau mot de passe temporaire à votre enfant :',
                  'سلّم كلمة المرور المؤقتة الجديدة لطفلك:',
                  'Share this new temporary password with your child:'
                )}
              </Text>

              {/* Encadré récapitulatif nom, email et nouveau mot de passe temporaire */}
              <View style={styles.credBox}>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Nom :', 'الاسم:', 'Name:')}</Text>
                  <Text style={styles.credValue}>{resetSuccessCreds?.name}</Text>
                </View>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Email :', 'البريد:', 'Email:')}</Text>
                  <Text style={styles.credValue}>{resetSuccessCreds?.email}</Text>
                </View>
                <View style={[styles.credLine, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={styles.credLabel}>{tr('Nouveau mot de passe :', 'كلمة المرور الجديدة:', 'New password:')}</Text>
                  <Text style={[styles.credValue, { fontWeight: '800' }]}>
                    {resetSuccessCreds?.pass}
                  </Text>
                </View>
              </View>

              {/* Bouton de fermeture une fois les accès notés par le Parent */}
              <View style={{ width: '100%' }}>
                <Button
                  label={tr("C'est noté, fermer", 'تم الحفظ، إغلاق', 'Got it, close')}
                  onPress={() => setResetSuccessCreds(null)}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalContainer>
      </Modal>
    </Screen>
  );
}

// ============================================================================
// FEUILLE DE STYLES : EN-TÊTE, CARTES ENFANTS, JAUGES, MODALES ET ALERTES
// ============================================================================
const styles = StyleSheet.create({
  // En-tête de section et bouton « Ajouter un enfant »
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forest,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  addBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  // Carte d'état vide centrée lorsqu'aucun enfant n'existe
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.forest,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: colors.gray,
    textAlign: 'center',
    lineHeight: 18,
    marginVertical: 12,
  },
  // Carte blanche individuelle d'un enfant avec ombre légère
  childCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  childCardTop: {
    alignItems: 'center',
  },
  childAvatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  childCardName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forest,
  },
  childCardEmail: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 1,
  },
  childCardDate: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  childBadge: {
    backgroundColor: colors.mint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  childBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
  statusPill: {
    backgroundColor: colors.mint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
  divider: {
    height: 1,
    backgroundColor: colors.warm,
    marginVertical: 14,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: colors.gray,
    marginBottom: 4,
  },
  statValBalance: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forest,
  },
  statValAllocated: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forest,
  },
  statValSpent: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.coral,
  },
  statSep: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  progressContainer: {
    marginTop: 12,
    gap: 4,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.warm,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.forest,
    borderRadius: 4,
  },
  progressPctText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
    textAlign: 'right',
  },
  // Boutons d'action de carte enfant (Donner de l'argent + Réinitialiser mot de passe)
  actionRow: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.warm,
    gap: 8,
  },
  giveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forest,
    paddingVertical: 10,
    borderRadius: 12,
  },
  giveBtnText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  resetPwBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mint,
    paddingVertical: 10,
    borderRadius: 12,
  },
  resetPwBtnText: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  // Fenêtres modales bottom-sheet et cartes centrées d'identifiants
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 16,
    maxHeight: '92%',
  },
  modalScrollBody: {
    paddingBottom: 12,
    gap: 6,
  },
  modalHeader: {
    flexDirection: 'row',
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
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.warm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnGroup: {
    gap: 10,
    marginTop: 14,
  },
  backdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  credCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    backgroundColor: colors.white,
    borderRadius: 22,
    padding: 22,
  },
  credCardScroll: {
    alignItems: 'center',
  },
  credIconWrap: {
    marginBottom: 10,
  },
  credTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forest,
    marginBottom: 8,
  },
  credSub: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  credBox: {
    width: '100%',
    backgroundColor: colors.warm,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
    marginBottom: 20,
  },
  credLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  credLabel: {
    fontSize: 13,
    color: colors.gray,
    fontWeight: '600',
  },
  credValue: {
    fontSize: 14,
    color: colors.forest,
    fontWeight: '700',
  },
  // Encadré rouge d'alerte de dépassement dans la modale d'allocation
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
