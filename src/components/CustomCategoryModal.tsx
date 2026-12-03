/**
 * FICHIER : src/components/CustomCategoryModal.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-043-CUSTOM-CATEGORY
 * COMPOSANT : Modal Distinct d'Ajout de Catégorie avec Formulaires Produits / Dépenses
 *
 * MISSION DU FICHIER / DU COMPOSANT :
 * Formulaire d'ajout d'une catégorie accessible exclusivement depuis l'accueil (sous le cadre vert du budget)
 * pour les trois profils (Parent, Enfant, Utilisateur normal) :
 * 1. Deux formulaires d'ajout distincts : Produits (articles physiques) et Dépenses (charges pures).
 * 2. Maintien de l'accessibilité intégrale de TOUTES les catégories proposées par l'application non sélectionnées initialement.
 * 3. Ajout d'une SEULE catégorie à la fois : soit choix parmi les suggestions, soit saisie manuelle d'un nouveau nom.
 * 4. Colonne / champ dédié au pourcentage d'allocation du budget pour la catégorie ajoutée.
 * 5. Contrôle strict : la somme totale des allocations ne doit JAMAIS dépasser 100 % du budget mensuel.
 * 6. Enregistrement persistant dans SQLite et mise à jour dynamique immédiate sur l'ensemble des pages.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet à l'utilisateur connecté (Parent, Enfant ou Utilisateur standard) d'ajouter à son profil
 * et à son budget mensuel actif une nouvelle enveloppe (issue des suggestions système ou créée sur mesure
 * avec couleur et icône), tout en empêchant mathématiquement toute sur-allocation au-delà de 100 %.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Une modale glissant par le bas sur un voile sombre (`backdrop`) contenant une feuille blanche arrondie.
 * - Un en-tête avec le titre traduit (`ajouter_categorie`), un sous-titre et un bouton circulaire fermer (`X`).
 * - Deux onglets de type en haut : « Produits (Achats) » (icône panier) et « Dépenses directes » (icône reçu),
 *   mis en surbrillance vert forêt lorsqu'ils sont sélectionnés.
 * - Des bannières d'alerte (`AlertBanner`) verte (succès) ou rouge (erreur) dans le corps défilant.
 * - Deux cartes radio de mode : « Choisir parmi les catégories proposées (N) » ou « Saisir manuellement un nouveau nom ».
 * - En mode « proposées » : la liste des catégories non encore suivies (icône, nom traduit, % par défaut suggéré),
 *   ou un encart vert avec coche si toutes les suggestions de l'onglet sont déjà ajoutées.
 * - En mode « manuelle » : deux champs texte (`Nom exact`, `Description optionnelle`), une barre horizontale
 *   de 10 pastilles de couleur (`COLOR_PALETTE`) et une barre horizontale de 16 icônes (`AVAILABLE_ICONS`).
 * - Un encart « Pourcentage d'allocation du budget » avec champ numérique `% du budget` et une jauge de
 *   contrôle vers 100 % (barre vert forêt ou rouge corail en cas de dépassement + message ⚠️ ou ✓).
 * - Un bouton pleine largeur en bas (désactivé si total > 100 % ou si aucune proposition n'est cochée).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes d'onglets, boutons radio, icônes métiers, palette d'icônes et fermeture.
 * - `react` (`useEffect`, `useMemo`, `useState`) : gestion des états du formulaire, filtrage et réinitialisation.
 * - `react-native` (`Alert`, `Modal`, `ScrollView`, `StyleSheet`, `Text`, `TextInput`, `TouchableOpacity`, `View`) : fenêtre modale, défilement et contrôles natifs.
 * - `@/components/ui` (`AlertBanner`, `Button`, `Input`) : bannières, champs de saisie et bouton principal Masrouf.
 * - `@/constants/theme` (`colors`, `radius`) : couleurs de la marque (`forest`, `mint`, `coral`, `white`) et arrondis.
 * - `@/state/store` (`useStore`) : lecture/écriture SQLite des catégories, pourcentages par défaut et budget actif.
 * - `@/state/types` (`Category`, `CategoryKind`) : typage des catégories Produit/Dépense.
 * - `@/utils/categoryIcons` (`getCategoryIcon`) : résolution automatique de l'icône des suggestions.
 * - `@/utils/i18n` (`useTranslation`) : libellés traduits (`t`), traduction des catégories et adaptation RTL (`isRTL`).
 */

