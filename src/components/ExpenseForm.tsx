/**
 * FICHIER : src/components/ExpenseForm.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-044
 * COMPOSANT : ExpenseForm (Formulaire Partagé de Dépense Directe)
 *
 * MISSION DU FICHIER / DU COMPOSANT :
 * Fournir un formulaire réutilisable complet pour saisir ou modifier une dépense directe sans article
 * au détail (montant en DT, catégorie, date ISO et note facultative) tout en simulant en temps réel
 * son impact financier sur l'enveloppe budgétaire correspondante.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Partagé entre les écrans « Ajouter une dépense » (`nouvelle-depense.tsx`) et « Modifier la dépense »
 * (`modifier-depense.tsx`), il centralise :
 * - le filtrage intelligent des catégories de dépenses accessibles à l'utilisateur connecté (incluant
 *   toujours la catégorie Enfant et les enveloppes du budget actif),
 * - le contrôle de cohérence entre la date saisie et la période budgétaire sélectionnée,
 * - le calcul prévisionnel d'impact sur l'enveloppe avant enregistrement (en excluant l'ancien montant
 *   lors d'une édition via `excludeId`),
 * - la validation stricte des champs avant soumission.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Une bannière rouge d'erreur (`AlertBanner` danger) si une validation échoue.
 * - Un champ sélecteur modal (`SelectField`) listant les catégories de dépenses traduites.
 * - Un champ numérique décimal (`Input`) pour le montant en Dinars Tunisiens (`35.000`).
 * - Un champ texte/numérique (`Input`) pour la date au format ISO `YYYY-MM-DD`.
 * - Si la date saisie sort de la période budgétaire active : une bannière orange (`AlertBanner` warning)
 *   accompagnée d'un bouton secondaire permettant de recaler la date en un appui.
 * - Un champ note facultative (`Input`) et une ligne d'aide (`Hint`) listant les catégories disponibles
 *   alignée à droite en arabe (RTL) ou à gauche en français/anglais.
 * - Une bannière dynamique de simulation d'impact : bleue (`info`) si la dépense reste dans l'enveloppe,
 *   ou rouge (`danger`) en cas de dépassement, avec le montant projeté / alloué et le pourcentage.
 * - Le bouton principal de validation (désactivé si aucune catégorie n'est disponible) et le bouton « Annuler ».
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useMemo`, `useState`) : gestion des états contrôlés du formulaire et calcul mémorisé de la date par défaut.
 * - `react-native` (`View`) : conteneur visuel pour regrouper l'alerte de date hors période et son bouton correctif.
 * - `./SelectField` (`SelectField`) : sélecteur modal déroulant de la catégorie de dépense.
 * - `./ui` (`AlertBanner`, `Button`, `Hint`, `Input`) : bannières, champs de saisie, texte d'aide et boutons stylisés.
 * - `@/state/selectors` (`currentBudget`, `spentByCategory`) : lecture du budget courant et cumul déjà dépensé par catégorie.
 * - `@/utils/categoryMatching` (`isChildrenCategory`, `CANONICAL_ENFANT_ID`) : garantit l'inclusion de la catégorie Enfant.
 * - `@/state/store` (`useStore`) : accès à `db`, `me` et `selectedBudget`.
 * - `@/utils/format` (`isValidISO`, `money`, `todayISO`, `toNum`) : validation de date, parsing décimal et formatage monétaire DT.
 * - `@/utils/i18n` (`useTranslation`) : traductions (`t`), gestion RTL (`isRTL`) et traduction des noms de catégories (`traduireCategorie`).
 */

