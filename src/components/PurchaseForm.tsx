/**
 * FICHIER : src/components/PurchaseForm.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-049
 * COMPOSANT : PurchaseForm (Formulaire Partagé d'Achat de Produit)
 *
 * MISSION DU FICHIER / RÔLE DU COMPOSANT :
 * Formulaire réutilisé par les écrans "Ajouter un achat" (`nouvel-achat.tsx`) et
 * "Modifier l'achat" (`modifier-achat.tsx`).
 * Gère la sélection du produit, la saisie du prix total en DT, de la quantité, de l'unité,
 * du magasin et de la date, tout en calculant dynamiquement le prix unitaire.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Évite de dupliquer la logique de création et d'édition d'un achat, valide les montants/dates,
 * détecte l'absence de budget (selon le rôle parent/utilisateur vs enfant), prévient si la date
 * sort de la période budgétaire sélectionnée et calcule en direct le prix unitaire pour aider à comparer.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / EFFET VISUEL SUR L'INTERFACE :
 * - Bannières d'alerte optionnelles : avertissement si aucun budget n'est défini (+ bouton vers `/budget-mois`),
 *   bannière d'erreur rouge si une saisie est invalide, avertissement si la date est hors période (+ bouton
 *   d'ajustement en un clic), et avertissement si le catalogue produit est vide (+ bouton vers `/nouveau-produit`).
 * - Sélection du produit (`SelectField` ou ligne figée `InfoRow` si `lockProduct` est vrai),
 *   champs `Input` (prix total, quantité, magasin, date), sélecteur d'unité (`SelectField`),
 *   ligne verte `InfoRow` du prix unitaire calculé, formule pédagogique, conseil et boutons Enregistrer / Annuler.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useRouter`) : navigation vers `/budget-mois` ou `/nouveau-produit` depuis les boutons d'aide.
 * - `react` (`React`, `useMemo`, `useState`) : états des champs, erreur et date par défaut mémorisée.
 * - `react-native` (`View`) : regroupement vertical des bannières d'alerte et de leurs boutons d'action.
 * - `./Cards` (`InfoRow`) : affichage du produit verrouillé et du prix unitaire calculé en vert.
 * - `./SelectField` (`SelectField`) : listes déroulantes modales pour choisir le produit et l'unité physique.
 * - `./ui` (`AlertBanner`, `Body`, `Button`, `Hint`, `Input`) : champs, bannières d'alerte, textes et boutons.
 * - `@/constants/units` (`UNITS`) : catalogue des unités standardisées (`kg`, `g`, `L`, `mL`, `pc`...).
 * - `@/state/store` (`useStore`) & `@/state/selectors` (`currentBudget`) : base SQLite, utilisateur connecté et budget actif.
 * - `@/utils/format` (`dt`, `isValidISO`, `todayISO`, `toNum`, `unitPrice`) : conversions numériques, validation de date et calcul/formatage du prix unitaire.
 * - `@/utils/i18n` (`useTranslation`) : libellés traduits et alignement RTL pour les textes d'aide.
 */

// Hook de navigation Expo Router : redirige l'utilisateur vers `/budget-mois` ou `/nouveau-produit` si prérequis manquant
import { useRouter } from 'expo-router';
// React + hooks :
// - `React` : rendu JSX et fragment `<>...</>`
// - `useMemo` : mémorise la date d'achat initiale rattachée à la période budgétaire sélectionnée
// - `useState` : gère les valeurs saisies du formulaire (`productId`, `price`, `quantity`, `unit`, `store`, `date`) et le message `error`
import React, { useMemo, useState } from 'react';
// Conteneur React Native utilisé pour empiler verticalement chaque bannière d'alerte avec son bouton d'action rapide
import { View } from 'react-native';
// Composant carte bicolore affichant à l'écran le produit figé (`lockProduct`) et le prix unitaire calculé en vert (`tone="good"`)
import { InfoRow } from './Cards';
// Sélecteur déroulant modal affichant à l'écran le choix du produit et le choix de l'unité physique
import { SelectField } from './SelectField';
// Composants UI atomiques Masrouf :
// - `AlertBanner` : bannières jaune/orange (`warning`) ou rouge (`danger`) pour budget absent, date hors période, catalogue vide ou erreur de validation
// - `Body` : paragraphe explicatif affichant la formule du prix unitaire
// - `Button` : boutons d'action (soumettre l'achat, annuler, définir un budget, corriger la date, ajouter un produit)
// - `Hint` : texte discret invitant à comparer les prix avant d'enregistrer
// - `Input` : champs de saisie pour prix total, quantité, magasin et date ISO
import { AlertBanner, Body, Button, Hint, Input } from './ui';
// Liste des unités physiques standardisées proposée dans le sélecteur d'unité (L, kg, g, pc, mL...)
import { UNITS } from '@/constants/units';
// Magasin d'état global SQLite : fournit `db` (catalogue produits), `me` (profil connecté parent/user/enfant) et `selectedBudget`
import { useStore } from '@/state/store';
// Sélecteur retrouvant la période budgétaire courante de l'utilisateur si aucune n'a été sélectionnée manuellement
import { currentBudget } from '@/state/selectors';
// Fonctions utilitaires :
// - `dt` : formate le prix unitaire calculé en DT
// - `isValidISO` : vérifie le format de date `YYYY-MM-DD` à la validation
// - `todayISO` : obtient la date du jour au format ISO
// - `toNum` : convertit les chaînes saisies (`price`, `quantity`) en nombres
// - `unitPrice` : calcule `prix / quantité`
import { dt, isValidISO, todayISO, toNum, unitPrice } from '@/utils/format';
// Système d'internationalisation (FR, EN, AR) : fournit `t` (libellés et erreurs traduits) et `isRTL` (alignement droite/gauche des textes)
import { useTranslation } from '@/utils/i18n';

