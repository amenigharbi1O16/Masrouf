/**
 * FICHIER : src/components/Cards.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-042
 * COMPOSANT : Cards (Collection des Cartes Métier de Masrouf)
 *
 * MISSION DU FICHIER :
 * Regrouper dans un module unique l'ensemble des cartes et lignes visuelles réutilisables
 * pour présenter les indicateurs budgétaires, catégories, transactions, dépenses, produits et fiches d'informations.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Utilisé sur l'écran d'accueil, les onglets Produits, Calendrier, Analyses, les écrans Admin parent
 * et les fiches détaillées afin d'assurer un rendu uniforme, accessible et compatible RTL (FR / EN / AR)
 * sans dupliquer les styles ni le formatage monétaire.
 *
 * RÔLE DU FICHIER :
 * Fournit les 6 composants graphiques exportés suivants :
 * - `BudgetCard` : Grande carte vert forêt du tableau de bord (montant restant/dépassement, budget total,
 *   jauge colorée, somme dépensée, % consommé, plage de dates et bouton optionnel de partitionnement).
 * - `CategoryCard` : Carte blanche de catégorie affichant icône, nom, allocation en DT et, si fournis,
 *   les pourcentages `Prévu` vs `Réalisé` (rouge corail en cas de dépassement).
 * - `TransactionRow` : Ligne compacte de transaction récente (pastille vert menthe avec icône, titre,
 *   détail et montant à droite ou coche verte de confirmation).
 * - `ExpenseCard` : Carte de dépense forfaitaire avec icône résolue automatiquement par catégorie, titre,
 *   détail et montant.
 * - `ProductCard` : Carte de produit d'épicerie avec vignette `ProductThumb` (48x48), nom et sous-ligne
 *   « Catégorie · Unité · Dernier prix DT ».
 * - `InfoRow` : Ligne clé/valeur (en carte blanche ou épurée si `plain = true`) avec coloration sémantique (`danger` / `good`).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (IMPACT DANS L'INTERFACE UTILISATEUR) :
 * Structure les données financières en blocs lisibles, aérés et cohérents avec la charte Masrouf
 * (cartes blanches arrondies sur fond crème, carte maîtresse vert forêt, prise en charge complète LTR/RTL).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes vectorielles dans `BudgetCard`, `CategoryCard`, `TransactionRow` et `ExpenseCard`.
 * - `react` : construction des 6 composants fonctionnels.
 * - `react-native` (`Pressable`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : cartes tactiles, textes et feuilles de styles.
 * - `@/constants/theme` (`colors`, `radius`) : palette Masrouf et arrondis standardisés.
 * - `@/utils/format` (`dt`, `money`, `short`) : formatage des montants en Dinars Tunisiens.
 * - `@/utils/i18n` (`useTranslation`) : traduction des libellés et gestion bidirectionnelle `isRTL`.
 * - `@/state/types` (`Product`) : typage des produits passés à `ProductCard`.
 * - `./ProductThumb` : miniature photo/icône 48x48 affichée dans `ProductCard`.
 * - `@/utils/categoryIcons` (`getCategoryIcon`) : choix automatique de l'icône adaptée dans `CategoryCard` et `ExpenseCard`.
 */

// Icônes vectorielles Ionicons : affiche l'icône camembert/chevrons dans BudgetCard, l'icône catégorie dans CategoryCard, la coche/sac dans TransactionRow et l'icône dépense dans ExpenseCard
import { Ionicons } from '@expo/vector-icons';
// Support React pour la définition JSX des 6 cartes exportées
import React from 'react';
// Briques React Native : `Pressable` rend les cartes interactives, `TouchableOpacity` anime le bouton de partitionnement, `View`/`Text`/`StyleSheet` structurent et stylisent chaque carte
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
// Charte graphique Masrouf : fournit `colors` (forest, mint, white, coral, gold, green, muted, gray, track, border) et `radius` (card, pill)
import { colors, radius } from '@/constants/theme';
// Formateurs monétaires tunisiens : `money` formate avec devise complète (`BudgetCard`), `short` enlève les zéros inutiles (`CategoryCard`), `dt` formate à 3 décimales (`ProductCard`)
import { dt, money, short } from '@/utils/format';
// Hook de traduction : fournit `t` pour les libellés de `BudgetCard` et `isRTL` pour inverser l'alignement horizontal en arabe dans les 6 composants
import { useTranslation } from '@/utils/i18n';
// Type TypeScript d'un produit : décrit les propriétés (`name`, `photo`, etc.) affichées par `ProductCard`
import type { Product } from '@/state/types';
// Composant miniature produit : affiche dans `ProductCard` un carré 48x48 contenant la photo enregistrée ou une icône vert menthe par défaut
import { ProductThumb } from './ProductThumb';
// Résolveur d'icônes par catégorie : choisit automatiquement l'icône Ionicons adaptée au nom de catégorie dans `CategoryCard` et `ExpenseCard`
import { getCategoryIcon } from '@/utils/categoryIcons';