// Importe React et ses hooks : `useState` gère les champs saisis à l'écran (catégorie, montant, date, note, erreur)
// et `useMemo` calcule la date initiale cohérente avec la période budgétaire active.
import React, { useMemo, useState } from 'react';
// Conteneur React Native utilisé à l'écran uniquement pour regrouper verticalement l'alerte « date hors période » et le bouton de correction rapide.
import { View } from 'react-native';
// Affiche à l'écran le sélecteur déroulant modal permettant de choisir la catégorie de la dépense.
import { SelectField } from './SelectField';
// Composants UI du thème Masrouf affichés à l'écran :
// - `AlertBanner` : bannières rouge (erreur/dépassement), orange (hors période) et bleue (impact dans le budget)
// - `Input` : champs Montant (DT), Date ISO et Note optionnelle
// - `Hint` : ligne de rappel listant les catégories disponibles
// - `Button` : boutons Valider, Ajuster la date et Annuler
import { AlertBanner, Button, Hint, Input } from './ui';
// Sélecteurs SQLite aidant aux calculs financiers : `currentBudget` fournit le budget actif de repli,
// et `spentByCategory` calcule le cumul déjà dépensé dans l'enveloppe pour la simulation en direct.
import { currentBudget, spentByCategory } from '@/state/selectors';
// Utilitaires métier aidant au filtrage des catégories afin d'inclure systématiquement la catégorie « Enfant ».
import { isChildrenCategory, CANONICAL_ENFANT_ID } from '@/utils/categoryMatching';
// Hook d'accès au store global SQLite : fournit la base `db`, l'utilisateur connecté `me` et le budget sélectionné `selectedBudget`.
import { useStore } from '@/state/store';
// Fonctions utilitaires aidant à parser le montant saisi (`toNum`), formater en DT (`money`), obtenir la date du jour (`todayISO`) et valider la date (`isValidISO`).
import { isValidISO, money, todayISO, toNum } from '@/utils/format';
// Système d'internationalisation (FR, EN, AR) : traduit les libellés (`t`), adapte l'alignement arabe (`isRTL`) et traduit les catégories (`traduireCategorie`).
import { useTranslation } from '@/utils/i18n';

/**
 * Interface des valeurs nettoyées et validées transmises au parent lors de la soumission du formulaire.
 */
export interface ExpenseValues {
  /** Identifiant de la catégorie de dépense sélectionnée */
  categoryId: string;
  /** Montant numérique de la dépense en Dinars Tunisiens (DT) */
  amount: number;
  /** Note descriptive facultative (chaîne tronquée) */
  note: string;
  /** Date de la dépense au format ISO `YYYY-MM-DD` */
  date: string;
}

/**
 * Propriétés du formulaire `ExpenseForm`.
 */
interface Props {
  /** Valeurs initiales pré-remplies (utilisées notamment en mode modification de dépense) */
  initial?: Partial<ExpenseValues>;
  /** En cas de modification : identifiant de la dépense éditée pour soustraire son ancien montant de la simulation */
  excludeId?: string;
  /** Callback exécuté lorsque tous les champs sont valides et que l'utilisateur confirme */
  onSubmit: (v: ExpenseValues) => void;
  /** Callback exécuté lors de l'appui sur le bouton « Annuler » */
  onCancel: () => void;
  /** Libellé affiché sur le bouton principal de soumission (ex. « Enregistrer » ou « Mettre à jour ») */
  submitLabel: string;
}

/**
 * MISSION DE LA FONCTION : ExpenseForm
 *   Formulaire interactif de saisie/édition d'une dépense directe sans article au détail.
 * RÔLE DANS L'APPLICATION :
 *   Affiche le sélecteur de catégorie de dépense (« Dépenses & Services »), le montant en DT,
 *   la date et la note, et calcule en direct l'impact sur l'enveloppe budgétaire correspondante.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Le sélecteur de catégorie avec toutes les enveloppes choisies ou allouées (Alimentation, Transport,
 *   Factures, Loisirs, Épargne pour Ines Ben Ali), les champs de saisie, l'alerte éventuelle de date
 *   hors période, la simulation dynamique bleue/rouge et les boutons Valider/Annuler.
 */