/**
 * Interface des valeurs transmises lors de la validation du formulaire.
 */
export interface PurchaseValues {
  /** Identifiant du produit sélectionné pour l'achat */
  productId: string;
  /** Montant total payé en Dinars Tunisiens (DT) */
  price: number;
  /** Quantité achetée selon l'unité choisie */
  quantity: number;
  /** Unité de mesure physique (L, kg, g, pc, mL) */
  unit: string;
  /** Enseigne ou magasin où l'achat a été effectué */
  store: string;
  /** Date calendaire de la transaction au format ISO YYYY-MM-DD */
  date: string;
}

/**
 * Propriétés du formulaire d'achat.
 */
interface Props {
  initial?: Partial<{
  /** Identifiant du produit sélectionné pour l'achat */
    productId: string;
  /** Montant total payé en Dinars Tunisiens (DT) */
    price: number;
  /** Quantité achetée selon l'unité choisie */
    quantity: number;
  /** Unité de mesure physique (L, kg, g, pc, mL) */
    unit: string;
  /** Enseigne ou magasin où l'achat a été effectué */
    store: string;
  /** Date calendaire de la transaction au format ISO YYYY-MM-DD */
    date: string;
  }>;
  /** Verrouille le choix du produit en mode lecture seule (ex: depuis la fiche produit) */
  lockProduct?: boolean;
  /** Callback de soumission transmettant les données validées au parent */
  onSubmit: (v: PurchaseValues) => void;
  /** Callback d'annulation fermant le formulaire */
  onCancel: () => void;
  /** Libellé textuel du bouton de validation (ex: "Enregistrer l'achat") */
  submitLabel: string;
}

/**
 * Formulaire modulaire de saisie d'un achat de produit.
 */