/** Style de base réutilisé pour donner un fond blanc et des coins arrondis à toutes les cartes */
const card = { backgroundColor: colors.white, borderRadius: radius.card } as const;

/**
 * 🎯 COMPOSANT : BudgetCard
 * 📌 Mission : Carte principale de l'écran d'accueil présentant le résumé du budget du mois.
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une grande carte vert forêt (`colors.forest`) aux coins arrondis.
 *    - En haut : le surtitre « Reste à dépenser » ou « Dépassement de budget » en vert menthe.
 *    - Le grand chiffre blanc (34px) du montant restant (`available`) ou du dépassement (`over`), formaté via `money(...)`.
 *    - Le montant total alloué pour la période (`Budget  ...`).
 *    - Une barre de progression horizontale sur piste sombre : vert menthe si < 80%, dorée si >= 80%, rouge corail si dépassé (`over`).
 *    - Sous la jauge : le montant déjà dépensé en blanc et le pourcentage consommé en vert menthe (ex: "75% consommé").
 *    - La période concernée tout en bas (ex: "1 Nov 2026 - 30 Nov 2026").
 *    - Optionnellement (`partitionButton`) : un bouton pilule vert menthe avec icône camembert, libellé et chevron.
 */
export function BudgetCard({
  available,
  spent,
  total,
  pct,
  range,
  over,
  onPress,
  partitionButton,
}: {
  /** Montant restant disponible à dépenser */
  available: number;
  /** Montant déjà consommé sur la période */
  spent: number;
  /** Budget total initial alloué */
  total: number;
  /** Pourcentage consommé (utilisé pour le texte et la largeur de jauge) */
  pct: number;
  /** Libellé textuel de la plage de dates affichée en bas */
  range: string;
  /** Montant de dépassement s'il y en a un (déclenche l'affichage « Dépassement de budget » et la barre corail) */
  over?: number;
  /** Action optionnelle au clic sur la carte entière */
  onPress?: () => void;
  /** Bouton pilule interne optionnel (ex: accès au partitionnement du budget) */
  partitionButton?: {
    label: string;
    onPress: () => void;
  };
}) {
  // Récupération des fonctions de traduction et de détection de l'alignement arabe (RTL)
  const { t, isRTL } = useTranslation();
  
  // Calcul de la largeur de la jauge visuelle (bridée entre 0% et 100%)
  const w = `${Math.min(100, Math.max(0, pct))}%` as `${number}%`;

  return (
    // Carte tactile vert forêt ; désactivée si aucune action `onPress` n'est fournie
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.budget]} accessibilityRole={onPress ? 'button' : undefined}>
      {/* Titre : "Reste à dépenser" ou "Dépassement de budget" si le seuil est franchi */}
      <Text style={[styles.budgetLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
        {over ? t('depassement_budget') : t('reste_a_depenser')}
      </Text>

      {/* Montant mis en avant en très grande taille de police (34px blanc) */}
      <Text
        style={[styles.budgetAmount, { textAlign: isRTL ? 'right' : 'left' }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {money(over ? over : available)}
      </Text>

      {/* Rappel du montant total initial du budget */}
      <Text style={[styles.budgetLine, { textAlign: isRTL ? 'right' : 'left' }]}>
        {t('budget')}  {money(total)}
      </Text>

      {/* Barre de progression horizontale avec changement dynamique de couleur (menthe / or / corail) */}
      <View style={styles.track}>
        <View style={[styles.fill, { width: w, backgroundColor: over ? colors.coral : pct >= 80 ? colors.gold : colors.mint }]} />
      </View>

      {/* Ligne récapitulative : Somme dépensée à gauche, pourcentage consommé à droite (inversée en RTL) */}
      <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Text style={styles.spent}>{t('depense')}  {money(spent)}</Text>
        <Text style={styles.pct}>{pct.toFixed(1).replace(/\.0$/, '')}% {t('consomme')}</Text>
      </View>

      {/* Date de début et de fin du budget affichée en bas de carte */}
      <Text style={[styles.range, { textAlign: isRTL ? 'right' : 'left' }]}>{range}</Text>

      {/* Bouton pilule vert menthe optionnel pour répartir / partitionner le budget */}
      {partitionButton && (
        <TouchableOpacity
          onPress={(e) => {
            // Empêche le clic sur le bouton de déclencher aussi le `onPress` de la carte parente
            e.stopPropagation?.();
            partitionButton.onPress();
          }}
          activeOpacity={0.8}
          style={[
            styles.partitionBtn,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
          accessibilityRole="button"
          accessibilityLabel={partitionButton.label}
        >
          {/* Icône camembert vert forêt */}
          <Ionicons name="pie-chart-outline" size={17} color={colors.forest} />
          {/* Libellé du bouton d'action */}
          <Text style={styles.partitionBtnText}>{partitionButton.label}</Text>
          {/* Chevron directionnel orienté selon LTR/RTL */}
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={15}
            color={colors.forest}
          />
        </TouchableOpacity>
      )}
    </Pressable>
  );
}

/**
 * 🎯 COMPOSANT : CategoryCard
 * 📌 Mission : Afficher l'état d'une enveloppe budgétaire pour une catégorie précise (ex: Alimentation, Transport).
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une carte blanche arrondie avec sur la ligne supérieure : l'icône vectorielle Ionicons en vert forêt,
 *      le nom de la catégorie sur 1 ligne, et le montant alloué à droite (ou à gauche en RTL), ex: "500 DT".
 *    - Si `plannedPct` ou `actualPct` sont fournis : une seconde ligne séparée par une fine bordure affichant
 *      « Prévu : X% » en gris et « Réalisé : Y% (Z DT) » en vert forêt (ou en rouge corail si dépassement > 100% ou `spent > allocN`).
 */
// Carte représentative d'une enveloppe catégorielle
export function CategoryCard({
  name,
  spent,
  allocation = 0,
  plannedPct,
  actualPct,
  icon,
  onPress,
}: {
  // Nom de la catégorie
  name: string;
  // Montant consommé en DT (conservé pour calculs et affichage)
  spent?: number;
  // Montant total alloué en DT
  allocation: number;
  // Pourcentage d'allocation prévisionnelle planifiée dans le budget total
  plannedPct?: number;
  // Pourcentage réel des dépenses (dépense catégorie / total des dépenses * 100)
  actualPct?: number;
  // Nom optionnel d'icône Ionicons spécifique
  icon?: keyof typeof Ionicons.glyphMap;
  // Callback de clic tactile optionnel
  onPress?: () => void;
}) {
  // Récupération des traductions et du sens de lecture
  const { isRTL, t } = useTranslation();

  // Enveloppe allouée normalisée en nombre
  const allocN = Math.round((Number(allocation) || 0) * 1000) / 1000;

  // Détermination de l'icône représentative : priorité à l'icône transmise, sinon résolution automatique selon le nom
  const iconName = icon ?? getCategoryIcon(name);

  // Indicateur si des pourcentages de suivi prévisionnel vs réel sont fournis
  const hasPercentages = plannedPct !== undefined || actualPct !== undefined;

  return (
    // Carte tactile stylisée avec fond blanc et coins arrondis
    <Pressable onPress={onPress} disabled={!onPress} style={[card, { padding: 14 }]}>
      {/* Ligne principale avec icône, nom de la catégorie et budget alloué */}
      <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center' }]}>
        {/* Nom et icône représentative de la catégorie */}
        <View style={[styles.iconTitle, { flexDirection: isRTL ? 'row-reverse' : 'row', flex: 1, minWidth: 0 }]}>
          {/* Icône Ionicons vectorielle personnalisée selon la catégorie en vert forêt */}
          <Ionicons name={iconName} size={22} color={colors.forest} />
          {/* Titre traduit de la catégorie en vert forêt */}
          <Text
            style={[styles.cardTitle, { textAlign: isRTL ? 'right' : 'left' }]}
            numberOfLines={1}
          >
            {name}
          </Text>
        </View>

        {/* Montant du budget alloué */}
        <Text style={[styles.cardSub, { color: colors.forest, fontWeight: '700' }]}>
          {short(allocN)} DT
        </Text>
      </View>

      {/* Ligne comparative : Pourcentage prévu vs Pourcentage réel consommé */}
      {hasPercentages && (
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 8,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: '#F0F4F8',
          }}
        >
          {/* Pourcentage planifié dans l'enveloppe globale */}
          <Text style={{ fontSize: 11, color: colors.gray, fontWeight: '600' }}>
            {isRTL ? 'المخطط : ' : 'Prévu : '}{plannedPct ?? 0}%
          </Text>

          {/* Pourcentage réel consommé par rapport au budget alloué */}
          <Text
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: (actualPct ?? 0) > 100 || (allocN > 0 && (spent ?? 0) > allocN) ? colors.coral : colors.forest,
            }}
          >
            {isRTL ? 'الفعلي : ' : 'Réalisé : '}{actualPct ?? 0}%
            {spent !== undefined ? ` (${short(spent)} DT)` : ''}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * 🎯 COMPOSANT : TransactionRow
 * 📌 Mission : Afficher une ligne compacte de transaction récente (achat de produit ou dépense directe).
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une carte blanche arrondie (hauteur min 72px) contenant :
 *      - Un carré vert menthe (42x42) avec l'icône du type d'achat (`bag-outline` par défaut) en vert forêt.
 *      - Le titre principal de la transaction (1 ligne) et le détail en gris dessous (1 ligne).
 *      - À droite (ou à gauche en RTL) : soit une icône coche verte (`checkmark-circle`) si `isConfirmed` ou `amount === 'confirmed'`,
 *        soit le montant chiffré `amount` en vert forêt.
 */
// Composant de ligne de transaction
export function TransactionRow({ title, detail, amount, isConfirmed, icon = 'bag-outline', onPress }: {
  /** Intitulé principal de la transaction */
  title: string;
  /** Sous-texte secondaire (magasin, date, quantité ou note) */
  detail: string;
  /** Montant formaté ou mot-clé `'confirmed'` */
  amount?: string;
  /** Force l'affichage d'une icône coche verte au lieu d'un montant */
  isConfirmed?: boolean;
  /** Nom d'icône Ionicons affichée dans le carré vert menthe (défaut : `'bag-outline'`) */
  icon?: keyof typeof Ionicons.glyphMap;
  /** Action optionnelle au tap sur la ligne */
  onPress?: () => void;
}) {
  // Récupération de la détection du sens d'écriture droite-à-gauche pour l'arabe
  const { isRTL } = useTranslation();

  // Rendu cliquable de la ligne de transaction
  return (
    <Pressable
      // Gestionnaire de clic
      onPress={onPress}
      // Désactivation si aucune action n'est définie
      disabled={!onPress}
      // Style avec inversion RTL si nécessaire
      style={[
        card,
        styles.txn,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
      // Rôle d'accessibilité
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {/* Pastille carrée vert menthe contenant l'icône vectorielle */}
      <View style={styles.tile}>
        <Ionicons name={icon} size={22} color={colors.forest} />
      </View>
      
      {/* Intitulé et métadonnées de la transaction */}
      <View style={{ flex: 1, minWidth: 0, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        {/* Titre principal */}
        <Text style={[styles.cardTitle, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={1}>
          {title}
        </Text>
        {/* Détails secondaires */}
        <Text style={[styles.txnDetail, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={1}>
          {detail}
        </Text>
      </View>

      {/* Montant de la dépense ou icône vectorielle de confirmation sans aucun emoji */}
      {isConfirmed || amount === 'confirmed' ? (
        // Rendu de l'icône vectorielle de validation verte
        <Ionicons name="checkmark-circle" size={20} color={colors.forest} />
      ) : (
        // Affichage standard du montant chiffré
        <Text style={[styles.cardTitle, { textAlign: isRTL ? 'left' : 'right' }]}>
          {amount ?? ''}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * 🎯 COMPOSANT : ExpenseCard
 * 📌 Mission : Afficher une fiche de dépense globale dans la liste des dépenses avec une icône adaptée.
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une carte blanche arrondie (hauteur min 80px) contenant :
 *      - Une pastille carrée vert menthe (42x42) avec l'icône représentative (`icon` ou résolue via `getCategoryIcon(title, 'expense')`).
 *      - Le titre de la dépense en vert forêt (1 ligne) et son détail/date en gris dessous (1 ligne).
 *      - Le montant de la dépense aligné à l'opposé en vert forêt (13px).
 */
// Composant de carte de dépense simple avec icône spécifique
export function ExpenseCard({
  title,
  detail,
  amount,
  icon,
  onPress,
}: {
  // Titre ou nom de la dépense
  title: string;
  // Détail ou date formatée
  detail: string;
  // Montant textuel formaté en DT
  amount: string;
  // Nom d'icône Ionicons spécifique optionnel
  icon?: keyof typeof Ionicons.glyphMap;
  // Action au clic
  onPress?: () => void;
}) {
  // Récupération de l'orientation RTL
  const { isRTL } = useTranslation();
  // Résolution de l'icône selon l'icône fournie ou le titre de la catégorie
  const iconName = icon ?? getCategoryIcon(title, 'expense');

  // Rendu de la carte de dépense
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[
        card,
        styles.expense,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {/* Vignette avec icône évocatrice sur fond vert menthe */}
      <View style={styles.tile}>
        {/* Rendu de l'icône adaptée (voiture, reçu, etc. au lieu du portefeuille uniforme) */}
        <Ionicons name={iconName} size={22} color={colors.forest} />
      </View>
      {/* Colonne textuelle */}
      <View style={{ flex: 1, minWidth: 0, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Text style={[styles.cardTitle, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.cardSub, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={1}>{detail}</Text>
      </View>
      {/* Montant de la dépense */}
      <Text style={[styles.cardTitle, { fontSize: 13, textAlign: isRTL ? 'left' : 'right' }]}>{amount}</Text>
    </Pressable>
  );
}

/**
 * 🎯 COMPOSANT : ProductCard
 * 📌 Mission : Afficher un produit dans la liste du catalogue ou des essentiels du quotidien.
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une carte blanche arrondie (hauteur min 72px) contenant :
 *      - La vignette miniature `ProductThumb` (48x48) affichant la photo du produit ou une icône vert menthe.
 *      - Le nom du produit en vert forêt (1 ligne, ex: "Huile d’olive").
 *      - La sous-ligne grise formatée "Catégorie · Unité · Prix DT" (ex: "Alimentation · 1 L · 14.500 DT").
 */
// Composant de carte de produit
export function ProductCard({ product, categoryName, latestUnitPrice, unit, onPress }: {
  /** Objet produit contenant notamment `name` et `photo` */
  product: Product;
  /** Nom déjà traduit de la catégorie du produit */
  categoryName: string;
  /** Dernier prix unitaire connu en DT (omis de la sous-ligne s'il est `undefined`) */
  latestUnitPrice?: number;
  /** Unité de mesure du produit (ex: kg, L, pièce) */
  unit: string;
  /** Action optionnelle d'ouverture de la fiche produit au clic */
  onPress?: () => void;
}) {
  // Détection du sens de lecture RTL pour l'arabe
  const { isRTL } = useTranslation();

  // Formatage de la ligne de sous-titre combinant catégorie, unité et dernier prix en DT
  const subLine = [
    categoryName,
    unit,
    latestUnitPrice !== undefined ? `${dt(latestUnitPrice)} DT` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // Rendu de la carte du produit
  return (
    <Pressable
      // Gestionnaire de navigation vers la fiche détaillée du produit
      onPress={onPress}
      // Désactivation si non interactive
      disabled={!onPress}
      // Style avec gestion de l'alignement RTL
      style={[
        card,
        styles.product,
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
      // Déclaration d'accessibilité
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {/* Vignette miniature carrée vert menthe avec icône sac de courses */}
      <ProductThumb name={product.name} uri={product.photo} size={48} />

      {/* Bloc descriptif du produit */}
      <View style={{ flex: 1, minWidth: 0, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        {/* Nom de l'article en gras vert forêt */}
        <Text
          style={[styles.cardTitle, { textAlign: isRTL ? 'right' : 'left' }]}
          numberOfLines={1}
        >
          {product.name}
        </Text>
        {/* Sous-ligne complète : Catégorie · Unité · Prix en DT */}
        <Text
          style={[styles.cardSub, { textAlign: isRTL ? 'right' : 'left' }]}
          numberOfLines={1}
        >
          {subLine}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * 🎯 COMPOSANT : InfoRow
 * 📌 Mission : Afficher une ligne d'information clé/valeur (ex: "Dernier prix : 14.500 DT / L", "Magasin : Monoprix").
 * 👁️ Ce que l'utilisateur voit à l'écran :
 *    - Une ligne horizontale (encadrée dans une carte blanche si `plain = false`, ou épurée sans fond si `plain = true`)
 *      inversée en arabe (RTL).
 *    - Le label descriptif en gris ardoise d'un côté.
 *    - La valeur de l'autre côté en vert forêt par défaut, rouge corail si `tone === 'danger'`, ou vert vif si `tone === 'good'`.
 */
// Composant de ligne clé/valeur
export function InfoRow({ label, value, tone, plain = false }: {
  /** Intitulé de la ligne d'information */
  label: string;
  /** Valeur affichée en face du libellé */
  value: string;
  /** Coloration sémantique optionnelle de la valeur (`'danger'` en rouge corail, `'good'` en vert) */
  tone?: 'danger' | 'good';
  /** Si `true`, affiche la ligne sans fond blanc ni coins arrondis (mode liste simple) */
  plain?: boolean;
}) {
  // Détection du sens d'écriture
  const { isRTL } = useTranslation();

  // Rendu de la ligne
  return (
    <View
      style={[
        plain ? styles.infoPlain : [card, styles.info],
        { flexDirection: isRTL ? 'row-reverse' : 'row' },
      ]}
    >
      {/* Label descriptif */}
      <Text style={[styles.cardSub, { textAlign: isRTL ? 'right' : 'left' }]}>{label}</Text>
      {/* Valeur mise en évidence */}
      <Text
        style={[
          styles.cardTitle,
          { textAlign: isRTL ? 'left' : 'right' },
          tone === 'danger' && { color: colors.coral },
          tone === 'good' && { color: colors.green },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

/** Feuilles de styles géométriques et typographiques */
const styles = StyleSheet.create({
  // Carte maîtresse de budget en vert forêt avec padding de 20px
  budget: { backgroundColor: colors.forest, borderRadius: radius.card, padding: 20, gap: 6 },
  // Bouton de partitionnement du budget dans le cadre vert
  partitionBtn: {
    marginTop: 10,
    backgroundColor: colors.mint,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  // Texte gras vert forêt du bouton pilule de partitionnement
  partitionBtnText: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  // Surtitre vert menthe discret
  budgetLabel: { color: colors.mint, fontSize: 11, fontWeight: '500' },
  // Montant restant ou dépassé en grand format (34px)
  budgetAmount: { color: colors.white, fontSize: 34, lineHeight: 46, fontWeight: '600' },
  // Ligne de rappel du montant total alloué
  budgetLine: { color: colors.mint, fontSize: 13 },
  // Piste sombre de la jauge budgétaire
  track: { height: 7, borderRadius: 4, backgroundColor: colors.track, marginTop: 8, overflow: 'hidden' },
  // Remplissage dynamique coloré de la jauge
  fill: { height: 7, borderRadius: 4 },
  // Ligne de disposition flexible avec justification spatiale
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  // Montant consommé en blanc pur
  spent: { color: colors.white, fontSize: 13, fontWeight: '500' },
  // Pourcentage consommé en vert menthe
  pct: { color: colors.mint, fontSize: 12 },
  // Intervalle de dates en bas de carte
  range: { color: colors.mint, fontSize: 10, fontWeight: '500', marginTop: 8 },
  // Conteneur regroupant l'icône vectorielle et le nom de catégorie
  iconTitle: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  // Titre principal de carte en vert forêt (14px, semi-bold)
  cardTitle: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.forest },
  // Sous-titre gris ardoise de carte (12px)
  cardSub: { fontSize: 12, lineHeight: 17, fontWeight: '500', color: colors.muted },
  // Piste claire de mini-jauge
  trackLight: { height: 6, borderRadius: 3, backgroundColor: colors.border },
  // Ligne compacte de transaction récente avec hauteur minimale de 72px
  txn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 72 },
  // Médaillon carré vert menthe de 42x42 avec icône vectorielle
  tile: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  // Détail secondaire d'achat ou note de transaction
  txnDetail: { fontSize: 11, lineHeight: 16, color: colors.muted },
  // Carte de dépense directe avec hauteur minimale de 80px
  expense: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 80 },
  // Carte de produit d'épicerie avec vignette photo
  product: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 72 },
  // Ligne clé/valeur encadrée dans une carte blanche
  info: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  // Ligne clé/valeur épurée sans bordure
  infoPlain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, gap: 12 },
  // Pourcentage de consommation de catégorie
  categoryPctText: { fontSize: 11, fontWeight: '700' },
  // Mention pour les catégories sans budget alloué
  categoryNoBudget: { fontSize: 10.5, color: colors.muted, fontStyle: 'italic' },
});