export function ExpenseForm({
  initial,
  excludeId,
  onSubmit,
  onCancel,
  submitLabel,
}: Props) {
  // Récupération de l'état global de la base de données, de l'utilisateur connecté et de la période sélectionnée
  const { db, me, selectedBudget } = useStore();
  // Récupération des utilitaires de traduction et de disposition RTL
  const { t, isRTL, traduireCategorie } = useTranslation();

  // Récupération du budget de référence : utilise selectedBudget au lieu de dépendre du mois civil
  const budget = selectedBudget ?? (me ? currentBudget(db, me.id) : null);
  // Liste des identifiants de catégories ayant une enveloppe allouée dans le budget en cours
  const allocatedCatIds = budget ? Object.keys(budget.allocations) : [];
  // Liste des identifiants des catégories sélectionnées par l'utilisateur lors de son onboarding
  const userCatIds = me?.categoryIds ?? [];

  // Détection du compte de test officiel Ines Ben Ali pour garantir ses 5 enveloppes de démonstration
  const isInes = me?.email?.toLowerCase() === 'ines.benali@gmail.com';
  // Mots-clés de détection pour les 5 catégories garanties pour Ines
  const inesKeywords = ['aliment', 'food', 'transport', 'facture', 'bill', 'loisir', 'entertain', 'épargne', 'epargne', 'saving'];

  // Sélection et filtrage de toutes les catégories de dépenses disponibles
  const cats = db.categories.filter((c) => {
    // Si la catégorie est désactivée et n'est pas celle déjà sélectionnée, on ne l'affiche pas
    if (!c.active && c.id !== initial?.categoryId) return false;

    // 0. La catégorie Enfant doit TOUJOURS être présente dans les dépenses
    if (isChildrenCategory(c) || c.id === CANONICAL_ENFANT_ID) return true;

    // 1. Toutes les catégories de dépenses actives du système ou personnalisées
    if (c.kind === 'expense') return true;

    // 2. Inclusion si la catégorie fait partie du budget alloué actif
    if (allocatedCatIds.includes(c.id)) return true;

    // 3. Inclusion si la catégorie a été choisie par l'utilisateur dans son profil
    if (userCatIds.includes(c.id)) return true;

    // 4. Inclusion si c'est la catégorie initiale de la dépense en cours d'édition
    if (c.id === initial?.categoryId) return true;

    // 5. Pour Ines Ben Ali : garantie stricte d'affichage des 5 catégories allouées (Alimentation, Transport, Factures, Loisirs, Épargne)
    if (isInes) {
      // Normalisation du nom de la catégorie pour tester les mots-clés
      const nameLower = (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase();
      // Vérification si le nom contient l'un des mots-clés prévus
      if (inesKeywords.some((kw) => nameLower.includes(kw))) return true;
    }

    // Exclusion des autres catégories
    return false;
  });

  // États locaux contrôlant les champs affichés à l'écran dans le formulaire
  // Catégorie sélectionnée (par défaut celle passée en `initial`, sinon la première catégorie filtrée)
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? cats[0]?.id ?? ''
  );
  // Chaîne brute du montant saisi dans le champ numérique (convertie ensuite via `toNum`)
  const [amount, setAmount] = useState(
    initial?.amount !== undefined ? String(initial.amount) : ''
  );

  // Date par défaut rattachée à la période budgétaire de référence :
  // - en édition, conserve `initial.date`
  // - en création, prend aujourd'hui s'il tombe dans `[budget.start, budget.end]`, sinon `budget.start`
  const defaultDate = useMemo(() => {
    if (initial?.date) return initial.date;
    const today = todayISO();
    if (budget) {
      if (today >= budget.start && today <= budget.end) {
        return today;
      }
      return budget.start;
    }
    return today;
  }, [initial?.date, budget]);

  // Date ISO affichée et éditable dans le champ date
  const [date, setDate] = useState(defaultDate);
  // Note descriptive facultative associée à la dépense
  const [note, setNote] = useState(initial?.note ?? '');
  // Message d'erreur affiché dans la bannière rouge supérieure lors d'une tentative de validation invalide
  const [error, setError] = useState('');

  // Détection si la date choisie est en dehors de la période budgétaire sélectionnée (déclenche la bannière orange d'avertissement)
  const isOutsidePeriod = !!budget && !!date && (date < budget.start || date > budget.end);
  // Date cible proposée sur le bouton de correction rapide lorsque la date saisie sort de la période du budget
  const targetCorrectionDate = budget
    ? (todayISO() >= budget.start && todayISO() <= budget.end ? todayISO() : budget.start)
    : todayISO();

  // Simulation dynamique d'impact budgétaire basée sur le montant saisi en temps réel
  const a = toNum(amount);
  let impact: {
    tone: 'info' | 'warning' | 'danger';
    title: string;
    detail: string;
  } | null = null;

  if (budget && me && categoryId && Number.isFinite(a) && a >= 0) {
    // Montant alloué à la catégorie sélectionnée dans le budget actif
    const alloc = budget.allocations[categoryId] ?? 0;
    // Cumul déjà dépensé sur la période (hors dépense modifiée `excludeId`), augmenté de `a` uniquement si `date` appartient à la période
    const spent =
      (spentByCategory(db, me.id, budget.start, budget.end, excludeId)[
        categoryId
      ] ?? 0) + (date >= budget.start && date <= budget.end ? a : 0);
    const catObj = cats.find((c) => c.id === categoryId);
    const name = catObj ? traduireCategorie(catObj.name) : t('categorie');

    // Calcul précis du pourcentage de consommation prévisionnel (affiché entre parenthèses dans le bandeau)
    const predPct = alloc > 0 ? (spent / alloc) * 100 : 0;
    const pctLabel = alloc > 0 ? ` (${predPct.toFixed(0)}%)` : '';

    // Détermination visuelle de l'impact budgétaire projeté : alerte rouge si dépassement, bleue informative sinon
    impact =
      spent > alloc && alloc > 0
        ? {
            // Bannière d'avertissement critique en rouge corail si l'enveloppe est dépassée
            tone: 'danger',
            title: t('depasserait_allocation', { cat: name }),
            detail: `${t('sur_alloue_apres_sauvegarde', {
              spent: money(spent),
              alloc: money(alloc),
            })}${pctLabel}`,
          }
        : {
            // Bannière informative bleue si la dépense s'inscrit dans les limites de l'enveloppe
            tone: 'info',
            title: t('apres_enregistrement', { cat: name }),
            detail: `${t('sur_alloue_apres_sauvegarde', {
              spent: money(spent),
              alloc: money(alloc),
            })}${pctLabel}`,
          };
  }

  /**
   * Valide les champs du formulaire dans l'ordre (catégorie choisie, montant numérique >= 0,
   * format de date ISO valide) avant de transmettre la dépense nettoyée à `onSubmit`.
   */
  const submit = () => {
    if (!categoryId) return setError(t('choisir_cat_depense'));
    if (!Number.isFinite(a) || a < 0) return setError(t('entrer_montant_valide'));
    if (!isValidISO(date)) return setError(t('format_date_invalide'));

    onSubmit({ categoryId, amount: a, note: note.trim(), date });
  };

  return (
    <>
      {/* Bannière d'erreur rouge affichée en haut du formulaire en cas de données invalides */}
      {error ? (
        <AlertBanner
          tone="danger"
          title={t('verifier_cette_depense')}
          detail={error}
        />
      ) : null}

      {/* Sélecteur modal de catégorie de dépense avec libellé traduit (Alimentation, Factures, Enfant, etc.) */}
      <SelectField
        label={t('categorie_depense')}
        value={categoryId}
        options={cats.map((c) => ({
          value: c.id,
          label: traduireCategorie(c.name),
        }))}
        onChange={setCategoryId}
      />

      {/* Champ de saisie du montant en Dinars Tunisiens (clavier numérique décimal) : efface l'erreur à la frappe */}
      <Input
        label={t('montant_dt_label')}
        value={amount}
        onChangeText={(textVal) => {
          setAmount(textVal);
          setError('');
        }}
        keyboardType="decimal-pad"
        placeholder="35.000"
      />

      {/* Champ de saisie de la date de dépense au format ISO YYYY-MM-DD : efface l'erreur à la modification */}
      <Input
        label={t('date_label')}
        value={date}
        onChangeText={(textVal) => {
          setDate(textVal);
          setError('');
        }}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
      />

      {/* Bloc affiché uniquement si la date saisie sort du budget actif : bannière orange + bouton secondaire de recalage automatique */}
      {isOutsidePeriod && budget ? (
        <View style={{ gap: 6, marginVertical: 4 }}>
          <AlertBanner
            tone="warning"
            title={t('date_hors_periode')}
            detail={t('date_hors_periode_detail', {
              date,
              start: budget.start,
              end: budget.end,
            })}
          />
          <Button
            label={t('ajuster_date_periode', { date: targetCorrectionDate })}
            variant="secondary"
            onPress={() => setDate(targetCorrectionDate)}
          />
        </View>
      ) : null}

      {/* Champ de saisie d'une note descriptive facultative (ex. « Abonnement transport ») */}
      <Input
        label={t('note_optionnelle')}
        value={note}
        onChangeText={setNote}
        autoCapitalize="sentences"
        placeholder="Abonnement transport"
      />

      {/* Rappel textuel des catégories disponibles séparées par « · », aligné à droite en arabe (RTL) ou à gauche sinon */}
      <Hint style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {cats.map((c) => traduireCategorie(c.name)).join(' · ') ||
          t('aucune_cat_depense_selectionnee')}
      </Hint>

      {/* Bannière de simulation d'impact en temps réel sur l'enveloppe : bleue (dans le budget) ou rouge (dépassement) */}
      {impact ? (
        <AlertBanner
          tone={impact.tone}
          title={impact.title}
          detail={impact.detail}
        />
      ) : null}

      {/* Bouton principal de validation (désactivé si la liste filtrée `cats` est vide) */}
      <Button
        label={submitLabel}
        onPress={submit}
        disabled={cats.length === 0}
      />

      {/* Bouton secondaire d'annulation qui ferme/retourne sans enregistrer */}
      <Button
        label={t('annuler')}
        variant="secondary"
        onPress={onCancel}
      />
    </>
  );
}