// Affiche à l'écran toutes les icônes Ionicons : fermeture (`close`), onglets (`basket-outline`, `receipt-outline`),
// boutons radio (`radio-button-on/off`), icônes des suggestions, liste des 16 icônes manuelles et camembert (`pie-chart-outline`).
import { Ionicons } from '@expo/vector-icons';
// Fournit React, `useState` (onglet, mode, champs, couleur, icône, pourcentage, messages),
// `useMemo` (suggestions restantes et cumul des %) et `useEffect` (réinitialisation à l'ouverture).
import React, { useEffect, useMemo, useState } from 'react';
// Composants React Native affichés à l'écran : fenêtre modale (`Modal`), défilement vertical et palettes horizontales (`ScrollView`),
// saisie numérique du pourcentage (`TextInput`), zones cliquables (`TouchableOpacity`), pop-up natif (`Alert`), textes (`Text`), conteneurs (`View`) et styles (`StyleSheet`).
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
// Conteneur clavier sécurisé multi-plateforme (Android / iOS / Web) + verrou directionnel LTR
import { KeyboardModalContainer } from '@/components/KeyboardModalContainer';
// Composants UI du thème Masrouf : `AlertBanner` (bandeaux succès/erreur), `Input` (nom et description en saisie manuelle) et `Button` (bouton d'enregistrement final).
import { AlertBanner, Button, Input } from '@/components/ui';
// Palette officielle (`forest`, `mint`, `coral`, `white`, `gray`, `border`) et rayons d'arrondi (`hero`, `card`) appliqués à la modale et à la palette de couleurs.
import { colors, radius } from '@/constants/theme';
// Hook d'accès au store SQLite : fournit `db` (catégories et % par défaut), `me`, `selectedBudget` et les actions de sauvegarde (`setUserCategories`, `setDefaultPercentages`, `saveBudget`, `addCustomCategory`).
import { useStore } from '@/state/store';
// Types TypeScript décrivant une catégorie (`Category`) et la distinction entre catégorie de produit et de dépense (`CategoryKind`).
import type { Category, CategoryKind } from '@/state/types';
// Aide à associer automatiquement une icône Ionicons représentative à chaque catégorie proposée dans la liste.
import { getCategoryIcon } from '@/utils/categoryIcons';
// Hook d'internationalisation : traduit l'interface (`t`), inverse l'affichage en arabe (`isRTL`) et traduit les noms des catégories (`traduireCategorie`).
import { useTranslation } from '@/utils/i18n';

/**
 * Propriétés de la modale `CustomCategoryModal`.
 */
interface CustomCategoryModalProps {
  /** Contrôle l'affichage à l'écran (`true` = modale visible, `false` = masquée) */
  visible: boolean;
  /** Callback appelé pour fermer la modale (bouton X, retour système ou fermeture auto après succès) */
  onClose: () => void;
  /** Callback optionnel déclenché avec la catégorie ajoutée/créée une fois persistée */
  onSuccess?: (category: Category) => void;
  /** Onglet ouvert initialement (`'product'` par défaut ou `'expense'`) */
  initialKind?: CategoryKind;
  /** Portée de création de la catégorie personnalisée (`'personal'` par défaut ou `'family'`) */
  scope?: 'personal' | 'family';
}

// Palette chromatique officielle harmonisée : 10 pastilles circulaires cliquables affichées en mode création manuelle
const COLOR_PALETTE = [
  colors.forest,
  colors.mint,
  '#1E88E5',
  '#F59E0B',
  '#8B5CF6',
  '#E11D48',
  '#10B981',
  '#0284C7',
  '#D97706',
  '#4B5563',
];

// Liste des 16 icônes Ionicons proposées sous forme de carrés cliquables en mode création manuelle
const AVAILABLE_ICONS = [
  'cart-outline',
  'basket-outline',
  'receipt-outline',
  'wallet-outline',
  'car-outline',
  'restaurant-outline',
  'cafe-outline',
  'home-outline',
  'medkit-outline',
  'school-outline',
  'fitness-outline',
  'gift-outline',
  'game-controller-outline',
  'airplane-outline',
  'sparkles-outline',
  'cash-outline',
] as const;