export function PurchaseForm({
  initial,
  lockProduct,
  onSubmit,
  onCancel,
  submitLabel,
}: Props) {
  // Outil de routage Expo Router pour rediriger vers la définition de budget
  const router = useRouter();
  // Accès à la base locale SQLite, au profil utilisateur et au budget actif
  const { db, me, selectedBudget } = useStore();
  // Traduction multilingue et orientation bidirectionnelle RTL
  const { t, isRTL } = useTranslation();

  // Détection du rôle enfant (`child`) par opposition au compte standard (`user`) ou parent (`parent`)
  const isChildUser = me?.role === 'child' || me?.accountType === 'child';
  // Période budgétaire active : utilise le budget sélectionné ou, à défaut, celui couvrant aujourd'hui
  const activeBudget = selectedBudget ?? (me ? currentBudget(db, me.id) : null);
  // Vérifie si un budget ou une enveloppe est disponible :
  // - Pour un enfant (`isChildUser`), l'enregistrement reste autorisé sans bannière bloquante ;
  // - Pour un parent / utilisateur standard, exige un budget actif (> 0) ou un solde/allocation positive sur le profil.
  const hasBudget = Boolean(
    (selectedBudget && Number(selectedBudget.total) > 0) ||
    (activeBudget && Number(activeBudget.total) > 0) ||
    isChildUser ||
    (me && (
      (me.balance !== undefined && me.balance > 0) ||
      (me.allocatedTotal !== undefined && me.allocatedTotal > 0) ||
      (me.budgetMensuel !== undefined && me.budgetMensuel > 0)
    ))
  );

  // Filtrage du catalogue : un utilisateur voit ses propres produits, et un enfant accède aussi aux produits du parent ou partagés
  const products = db.products.filter(
    (p) => p.userId === me?.id || (isChildUser && (p.userId === me?.parentId || !p.userId || p.userId === '1'))
  );

  // États locaux des champs du formulaire
  // Identifiant du produit sélectionné dans le sélecteur
  const [productId, setProductId] = useState(initial?.productId ?? '');
  // Objet produit correspondant à `productId` (sert à afficher son nom ou pré-remplir son unité)
  const product = products.find((p) => p.id === productId);

  // Valeur textuelle du prix total saisi en DT
  const [price, setPrice] = useState(
    initial?.price !== undefined ? String(initial.price) : ''
  );
  // Valeur textuelle de la quantité achetée (1 par défaut)
  const [quantity, setQuantity] = useState(
    initial?.quantity !== undefined ? String(initial.quantity) : '1'
  );
  // Unité physique choisie (reprend l'unité initiale, sinon celle du produit)
  const [unit, setUnit] = useState(initial?.unit ?? product?.unit ?? '');
  // Nom de l'enseigne ou du magasin saisi
  const [store, setStore] = useState(initial?.store ?? '');

  // Date par défaut mémorisée : priorité à `initial.date`, sinon aujourd'hui si compris dans `selectedBudget`, sinon le début de la période
  const defaultDate = useMemo(() => {
    if (initial?.date) return initial.date;
    const today = todayISO();
    if (selectedBudget) {
      if (today >= selectedBudget.start && today <= selectedBudget.end) {
        return today;
      }
      return selectedBudget.start;
    }
    return today;
  }, [initial?.date, selectedBudget]);

  // Date de la transaction saisie au format YYYY-MM-DD
  const [date, setDate] = useState(defaultDate);
  // Message d'erreur affiché dans l'AlertBanner rouge en haut du formulaire lors d'une saisie invalide
  const [error, setError] = useState('');

  // Vrai si la date saisie sort de la fenêtre `[start, end]` du budget sélectionné (déclenche une alerte d'avertissement)
  const isOutsidePeriod = !!selectedBudget && !!date && (date < selectedBudget.start || date > selectedBudget.end);
  // Date cible proposée par le bouton de correction rapide pour ramener l'achat dans la période budgétaire
  const targetCorrectionDate = selectedBudget
    ? (todayISO() >= selectedBudget.start && todayISO() <= selectedBudget.end ? todayISO() : selectedBudget.start)
    : todayISO();

  // Conversions numériques temps réel du prix, de la quantité et calcul du prix unitaire (`null` si invalide)
  const p = toNum(price);
  const q = toNum(quantity);
  const up = Number.isFinite(p) && q > 0 ? unitPrice(p, q) : null;

  /**
   * Action : sélection d'un produit dans la liste déroulante et pré-remplissage de son unité habituelle.
   */
  const pickProduct = (id: string) => {
    setProductId(id);
    const prod = products.find((x) => x.id === id);
    if (prod) setUnit(prod.unit ?? '');
  };

  /**
   * Validation séquentielle des champs saisis, affichage d'un message d'erreur ciblé ou transmission via `onSubmit`.
   */
  const submit = () => {
    if (!productId) return setError(t('choisir_produit_erreur'));
    if (!Number.isFinite(p) || p < 0) return setError(t('entrer_prix_total_valide'));
    if (!Number.isFinite(q) || q <= 0) return setError(t('quantite_doit_etre_positive'));
    if (!isValidISO(date)) return setError(t('format_date_invalide'));

    onSubmit({
      productId,
      price: p,
      quantity: q,
      unit: (unit || '').trim(),
      store: store.trim(),
      date,
    });
  };

  return (
    <>
      {/* Bloc d'avertissement affiché uniquement aux comptes parent/user sans budget actif : propose un raccourci vers `/budget-mois` */}
      {!hasBudget && (
        <View style={{ gap: 8, marginVertical: 6 }}>
          <AlertBanner
            tone="warning"
            title={t('selectionner_periode_et_budget_dabord')}
            detail={t('selectionner_periode_et_budget_detail')}
          />
          <Button
            label={t('definir_periode_budget')}
            variant="secondary"
            onPress={() => router.push('/budget-mois')}
          />
        </View>
      )}

      {/* Bannière rouge d'erreur affichée dès qu'une validation échoue lors de la soumission */}
      {error ? (
        <AlertBanner
          tone="danger"
          title={t('verifier_cet_achat')}
          detail={error}
        />
      ) : null}

      {/* Champ Produit : ligne figée en lecture seule (`InfoRow`) si `lockProduct` est vrai, sinon liste déroulante (`SelectField`) */}
      {lockProduct && product ? (
        <InfoRow
          label={t('produit_label')}
          value={`${product.name}${product.brand ? ' · ' + product.brand : ''}`}
        />
      ) : (
        <SelectField
          label={t('produit_label')}
          value={productId}
          placeholder={t('choisir_un_produit')}
          options={products.map((x) => ({
            value: x.id,
            label: `${x.name}${x.brand ? ' · ' + x.brand : ''}`,
          }))}
          onChange={pickProduct}
        />
      )}

      {/* Champ numérique : prix total payé en Dinars Tunisiens (clavier décimal, réinitialise l'erreur à la frappe) */}
      <Input
        label={t('prix_total_dt')}
        value={price}
        onChangeText={(tVal) => {
          setPrice(tVal);
          setError('');
        }}
        keyboardType="decimal-pad"
        placeholder="14.500"
      />

      {/* Champ numérique : quantité achetée dans l'unité choisie (clavier décimal) */}
      <Input
        label={t('quantite_label')}
        value={quantity}
        onChangeText={(tVal) => {
          setQuantity(tVal);
          setError('');
        }}
        keyboardType="decimal-pad"
      />

      {/* Sélecteur modal de l'unité physique (kg, g, L, mL, pc...) */}
      <SelectField
        label={t('unite_label')}
        value={unit}
        options={UNITS}
        onChange={setUnit}
      />

      {/* Champ texte : enseigne ou nom du magasin (majuscule automatique à chaque mot) */}
      <Input
        label={t('magasin_label')}
        value={store}
        onChangeText={setStore}
        autoCapitalize="words"
        placeholder="Monoprix"
      />

      {/* Champ texte : date de l'achat au format ISO YYYY-MM-DD */}
      <Input
        label={t('date_achat_label')}
        value={date}
        onChangeText={(tVal) => {
          setDate(tVal);
          setError('');
        }}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
      />

      {/* Bannière d'avertissement + bouton d'ajustement rapide si la date saisie sort de la période budgétaire active */}
      {isOutsidePeriod && selectedBudget ? (
        <View style={{ gap: 6, marginVertical: 4 }}>
          <AlertBanner
            tone="warning"
            title={t('date_hors_periode')}
            detail={t('date_hors_periode_detail', {
              date,
              start: selectedBudget.start,
              end: selectedBudget.end,
            })}
          />
          <Button
            label={t('ajuster_date_periode', { date: targetCorrectionDate })}
            variant="secondary"
            onPress={() => setDate(targetCorrectionDate)}
          />
        </View>
      ) : null}

      {/* Ligne d'information verte (`tone="good"`) affichant le prix unitaire calculé en direct (`—` tant que prix ou quantité est invalide) */}
      <InfoRow
        label={t('prix_unitaire_calcule')}
        value={
          up === null
            ? '—'
            : unit
            ? `${dt(up)} DT / ${unit}`
            : `${dt(up)} DT`
        }
        tone="good"
      />

      {/* Note pédagogique rappelant la formule du prix unitaire (alignée à droite en mode RTL arabe) */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('formule_prix_unitaire')}
      </Body>

      {/* Conseil discret invitant à comparer les prix entre magasins (aligné selon `isRTL`) */}
      <Hint style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('comparer_avant_sauvegarder')}
      </Hint>

      {/* Alerte affichée si le catalogue est vide : invite à créer d'abord un produit via `/nouveau-produit` */}
      {products.length === 0 ? (
        <View style={{ gap: 8, marginVertical: 6 }}>
          <AlertBanner
            tone="warning"
            title={t('aucun_produit_existant')}
            detail={t('ajouter_produit_dabord')}
          />
          <Button
            label={t('nouveau_produit')}
            variant="secondary"
            onPress={() => router.push('/nouveau-produit')}
          />
        </View>
      ) : null}

      {/* Bouton principal vert d'enregistrement/modification (désactivé tant qu'aucun produit n'existe) */}
      <Button
        label={submitLabel}
        onPress={submit}
        disabled={products.length === 0}
      />

      {/* Bouton secondaire permettant d'annuler et fermer le formulaire sans sauvegarder */}
      <Button
        label={t('annuler')}
        variant="secondary"
        onPress={onCancel}
      />
    </>
  );
}