export function CustomCategoryModal({
  visible,
  onClose,
  onSuccess,
  initialKind = 'product',
  scope = 'personal',
}: CustomCategoryModalProps) {
  // Récupération du store global SQLite (actions de persistance, base, utilisateur connecté et budget sélectionné)
  const { actions, db, me, selectedBudget } = useStore();
  // Récupération des fonctions de traduction, du drapeau RTL et de la langue courante
  const { t, isRTL, langue, traduireCategorie } = useTranslation();

  // Helper trilingue léger garantissant un rendu complet en FR, AR et EN
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // Onglet de formulaire actif : `'product'` pour Produits (Achats), `'expense'` pour Dépenses directes
  const [kind, setKind] = useState<CategoryKind>(initialKind);

  // Mode de sélection : `'proposed'` (choisir 1 suggestion existante) ou `'manual'` (saisir un nouveau nom sur mesure)
  const [mode, setMode] = useState<'proposed' | 'manual'>('proposed');

  // Identifiant de la seule catégorie proposée actuellement cochée en mode `'proposed'` (ou `null`)
  const [selectedProposedId, setSelectedProposedId] = useState<string | null>(null);

  // Champs affichés et édités en mode `'manual'` (nom, note optionnelle, couleur choisie, icône choisie)
  const [manualName, setManualName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(colors.forest);
  const [selectedIcon, setSelectedIcon] = useState<string>('cart-outline');

  // Valeur saisie dans le champ dédié au pourcentage d'allocation du budget pour cette catégorie
  const [allocationPercent, setAllocationPercent] = useState<string>('5');

  // Messages d'état affichés dans les bannières `AlertBanner` et indicateur de chargement du bouton
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Catégories déjà suivies par l'utilisateur connecté (liste d'identifiants)
  const userCategoryIds = useMemo(() => me?.categoryIds || [], [me?.categoryIds]);

  // TOUTES les catégories actives proposées par l'application pour l'onglet `kind` qui ne sont PAS encore suivies par l'utilisateur
  const unselectedProposedCategories = useMemo(() => {
    return db.categories.filter(
      (c) => c.kind === kind && c.active && !userCategoryIds.includes(c.id)
    );
  }, [db.categories, kind, userCategoryIds]);

  // Calcul du cumul actuel des pourcentages d'allocation déjà engagés (avant ajout de la nouvelle catégorie)
  const currentTotalAllocatedPct = useMemo(() => {
    if (!selectedBudget || !selectedBudget.total || selectedBudget.total <= 0) {
      // Si aucun budget actif avec montant total > 0 n'est défini, somme basée sur `db.defaultPercentages`
      return userCategoryIds.reduce((sum, cid) => sum + (db.defaultPercentages[cid] || 0), 0);
    }
    // Sinon, calcul exact à partir des enveloppes réelles (`selectedBudget.allocations`) rapportées au total du budget
    const totalB = selectedBudget.total;
    let sum = 0;
    for (const cid of userCategoryIds) {
      const amount = selectedBudget.allocations[cid] || 0;
      sum += (amount / totalB) * 100;
    }
    return Math.round(sum * 10) / 10;
  }, [selectedBudget, userCategoryIds, db.defaultPercentages]);

  // Pourcentage saisi converti en nombre décimal (supporte la virgule ou le point)
  const numAllocPercent = parseFloat(allocationPercent.replace(',', '.')) || 0;
  // Nouveau total projeté (%) sur la jauge 100 % si cette catégorie est enregistrée
  const projectedTotalPercent = Math.round((currentTotalAllocatedPct + numAllocPercent) * 10) / 10;
  // Vrai si la limite stricte de 100 % est dépassée (passe la jauge et la bordure en rouge corail et bloque l'enregistrement)
  const isOver100 = projectedTotalPercent > 100;

  // Réinitialisation complète de tous les champs, erreurs et modes par défaut à chaque ouverture de la modale
  useEffect(() => {
    if (visible) {
      setKind(initialKind);
      setMode(unselectedProposedCategories.length > 0 ? 'proposed' : 'manual');
      setSelectedProposedId(null);
      setManualName('');
      setDescription('');
      setSelectedColor(colors.forest);
      setSelectedIcon(initialKind === 'product' ? 'basket-outline' : 'receipt-outline');
      setAllocationPercent('5');
      setError('');
      setSuccessMessage('');
    }
  }, [visible, initialKind]);

  /**
   * MISSION DE LA FONCTION : handleSwitchKind
   *   Bascule l'onglet actif du formulaire entre `'product'` (articles) et `'expense'` (dépenses),
   *   réinitialise les sélections en cours et adapte le pourcentage suggéré ainsi que l'icône par défaut.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   *   Met à jour instantanément les suggestions filtrées par type et la jauge de pourcentage.
   */
  const handleSwitchKind = (newKind: CategoryKind) => {
    setKind(newKind);
    setError('');
    setSelectedProposedId(null);
    setManualName('');
    const available = db.categories.filter(
      (c) => c.kind === newKind && c.active && !userCategoryIds.includes(c.id)
    );
    setMode(available.length > 0 ? 'proposed' : 'manual');
    setSelectedIcon(newKind === 'product' ? 'basket-outline' : 'receipt-outline');
    // Récupération d'un pourcentage par défaut suggéré raisonnable
    setAllocationPercent(newKind === 'product' ? '10' : '5');
  };

  /**
   * MISSION DE LA FONCTION : handleSelectProposed
   *   Sélectionne une catégorie proposée dans la liste et pré-remplit son pourcentage d'allocation
   *   à partir du référentiel `db.defaultPercentages` (ou 5 % par défaut).
   */
  const handleSelectProposed = (catId: string) => {
    setSelectedProposedId(catId);
    setError('');
    // Pré-remplir la colonne de pourcentage avec le pourcentage par défaut de cette catégorie
    const defaultPct = db.defaultPercentages[catId];
    if (defaultPct && defaultPct > 0) {
      setAllocationPercent(String(defaultPct));
    } else {
      setAllocationPercent('5');
    }
  };

  /**
   * MISSION DE LA FONCTION : handleSave
   *   Valide que le pourcentage saisi est strictement positif et que le cumul global n'excède pas 100 %,
   *   puis persiste la nouvelle catégorie (proposée ou créée manuellement) dans SQLite via le Store
   *   et répercute immédiatement l'allocation sur `selectedBudget`.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   *   Affiche une alerte de validation si le plafond de 100 % est dépassé, sinon confirme l'ajout
   *   puis ferme automatiquement la modale.
   */
  const handleSave = async () => {
    setError('');

    // Vérification 1 : le pourcentage d'allocation doit être strictement supérieur à 0 %
    if (numAllocPercent <= 0) {
      setError(
        isRTL
          ? 'يرجى تحديد نسبة مئوية لتخصيص الميزانية أكبر من 0%.'
          : 'Veuillez saisir un pourcentage d’allocation du budget supérieur à 0%.'
      );
      return;
    }

    // Vérification 2 (garde-fou 100 %) : refuse l'enregistrement si `projectedTotalPercent > 100`
    if (isOver100) {
      setError(
        isRTL
          ? `المجموع (${projectedTotalPercent}%) يتجاوز 100% من الميزانية. يرجى تخفيض النسبة المحددة.`
          : `Le total des allocations (${projectedTotalPercent}%) dépasse 100% du budget mensuel. Veuillez ajuster le pourcentage.`
      );
      return;
    }

    setBusy(true);

    try {
      if (mode === 'proposed') {
        // --- CAS 1 : CHOIX D'UNE CATÉGORIE PROPOSÉE ---
        // Vérification qu'une catégorie a bien été cochée dans la liste
        if (!selectedProposedId) {
          setError(
            isRTL
              ? 'يرجى اختيار فئة مقترحة واحدة من القائمة.'
              : 'Veuillez sélectionner une catégorie proposée dans la liste.'
          );
          setBusy(false);
          return;
        }

        const targetCat = db.categories.find((c) => c.id === selectedProposedId);
        if (!targetCat) {
          setError('Catégorie introuvable.');
          setBusy(false);
          return;
        }

        // 1. Ajouter l'ID à la liste des catégories suivies par l'utilisateur (sans doublon)
        const updatedCategoryIds = Array.from(new Set([...userCategoryIds, targetCat.id]));
        actions.setUserCategories(updatedCategoryIds);

        // 2. Mettre à jour son pourcentage d'allocation dans le référentiel des pourcentages par défaut
        const updatedDefaultPcts = {
          ...db.defaultPercentages,
          [targetCat.id]: numAllocPercent,
        };
        actions.setDefaultPercentages(updatedDefaultPcts);

        // 3. Mettre à jour l'enveloppe du budget actif s'il existe (montant arrondi au millime)
        if (selectedBudget) {
          const allocAmount = selectedBudget.total > 0
            ? Math.round(((selectedBudget.total * numAllocPercent) / 100) * 1000) / 1000
            : 0;
          const updatedAllocations = {
            ...selectedBudget.allocations,
            [targetCat.id]: allocAmount,
          };
          actions.saveBudget({
            ...selectedBudget,
            allocations: updatedAllocations,
          });
        }

        // Affichage de la bannière verte + boîte de dialogue de confirmation + fermeture différée (1,2 s)
        setBusy(false);
        const catName = traduireCategorie(targetCat.name);
        const successMsg = tr(
          `La catégorie "${catName}" a été ajoutée avec succès !`,
          `تمت إضافة فئة "${catName}" بنجاح!`,
          `Category "${catName}" was added successfully!`
        );
        setSuccessMessage(successMsg);
        Alert.alert(
          tr('Catégorie ajoutée', 'تمت إضافة الفئة', 'Category added'),
          tr(
            `La catégorie "${catName}" a été ajoutée avec succès avec une allocation de ${numAllocPercent}%.`,
            `تمت إضافة فئة "${catName}" بنجاح مع تخصيص ${numAllocPercent}%.`,
            `Category "${catName}" was added with a ${numAllocPercent}% budget allocation.`
          )
        );
        if (onSuccess) onSuccess(targetCat);
        setTimeout(() => {
          setSuccessMessage('');
          onClose();
        }, 1200);
      } else {
        // --- CAS 2 : SAISIE MANUELLE D'UN NOUVEAU NOM ---
        // Nettoyage des espaces et refus d'un nom vide
        const trimmed = manualName.trim();
        if (!trimmed) {
          setError(
            tr(
              'Veuillez saisir le nom de la nouvelle catégorie.',
              'يرجى إدخال اسم الفئة الجديدة.',
              'Please enter the new category name.'
            )
          );
          setBusy(false);
          return;
        }

        // Vérification de doublon sur le même onglet (`kind`) insensible à la casse
        const duplicate = db.categories.find(
          (c) => c.kind === kind && c.name.trim().toLowerCase() === trimmed.toLowerCase()
        );
        if (duplicate) {
          setError(
            tr(
              `Une catégorie portant le nom "${duplicate.name}" existe déjà. Veuillez la choisir dans la liste proposée.`,
              `هذه الفئة موجودة بالفعل (${duplicate.name}). اخترها من القائمة المقترحة.`,
              `A category named "${duplicate.name}" already exists. Please select it from the suggested list.`
            )
          );
          setBusy(false);
          return;
        }

        // Création de la catégorie sur-mesure dans SQLite avec couleur, icône, description et portée (`scope`)
        const res = actions.addCustomCategory(trimmed, kind, {
          description: description.trim() || undefined,
          color: selectedColor,
          icon: selectedIcon,
          scope,
        });

        if (!res.ok || !res.data) {
          setError(
            res.error ||
              tr(
                'Erreur lors de la création de la catégorie.',
                'حدث خطأ أثناء إنشاء الفئة.',
                'Error creating the category.'
              )
          );
          setBusy(false);
          return;
        }

        const newCat = res.data;

        // Mettre à jour le pourcentage d'allocation par défaut de la nouvelle catégorie
        const updatedDefaultPcts = {
          ...db.defaultPercentages,
          [newCat.id]: numAllocPercent,
        };
        actions.setDefaultPercentages(updatedDefaultPcts);

        // Mettre à jour l'enveloppe du budget actif s'il existe (montant arrondi au millime)
        if (selectedBudget) {
          const allocAmount = selectedBudget.total > 0
            ? Math.round(((selectedBudget.total * numAllocPercent) / 100) * 1000) / 1000
            : 0;
          const updatedAllocations = {
            ...selectedBudget.allocations,
            [newCat.id]: allocAmount,
          };
          actions.saveBudget({
            ...selectedBudget,
            allocations: updatedAllocations,
          });
        }

        // Confirmation visuelle + notification parent + fermeture automatique après 1,2 s
        setBusy(false);
        const successMsg = tr(
          `La catégorie "${newCat.name}" a été créée et ajoutée avec succès !`,
          `تم إنشاء وإضافة فئة "${newCat.name}" بنجاح!`,
          `Category "${newCat.name}" was created and added!`
        );
        setSuccessMessage(successMsg);
        Alert.alert(
          tr('Nouvelle catégorie enregistrée', 'فئة جديدة', 'New category saved'),
          tr(
            `La catégorie "${newCat.name}" a été créée et ajoutée avec une allocation de ${numAllocPercent}%.`,
            `تم إنشاء فئة "${newCat.name}" وإضافتها بنجاح مع تخصيص ${numAllocPercent}%.`,
            `Category "${newCat.name}" was created with a ${numAllocPercent}% allocation.`
          )
        );
        if (onSuccess) onSuccess(newCat);
        setTimeout(() => {
          setSuccessMessage('');
          onClose();
        }, 1200);
      }
    } catch (err: any) {
      setBusy(false);
      setError(err?.message || 'Erreur inattendue.');
    }
  };

  return (
    /* Modale transparente glissant depuis le bas de l'écran */
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* Conteneur clavier sécurisé iOS/Android/Web + direction LTR racine pour modales */}
      <KeyboardModalContainer visible={visible} placement="bottom">
        {/* Feuille modale blanche à coins supérieurs très arrondis (`radius.hero`) */}
        <View style={styles.sheet}>
          {/* EN-TÊTE MODAL : titre traduit, sous-titre explicatif et bouton circulaire fermer (`X`) */}
          <View
            style={[
              styles.header,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {t('ajouter_categorie')}
              </Text>
              <Text
                style={[styles.subtitle, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {tr(
                  'Ajouter une catégorie avec son allocation budgétaire',
                  'أضف فئة مع تخصيص نسبة الميزانية الخاصة بها',
                  'Add a category with its budget allocation percentage'
                )}
              </Text>
            </View>

            {/* Bouton circulaire de fermeture de la modale */}
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('annuler')}
            >
              <Ionicons name="close" size={20} color={colors.forest} />
            </TouchableOpacity>
          </View>

          {/* SÉLECTEUR DES DEUX FORMULAIRES DISTINCTS (PRODUITS VS DÉPENSES) :
              l'onglet actif passe sur fond vert forêt avec icône et texte blancs */}
          <View
            style={[
              styles.kindTabs,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {/* Onglet 1 : Produits (Achats physiques) avec icône panier */}
            <TouchableOpacity
              style={[
                styles.kindTab,
                kind === 'product' && styles.kindTabActive,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
              onPress={() => handleSwitchKind('product')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="basket-outline"
                size={16}
                color={kind === 'product' ? colors.white : colors.forest}
              />
              <Text
                style={[
                  styles.kindTabText,
                  kind === 'product' && styles.kindTabTextActive,
                ]}
              >
                {tr('Produits (Achats)', 'المنتجات (المشتريات)', 'Products (Purchases)')}
              </Text>
            </TouchableOpacity>

            {/* Onglet 2 : Dépenses directes (charges et services) avec icône reçu */}
            <TouchableOpacity
              style={[
                styles.kindTab,
                kind === 'expense' && styles.kindTabActive,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
              onPress={() => handleSwitchKind('expense')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="receipt-outline"
                size={16}
                color={kind === 'expense' ? colors.white : colors.forest}
              />
              <Text
                style={[
                  styles.kindTabText,
                  kind === 'expense' && styles.kindTabTextActive,
                ]}
              >
                {tr('Dépenses directes', 'المصاريف المباشرة', 'Direct expenses')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Corps défilant du formulaire contenant alertes, choix de mode, champs, jauge 100 % et bouton */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            contentContainerStyle={styles.body}
          >
            {/* Bannière verte affichée temporairement après enregistrement réussi */}
            {successMessage ? (
              <AlertBanner
                tone="success"
                title={tr('Succès', 'نجاح', 'Success')}
                detail={successMessage}
              />
            ) : null}
            {/* Bannière rouge affichée en cas d'erreur de saisie, doublon ou dépassement > 100 % */}
            {error ? (
              <AlertBanner tone="danger" title={t('erreur')} detail={error} />
            ) : null}

            {/* CHOIX DU MODE : PROPOSÉE (avec compteur dynamique) OU SAISIE MANUELLE */}
            <View style={styles.modeSelector}>
              {/* Option radio 1 : choisir 1 catégorie proposée non encore suivie */}
              <TouchableOpacity
                style={[
                  styles.modeOption,
                  mode === 'proposed' && styles.modeOptionActive,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
                onPress={() => {
                  setMode('proposed');
                  setError('');
                }}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={mode === 'proposed' ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={mode === 'proposed' ? colors.forest : colors.gray}
                />
                <Text
                  style={[
                    styles.modeOptionText,
                    { textAlign: isRTL ? 'right' : 'left' },
                    mode === 'proposed' && styles.modeOptionTextActive,
                  ]}
                >
                  {tr(
                    `Choisir parmi les catégories proposées (${unselectedProposedCategories.length})`,
                    `اختر من بين الفئات المقترحة (${unselectedProposedCategories.length})`,
                    `Choose from suggested categories (${unselectedProposedCategories.length})`
                  )}
                </Text>
              </TouchableOpacity>

              {/* Option radio 2 : créer manuellement une nouvelle catégorie personnalisée */}
              <TouchableOpacity
                style={[
                  styles.modeOption,
                  mode === 'manual' && styles.modeOptionActive,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
                onPress={() => {
                  setMode('manual');
                  setSelectedProposedId(null);
                  setError('');
                }}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={mode === 'manual' ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={mode === 'manual' ? colors.forest : colors.gray}
                />
                <Text
                  style={[
                    styles.modeOptionText,
                    { textAlign: isRTL ? 'right' : 'left' },
                    mode === 'manual' && styles.modeOptionTextActive,
                  ]}
                >
                  {tr(
                    'Saisir manuellement un nouveau nom',
                    'إدخال اسم جديد يدوياً',
                    'Enter a new name manually'
                  )}
                </Text>
              </TouchableOpacity>
            </View>

            {/* CONTENU CONDITIONNEL SELON LE MODE ACTIF : liste des suggestions VS formulaire manuel */}
            {mode === 'proposed' ? (
              /* MODE 1 : LISTE DES CATÉGORIES PROPOSÉES NON ENCORE SUIVIES */
              <View style={styles.proposedSection}>
                <Text style={[styles.sectionSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr(
                    'Sélectionnez une seule catégorie proposée :',
                    'اختر فئة مقترحة واحدة:',
                    'Select one suggested category:'
                  )}
                </Text>

                {unselectedProposedCategories.length === 0 ? (
                  /* Encart affiché si toutes les catégories proposées de cet onglet sont déjà suivies par l'utilisateur */
                  <View style={styles.emptyNotice}>
                    <Ionicons name="checkmark-done-circle" size={32} color={colors.mint} />
                    <Text style={styles.emptyNoticeText}>
                      {tr(
                        'Toutes les catégories proposées de ce type font déjà partie de votre profil.',
                        'جميع الفئات المقترحة من هذا النوع مضافة بالفعل في ملفك.',
                        'All suggested categories of this type are already in your profile.'
                      )}
                    </Text>
                    <Text style={styles.emptyNoticeSub}>
                      {tr(
                        'Basculez sur « Saisir manuellement un nouveau nom » pour en créer une sur mesure.',
                        'انتقل إلى « إدخال اسم جديد يدوياً » لإنشاء فئة مخصصة.',
                        'Switch to "Enter a new name manually" to create a custom category.'
                      )}
                    </Text>
                  </View>
                ) : (
                  /* Liste verticale des cartes radio cliquables : 1 seule sélectionnable à la fois */
                  <View style={styles.proposedGrid}>
                    {unselectedProposedCategories.map((c) => {
                      const isSelected = selectedProposedId === c.id;
                      const iconName = getCategoryIcon(c.name);
                      const defaultPct = db.defaultPercentages[c.id] || 0;

                      return (
                        /* Carte suggestion : fond menthe très clair (#F0F9F7) et bordure vert forêt si sélectionnée */
                        <TouchableOpacity
                          key={c.id}
                          style={[
                            styles.proposedCard,
                            isSelected && styles.proposedCardSelected,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                          onPress={() => handleSelectProposed(c.id)}
                          activeOpacity={0.7}
                        >
                          {/* Bouton radio indiquant si cette proposition est sélectionnée */}
                          <Ionicons
                            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                            size={18}
                            color={isSelected ? colors.forest : colors.gray}
                          />
                          {/* Pastille circulaire d'icône métier (passe en fond vert forêt / icône menthe si sélectionnée) */}
                          <View
                            style={[
                              styles.proposedIconBox,
                              isSelected && { backgroundColor: colors.forest },
                            ]}
                          >
                            <Ionicons
                              name={iconName as any}
                              size={18}
                              color={isSelected ? colors.mint : colors.forest}
                            />
                          </View>
                          {/* Nom traduit de la catégorie + pourcentage suggéré par défaut */}
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.proposedCardName,
                                isSelected && styles.proposedCardNameSelected,
                                { textAlign: isRTL ? 'right' : 'left' },
                              ]}
                            >
                              {traduireCategorie(c.name)}
                            </Text>
                            <Text
                              style={[
                                styles.proposedCardSub,
                                { textAlign: isRTL ? 'right' : 'left' },
                              ]}
                            >
                              {tr(
                                `Défaut suggéré : ${defaultPct}%`,
                                `النسبة المقترحة: ${defaultPct}%`,
                                `Suggested default: ${defaultPct}%`
                              )}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : (
              /* MODE 2 : SAISIE MANUELLE D'UNE CATÉGORIE PERSONNALISÉE (nom, description, couleur et icône) */
              <View style={styles.manualSection}>
                {/* Champ obligatoire du nom exact de la nouvelle catégorie */}
                <Input
                  label={tr(
                    'Nom exact de la nouvelle catégorie',
                    'الاسم الدقيق للفئة الجديدة',
                    'Exact name of new category'
                  )}
                  value={manualName}
                  onChangeText={(txt) => {
                    setManualName(txt);
                    setError('');
                  }}
                  placeholder={
                    kind === 'product'
                      ? tr('Ex: Poissonnerie, Boulangerie...', 'مثال: مخبزة، سوق السمك...', 'Ex: Bakery, Seafood...')
                      : tr('Ex: Assurance auto, Frais de scolarité...', 'مثال: تأمين السيارة، مصاريف الدراسة...', 'Ex: Car insurance, Tuition fees...')
                  }
                  autoFocus
                />

                {/* Champ facultatif de description / note pédagogique */}
                <Input
                  label={tr(
                    'Description / Note pédagogique (optionnel)',
                    'وصف / ملاحظة (اختياري)',
                    'Description / Note (optional)'
                  )}
                  value={description}
                  onChangeText={setDescription}
                  placeholder={tr(
                    'Ex: Achats de fruits de mer frais du marché...',
                    'مثال: مشتريات طازجة من السوق...',
                    'Ex: Weekly fresh market groceries...'
                  )}
                />

                {/* Sélecteur horizontal de couleur : 10 pastilles rondes (`COLOR_PALETTE`), la sélectionnée est cerclée de vert forêt et agrandie (`scale: 1.15`) */}
                <Text style={[styles.fieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Couleur d’identification :', 'لون التمييز:', 'Color tag:')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={[
                    styles.colorRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {COLOR_PALETTE.map((c) => (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.colorCircle,
                        { backgroundColor: c },
                        selectedColor === c && styles.colorCircleSelected,
                      ]}
                      onPress={() => setSelectedColor(c)}
                      activeOpacity={0.8}
                    />
                  ))}
                </ScrollView>

                {/* Sélecteur horizontal d'icône : 16 carrés arrondis (`AVAILABLE_ICONS`), le sélectionné passe sur fond vert forêt avec icône blanche */}
                <Text style={[styles.fieldLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr('Icône représentative :', 'الأيقونة المعبّرة:', 'Representative icon:')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={[
                    styles.iconRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {AVAILABLE_ICONS.map((ic) => (
                    <TouchableOpacity
                      key={ic}
                      style={[
                        styles.iconSquare,
                        selectedIcon === ic && styles.iconSquareSelected,
                      ]}
                      onPress={() => setSelectedIcon(ic)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={ic as any}
                        size={20}
                        color={selectedIcon === ic ? colors.white : colors.forest}
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* COLONNE / ENCART DÉDIÉ AU POURCENTAGE D'ALLOCATION DU BUDGET ET À LA JAUGE 100 % */}
            <View style={styles.allocationBox}>
              {/* Titre avec icône camembert (`pie-chart-outline`) */}
              <View
                style={[
                  styles.allocationHeaderRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Ionicons name="pie-chart-outline" size={20} color={colors.forest} />
                <Text style={[styles.allocationBoxTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr(
                    'Pourcentage d’allocation du budget',
                    'نسبة تخصيص الميزانية',
                    'Budget allocation percentage'
                  )}
                </Text>
              </View>

              <Text style={[styles.allocationBoxSub, { textAlign: isRTL ? 'right' : 'left' }]}>
                {tr(
                  'Définissez la part du budget mensuel qui sera assignée à cette catégorie.',
                  'حدّد حصة الميزانية الشهرية المخصّصة لهذه الفئة.',
                  'Set the share of the monthly budget assigned to this category.'
                )}
              </Text>

              {/* Champ numérique dédié à la saisie du % (bordure rouge corail si le nouveau total dépasse 100 %) */}
              <View
                style={[
                  styles.allocationInputRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <TextInput
                  style={[
                    styles.percentInput,
                    isOver100 && { borderColor: colors.coral },
                  ]}
                  value={allocationPercent}
                  onChangeText={(val) => {
                    setAllocationPercent(val);
                    setError('');
                  }}
                  keyboardType="decimal-pad"
                  placeholder={tr('Ex: 5', 'مثال: 5', 'Ex: 5')}
                />
                <Text style={styles.percentSymbol}>
                  {tr('% du budget', '% من الميزانية', '% of budget')}
                </Text>
              </View>

              {/* Jauge de contrôle budgétaire 100 % : affiche Actuel + Ajouté vs Nouveau total / 100%, barre visuelle et verdict */}
              <View style={styles.allocationGauge}>
                <View
                  style={[
                    styles.allocationGaugeHeader,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={styles.gaugeLbl}>
                    {tr(
                      `Actuel : ${currentTotalAllocatedPct}%  +  Ajouté : ${numAllocPercent}%`,
                      `الحالي: ${currentTotalAllocatedPct}% + المضاف: ${numAllocPercent}%`,
                      `Current: ${currentTotalAllocatedPct}%  +  Added: ${numAllocPercent}%`
                    )}
                  </Text>
                  <Text
                    style={[
                      styles.gaugeVal,
                      isOver100 && { color: colors.coral, fontWeight: '700' },
                    ]}
                  >
                    {tr(
                      `Nouveau total : ${projectedTotalPercent}% / 100%`,
                      `المجموع الجديد: ${projectedTotalPercent}% / 100%`,
                      `New total: ${projectedTotalPercent}% / 100%`
                    )}
                  </Text>
                </View>

                {/* Piste de la jauge : remplissage borné à 100 % visuellement, vert forêt si valide, rouge corail si dépassement */}
                <View style={styles.gaugeTrack}>
                  <View
                    style={[
                      styles.gaugeFill,
                      { width: `${Math.min(projectedTotalPercent, 100)}%` },
                      isOver100 && { backgroundColor: colors.coral },
                    ]}
                  />
                </View>

                {/* Message de contrôle : avertissement rouge en cas de dépassement, ou confirmation verte avec marge restante */}
                {isOver100 ? (
                  <Text style={[styles.overBudgetNotice, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {tr(
                      `⚠️ Dépassement de ${Math.round((projectedTotalPercent - 100) * 10) / 10}%. Le total des allocations ne doit jamais dépasser 100 % du budget mensuel.`,
                      `⚠️ تجاوز بنسبة ${Math.round((projectedTotalPercent - 100) * 10) / 10}%. لا يمكن أن يتجاوز مجموع التخصيصات 100% من الميزانية.`,
                      `⚠️ Exceeded by ${Math.round((projectedTotalPercent - 100) * 10) / 10}%. Total allocations cannot exceed 100% of monthly budget.`
                    )}
                  </Text>
                ) : (
                  <Text style={[styles.withinBudgetNotice, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {tr(
                      `✓ Allocation valide (reste ${Math.round((100 - projectedTotalPercent) * 10) / 10}% disponible).`,
                      `✓ تخصيص صالح (المتبقي المتاح ${Math.round((100 - projectedTotalPercent) * 10) / 10}%).`,
                      `✓ Valid allocation (${Math.round((100 - projectedTotalPercent) * 10) / 10}% remaining).`
                    )}
                  </Text>
                )}
              </View>
            </View>

            {/* BOUTON D'ENREGISTREMENT FINAL : libellé adaptatif, spinner `busy`, désactivé si > 100 % ou aucune suggestion sélectionnée */}
            <View style={{ marginTop: 14 }}>
              <Button
                label={
                  isOver100
                    ? tr('Total dépasse 100%', 'المجموع يتجاوز 100%', 'Total exceeds 100%')
                    : mode === 'proposed'
                      ? tr('Ajouter la catégorie proposée', 'إضافة الفئة المقترحة', 'Add suggested category')
                      : tr('Créer et ajouter la catégorie', 'إنشاء وإضافة الفئة', 'Create & add category')
                }
                onPress={handleSave}
                loading={busy}
                disabled={isOver100 || (mode === 'proposed' && !selectedProposedId)}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardModalContainer>
    </Modal>
  );
}

// Feuille de styles de la modale d'ajout de catégorie et de sa jauge d'allocation
const styles = StyleSheet.create({
  // Fond sombre et feuille inférieure arrondie
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 43, 39, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    maxHeight: '92%',
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  // En-tête de la modale (titre, sous-titre et bouton fermer)
  header: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.forest,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#4B5563',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  // Onglets supérieurs Produits (Achats) vs Dépenses directes
  kindTabs: {
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  kindTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.card,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kindTabActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  kindTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.forest,
  },
  kindTabTextActive: {
    color: colors.white,
  },
  body: {
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  // Sélecteur de mode radio (Proposée vs Manuelle)
  modeSelector: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 10,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  modeOption: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  modeOptionActive: {
    backgroundColor: '#E8F7F5',
  },
  modeOptionText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
    flex: 1,
  },
  modeOptionTextActive: {
    fontWeight: '700',
    color: colors.forest,
  },
  // Liste des catégories proposées et état vide
  proposedSection: {
    marginVertical: 6,
  },
  sectionSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
    marginBottom: 8,
  },
  emptyNotice: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  emptyNoticeText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.forest,
    textAlign: 'center',
  },
  emptyNoticeSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#4B5563',
    textAlign: 'center',
  },
  proposedGrid: {
    gap: 8,
  },
  proposedCard: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 12,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  proposedCardSelected: {
    borderColor: colors.forest,
    backgroundColor: '#F0F9F7',
    borderWidth: 1.5,
  },
  proposedIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F4F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proposedCardName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.forest,
  },
  proposedCardNameSelected: {
    fontWeight: '700',
  },
  proposedCardSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    marginTop: 2,
  },
  // Section saisie manuelle et sélecteurs horizontaux de couleurs/icônes
  manualSection: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 14,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.forest,
    marginTop: 4,
  },
  colorRow: {
    gap: 8,
    paddingVertical: 6,
  },
  colorCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  colorCircleSelected: {
    borderWidth: 3,
    borderColor: colors.forest,
    transform: [{ scale: 1.15 }],
  },
  iconRow: {
    gap: 8,
    paddingVertical: 6,
  },
  iconSquare: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F4F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSquareSelected: {
    backgroundColor: colors.forest,
  },
  // Encart d'allocation en % et jauge 100 %
  allocationBox: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  allocationHeaderRow: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  allocationBoxTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
  },
  allocationBoxSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#4B5563',
    marginBottom: 10,
  },
  allocationInputRow: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  percentInput: {
    width: 80,
    height: 44,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.forest,
    fontSize: 16,
    fontWeight: '700',
    color: colors.forest,
    textAlign: 'center',
  },
  percentSymbol: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.forest,
  },
  allocationGauge: {
    backgroundColor: '#F7F6F2',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  allocationGaugeHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gaugeLbl: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
  },
  gaugeVal: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.forest,
  },
  gaugeTrack: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: '100%',
    backgroundColor: colors.forest,
  },
  overBudgetNotice: {
    fontSize: 11,
    color: colors.coral,
    fontWeight: '600',
    marginTop: 2,
  },
  withinBudgetNotice: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '600',
    marginTop: 2,
  },
});
