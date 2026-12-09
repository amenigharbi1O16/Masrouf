/**
 * FICHIER : src/components/VoiceTransactionModal.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-056-VOICE-MODAL
 * COMPOSANT : VoiceTransactionModal (Modal Interactif de Transaction Vocale Intelligente)
 *
 * MISSION DU FICHIER :
 * Permettre à tout profil (Utilisateur standard, Parent, Enfant) de dicter une transaction avec le micro du clavier :
 * 1. L'ouverture par le micro d'accueil focalise le champ phrase; le micro du clavier dicte le texte.
 * 2. La langue parlée est choisie dans le clavier, puis le parseur Masrouf analyse le texte reçu.
 * 3. Sélecteur de langue d'analyse (Auto, FR, AR, EN) avec conversion arabizi -> arabe pour l'analyse.
 * 4. Exemples d'achats et de dépenses, sans opérations Don ni Allocation dans cette modale.
 * 5. Aperçu interactif 100 % modifiable avant validation : Produit ou Dépense.
 *    - Modification du montant (DT), libellé, catégorie existante ou nouvelle (avec % d'allocation budgétaire), date, magasin, quantité et unité.
 * 6. Validation finale et écriture persistante dans SQLite via `actions.applyVoiceTransaction`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Monté dans l'écran d'accueil (`src/app/(tabs)/index.tsx`) et ouvert par le bouton microphone flottant en bas de page.
 * Il réduit la friction de saisie en transformant une phrase dictée depuis le clavier (FR, AR, EN, Derja tunisienne)
 * en aperçu de produit ou de dépense, enregistré dans SQLite uniquement après confirmation.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Une feuille modale blanche glissant depuis le bas (`sheet`) sur un voile noir semi-transparent.
 * - Un en-tête RTL-adaptatif avec titre « Transaction vocale », consigne FR/AR/EN et bouton circulaire de fermeture.
 * - Une bannière rouge `AlertBanner` en cas de phrase vide, montant absent ou échec SQLite.
 * - Une rangée de 4 pastilles de langue (`✨ Auto`, `🇫🇷 Français`, `🇹🇳 العربية`, `🇬🇧 English`).
 * - Le champ de phrase reçoit automatiquement le focus à l'ouverture pour afficher le clavier et son micro de dictée.
 * - Une carte de transcription éditable avec badge de langue détectée (FR/AR/EN).
 * - Un bandeau horizontal défilant affichant les 10 puces d'exemples rapides.
 * - Dès qu'une phrase est analysée, une carte d'aperçu (`previewCard`) à bordure lavande contenant tous les champs modifiables
 *   et le bouton vert de confirmation finale, suivi d'une alerte native récapitulative en Dinars Tunisiens (DT).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`useEffect`, `useRef`, `useState`) : gestion des états de saisie/analyse, du focus et de l'animation.
 * - `react-native` (`Alert`, `Keyboard`, `Modal`, `Platform`, `ScrollView`, `StyleSheet`, `Text`, `TextInput`, `TouchableOpacity`, `View`) :
 *   modale glissante, clavier virtuel, défilement, champs éditables et alerte de succès.
 * - `@expo/vector-icons` (`Ionicons`) : icônes du micro, fermeture, langue et type d'opération.
 * - `@/components/ui` (`AlertBanner`, `Button`) : bannière d'erreur rouge et bouton de validation avec spinner.
 * - `@/constants/theme` (`colors`) : couleurs de charte Masrouf (`forest`, `mint`, `white`, `gray`).
 * - `@/state/store` (`useStore`) : accès aux catégories SQLite et à la persistance (`actions.applyVoiceTransaction`).
 * - `@/state/types` (`ParsedVoiceTransaction`) : contrat TypeScript de la transaction vocale analysée et éditable.
 * - `@/utils/format` (`formatTND`) : formatage du montant à 3 décimales en DT dans l'alerte de confirmation.
 * - `@/utils/i18n` (`useTranslation`) : traductions (`t`), inversion droite-à-gauche (`isRTL`) et langue d'interface active (`langue`).
 * - `@/utils/voiceParser` (`detectLanguage`, `parseVoiceInput`, `toArabicScript`) : détection linguistique, normalisation arabizi -> arabe et extraction NLP.
 */

// ============================================================================
// IMPORTS ET DÉPENDANCES TECHNIQUES DE LA MODALE VOCALE
// ============================================================================

// Icônes vectorielles Ionicons : affiche la croix de fermeture, le micro, le badge langue, l'étincelle aperçu et les icônes de type
import { Ionicons } from '@expo/vector-icons';
// React et hooks : `useCallback`/`useState`/`useRef`/`useEffect` gèrent l'analyse et le focus du champ
import React, { useCallback, useEffect, useRef, useState } from 'react';
// Primitifs visuels et natifs de React Native utilisés pour construire la feuille modale et ses contrôles
import {
  // Affiche la boîte de dialogue native « Transaction enregistrée ! » avec montant formaté après écriture dans SQLite
  Alert,
  Keyboard,
  // Affiche la modale glissante par-dessus l'écran d'accueil (`animationType="slide"`, fond transparent)
  Modal,
  // Ajuste le défilement quand le clavier virtuel est ouvert
  Platform,
  // Assure le défilement vertical du corps et le défilement horizontal des 10 exemples, des catégories et des enfants
  ScrollView,
  // Compile la feuille de styles native `styles` utilisée sur toute la modale
  StyleSheet,
  // Affiche titres, statuts du micro, libellés de formulaire, badges d'alerte et textes des puces cliquables
  Text,
  // Rend modifiables en direct la transcription vocale et chaque champ de l'aperçu (montant, libellé, catégorie, %, date, magasin, quantité, unité)
  TextInput,
  // Boutons tactiles pour la croix, les indices de langue, le micro, les exemples, les types et les catégories
  TouchableOpacity,
  // Conteneurs structurant le voile, la feuille blanche, l'en-tête, la zone micro, les cartes et les rangées de champs
  View,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
// Conteneur clavier sécurisé multi-plateforme (Android / iOS / Web) + direction LTR racine pour modales
import { KeyboardModalContainer } from '@/components/KeyboardModalContainer';
// Composants UI partagés : `AlertBanner` affiche les erreurs rouges, `Button` affiche la validation avec spinner
import { AlertBanner, Button } from '@/components/ui';
// Charte graphique Masrouf
import { colors } from '@/constants/theme';
// Magasin global : fournit les catégories et l'action d'écriture SQLite
import { useStore } from '@/state/store';
// Type TypeScript structurant l'aperçu éditable (`type`, `amount`, `title`, `categoryId`, `date`, `recipientChildId`, `initialAllocationPercent`, etc.)
import type { ParsedVoiceTransaction } from '@/state/types';
// Utilitaire de devise : formate le montant final en Dinars Tunisiens (ex: `3,000 DT`) dans l'alerte de succès
import { formatTND } from '@/utils/format';
// Système d'internationalisation : fournit `t` (libellés traduits), `isRTL` (inversion arabe), `langue` et `traduireCategorie`
import { useTranslation } from '@/utils/i18n';
// Moteur d'analyse NLP : détecte la langue, normalise l'arabizi et extrait la transaction
import { detectLanguage, parseVoiceInput, toArabicScript } from '@/utils/voiceParser';

/**
 * Propriétés attendues par le composant `VoiceTransactionModal`.
 */
interface VoiceTransactionModalProps {
  // Contrôle l'affichage de la feuille modale à l'écran (`true` = ouverte, `false` = masquée)
  visible: boolean;
  // Callback déclenché lors de la fermeture (clic sur croix, bouton retour Android/iOS ou après validation réussie)
  onClose: () => void;
  // Callback optionnel exécuté après l'enregistrement effectif de la transaction dans SQLite
  onSuccess?: () => void;
}

/**
 * Phrases d'essai de produits et de dépenses affichées en puces horizontales.
 */
const SAMPLE_PHRASES = [
  "شريت حليب وخبز بألفين", // 1. Arabe / Tunisien (Achat : 2 DT lait et pain)
  "J'ai acheté du lait et du pain pour 3 dinars", // 2. Français (Achat : 3 DT lait et pain)
  "I bought milk and bread for 5 dinars", // 3. Anglais (Achat : 5 DT lait et pain)
  "J'ai acheté des courses pour 45 dinars", // 4. Français (Achat : 45 DT courses)
  "دفعت فاتورة الكهرباء 75 دينار", // 5. Arabe standard (Dépense : facture électricité 75 DT)
  "I paid the internet bill 30 dinars", // 6. Anglais (Dépense : facture internet 30 DT)
  "J'ai payé une facture d'électricité de 75 dinars", // 7. Dépense en français
  "دفعت فاتورة الإنترنت 30 دينار", // 8. Dépense en arabe
  "I paid 12 dinars for transport", // 9. Expense in English
  "خلصت عشرين دينار في الصيدلية", // 10. Dépense en Derja tunisienne
];

/**
 * MISSION DU COMPOSANT : VoiceTransactionModal
 *   Focalise le champ à l'ouverture pour la dictée au clavier, l'édition de l'aperçu et la persistance SQLite après confirmation.
 */
export function VoiceTransactionModal({
  visible,
  onClose,
  onSuccess,
}: VoiceTransactionModalProps) {
  // Données globales (utilisateurs, catégories), utilisateur connecté (`me`) et actions d'écriture SQLite
  const { db, actions } = useStore();
  // Outils d'internationalisation : fonction de traduction `t`, direction `isRTL`, langue UI courante `langue` et traducteur catégorie
  const { t, isRTL, langue, traduireCategorie } = useTranslation();

  // Helper trilingue léger garantissant un rendu homogène en FR, AR et EN
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // Langue choisie uniquement pour l'analyse locale; la dictée dépend du clavier du téléphone.
  const [selectedVoiceLang, setSelectedVoiceLang] = useState<'auto' | 'fr' | 'ar' | 'en'>('auto');
  // Texte brut ou converti affiché dans la zone de transcription modifiable
  const [transcript, setTranscript] = useState('');
  // Objet structuré extrait par `parseVoiceInput` puis affiné tactilement par l'utilisateur (null tant qu'aucune phrase n'est analysée)
  const [parsed, setParsed] = useState<ParsedVoiceTransaction | null>(null);
  // Verrou de chargement affiché en spinner sur le bouton de confirmation pendant l'écriture SQLite
  const [busy, setBusy] = useState(false);
  // Message d'erreur affiché dans `AlertBanner` (phrase vide, montant manquant ou erreur store)
  const [error, setError] = useState('');
  const transcriptInputRef = useRef<TextInputInstance>(null);

  // À l'ouverture, placer le curseur dans la phrase pour afficher directement le clavier.
  useEffect(() => {
    if (!visible) return;
    const focusTimer = setTimeout(() => transcriptInputRef.current?.focus(), 350);
    return () => clearTimeout(focusTimer);
  }, [visible]);

  /**
   * MISSION DE LA FONCTION : analyzeText
   *   Analyse sémantiquement la phrase saisie ou dictée via `voiceParser.ts` (FR, AR, EN, Derja tunisienne),
   *   convertit l'arabizi en alphabet arabe si la langue détectée est `'ar'` et pré-remplit la fiche d'aperçu modifiable.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Met à jour la carte d'aperçu (`previewCard`) avec type, montant, libellé et catégorie, ou affiche un message si le montant manque.
   */
  const analyzeText = useCallback(
    (text: string) => {
      if (!text.trim()) {
        setParsed(null);
        return;
      }
      // Choix de la langue forcée ou détection automatique depuis le contenu de la phrase
      const detected = selectedVoiceLang !== 'auto' ? selectedVoiceLang : detectLanguage(text);
      // Normalisation vers l'écriture arabe uniquement si langue `'ar'` (sans altérer les montants chiffrés)
      const normalized = detected === 'ar' ? toArabicScript(text) : text;
      // La saisie vocale propose uniquement un produit/achat ou une dépense.
      const result = parseVoiceInput(normalized, db.categories, [], false);
      if (result.type !== 'purchase' && result.type !== 'expense') {
        result.type = 'expense';
        result.title = normalized.trim();
        result.label = normalized.trim();
        result.recipientChildId = undefined;
        result.recipientName = undefined;
        result.childId = undefined;
        result.childName = undefined;
        result.needsChildSelection = false;
      }
      // Valeur initiale par défaut de l'allocation budgétaire (5%) en cas d'ajout d'une nouvelle catégorie
      if (result && !result.initialAllocationPercent) {
        result.initialAllocationPercent = 5;
      }
      setParsed(result);

      // Détection d'une phrase sans montant : avertir immédiatement l'utilisateur
      if (result && !result.hasAmount) {
        setError(
          tr(
            'Phrase sans montant détecté. Veuillez préciser le montant en dinars (ex: 15 dinars, ألفين).',
            'لم يتم العثور على مبلغ في الجملة. يرجى تحديد المبلغ بالدينار (مثال: ألفين، 15 دينار).',
            'No amount detected in your sentence. Please include an amount in dinars (e.g., 15 dinars).'
          )
        );
      } else {
        setError('');
      }
    },
    [selectedVoiceLang, db.categories, langue]
  );

  const closeModal = () => {
    Keyboard.dismiss();
    transcriptInputRef.current?.blur();
    onClose();
  };

  /**
   * MISSION DE LA FONCTION : handleSelectSample
   *   Injecte une des 10 phrases d'exemple prédéfinies dans le champ texte et déclenche immédiatement son analyse NLP.
   */
  const handleSelectSample = (sample: string) => {
    setTranscript(sample);
    analyzeText(sample);
  };

  /**
   * MISSION DE LA FONCTION : handleConfirm
   *   Valide le montant (> 0), puis enregistre définitivement le produit ou la dépense dans SQLite via `actions.applyVoiceTransaction`.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   *   Active le spinner sur le bouton pendant l'écriture SQLite, affiche une alerte d'erreur en cas d'échec,
   *   ou ouvre la boîte `Alert.alert` avec le libellé et le montant formaté en DT puis ferme la modale.
   */
  const handleConfirm = async () => {
    if (!parsed) return;

    // Garde-fou 1 : empêcher l'enregistrement d'une transaction à montant nul ou négatif
    if (parsed.amount <= 0) {
      setError(
        tr(
          'Veuillez spécifier un montant valide supérieur à 0.',
          'يرجى إدخال مبلغ صحيح أكبر من 0.',
          'Please enter a valid amount greater than 0.'
        )
      );
      return;
    }

    setBusy(true);
    setError('');

    // Écriture atomique dans la base SQLite locale et mise à jour réactive du store global
    const res = await actions.applyVoiceTransaction(parsed);
    setBusy(false);

    if (!res.ok) {
      setError(
        res.error ??
          tr(
            'Erreur lors de l’enregistrement de la transaction.',
            'حدث خطأ أثناء حفظ المعاملة.',
            'Error saving the transaction.'
          )
      );
    } else {
      // Confirmation visuelle native avec montant formaté à 3 décimales (ex: 3,000 DT)
      Alert.alert(
        tr('Transaction enregistrée !', 'تم حفظ المعاملة!', 'Transaction saved!'),
        tr(
          `L’opération "${parsed.title || parsed.label}" de ${formatTND(parsed.amount)} a été enregistrée avec succès dans votre journal SQLite.`,
          `تم تسجيل "${parsed.title || parsed.label}" بمبلغ ${formatTND(parsed.amount)} بنجاح في سجلك.`,
          `"${parsed.title || parsed.label}" for ${formatTND(parsed.amount)} has been saved to your ledger.`
        )
      );
      if (onSuccess) onSuccess();
      closeModal();
    }
  };

  return (
    // Fenêtre modale glissante depuis le bas (`slide`) affichée sur voile semi-transparent
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={closeModal}
    >
      {/* Conteneur clavier sécurisé iOS/Android/Web + direction LTR racine pour éviter double inversion RTL */}
      <KeyboardModalContainer visible={visible} placement="bottom">
        {/* Feuille modale blanche arrondie en haut (92% de hauteur max de l'espace au-dessus du clavier) */}
        <View style={styles.sheet}>
          {/* En-tête RTL-adaptatif : titre principal, consigne multilingue et bouton croix circulaire */}
          <View
            style={[
              styles.header,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={{ flex: 1 }}>
              {/* Titre traduit « Transaction vocale » aligné selon LTR/RTL */}
              <Text
                style={[styles.title, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {t('transaction_vocale')}
              </Text>
              {/* Indique que le clavier dicte et que Masrouf analyse ensuite la phrase */}
              <Text
                style={[styles.subtitle, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {tr(
                  'Le champ est prêt : touchez le micro du clavier pour dicter.',
                  'الحقل جاهز: اضغط على ميكروفون لوحة المفاتيح للإملاء.',
                  'The text field is ready: tap your keyboard mic to dictate.'
                )}
              </Text>
            </View>

            {/* Bouton circulaire gris clair fermant la modale */}
            <TouchableOpacity
              onPress={closeModal}
              style={styles.closeBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.forest} />
            </TouchableOpacity>
          </View>

          {/* Corps principal défilant verticalement (clavier persistant sur tap pour naviguer entre champs) */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            contentContainerStyle={styles.body}
          >
            {/* Bannière d'erreur rouge affichée en cas de phrase vide, montant manquant ou erreur SQLite */}
            {error ? (
              <AlertBanner tone="danger" title={t('erreur')} detail={error} />
            ) : null}

            <Text style={[styles.samplesLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
              {tr('Langue d’analyse (facultatif) :', 'لغة التحليل (اختياري):', 'Analysis language (optional):')}
            </Text>
            {/* Ces pastilles guident uniquement l'analyse; le clavier choisit la langue de dictée. */}
            <View style={[styles.langPillRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {/* Pastille 1 : mode automatique calé sur la langue UI + détection NLP du texte */}
              <TouchableOpacity
                style={[styles.langPill, selectedVoiceLang === 'auto' && styles.langPillActive]}
                onPress={() => setSelectedVoiceLang('auto')}
                activeOpacity={0.8}
              >
                <Text style={[styles.langPillText, selectedVoiceLang === 'auto' && styles.langPillTextActive]}>
                  ✨ Auto
                </Text>
              </TouchableOpacity>
              {/* Pastille 2 : analyse la phrase comme du français */}
              <TouchableOpacity
                style={[styles.langPill, selectedVoiceLang === 'fr' && styles.langPillActive]}
                onPress={() => setSelectedVoiceLang('fr')}
                activeOpacity={0.8}
              >
                <Text style={[styles.langPillText, selectedVoiceLang === 'fr' && styles.langPillTextActive]}>
                  🇫🇷 Français
                </Text>
              </TouchableOpacity>
              {/* Pastille 3 : analyse la phrase comme de l'arabe */}
              <TouchableOpacity
                style={[styles.langPill, selectedVoiceLang === 'ar' && styles.langPillActive]}
                onPress={() => setSelectedVoiceLang('ar')}
                activeOpacity={0.8}
              >
                <Text style={[styles.langPillText, selectedVoiceLang === 'ar' && styles.langPillTextActive]}>
                  🇹🇳 العربية
                </Text>
              </TouchableOpacity>
              {/* Pastille 4 : analyse la phrase comme de l'anglais */}
              <TouchableOpacity
                style={[styles.langPill, selectedVoiceLang === 'en' && styles.langPillActive]}
                onPress={() => setSelectedVoiceLang('en')}
                activeOpacity={0.8}
              >
                <Text style={[styles.langPillText, selectedVoiceLang === 'en' && styles.langPillTextActive]}>
                  🇬🇧 English
                </Text>
              </TouchableOpacity>
            </View>

            {/* Carte de transcription reconnue ou saisie au clavier, avec analyse NLP en direct */}
            <View style={styles.transcriptCard}>
              <View style={[styles.transcriptHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={[styles.transcriptLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {t('phrase_reconnue')} :
                </Text>

                {/* Badge vert menthe affichant la langue détectée dans la phrase (AR, EN ou FR) */}
                {parsed?.detectedLanguage && (
                  <View style={[styles.langBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="language-outline" size={13} color={colors.forest} />
                    <Text style={styles.langBadgeText}>
                      {parsed.detectedLanguage === 'ar'
                        ? '🇹🇳 العربية'
                        : parsed.detectedLanguage === 'en'
                        ? '🇬🇧 English'
                        : '🇫🇷 Français'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Champ texte multiligne éditable (aligné à droite si interface RTL ou phrase détectée en arabe) */}
              <TextInput
                ref={transcriptInputRef}
                style={[
                  styles.transcriptInput,
                  { textAlign: isRTL || parsed?.detectedLanguage === 'ar' ? 'right' : 'left' },
                ]}
                value={transcript}
                onChangeText={(txt) => {
                  setTranscript(txt);
                  analyzeText(txt);
                }}
                placeholder={tr(
                  "Ex: J'ai acheté du lait pour 2 dinars...",
                  'مثال: شريت حليب وخبز بألفين...',
                  'Ex: I bought milk and bread for 5 dinars...'
                )}
                multiline
              />
            </View>

            {/* Bandeau horizontal des phrases d'essai pour les produits et les dépenses */}
            <View style={styles.samplesSection}>
              <Text style={[styles.samplesLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                {tr('Phrases d’essai rapides :', 'جمل تجريبية سريعة :', 'Quick sample phrases:')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.samplesScroll, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
              >
                {SAMPLE_PHRASES.map((sample, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.sampleChip}
                    onPress={() => handleSelectSample(sample)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.sampleChipText}>{sample}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Aperçu structuré et 100% modifiable de la transaction extraite (affiché dès que `parsed` est non nul) */}
            {parsed && (
              <View style={styles.previewCard}>
                {/* En-tête de l'aperçu avec icône étincelle et titre */}
                <View style={[styles.previewHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Ionicons name="sparkles" size={16} color={colors.mint} />
                  <Text style={[styles.previewTitle, { flex: 1, textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('apercu_transaction')}{' '}
                    {tr('(Modifiable avant validation)', '(قابل للتعديل قبل الحفظ)', '(Editable before saving)')}
                  </Text>
                </View>

                {/* 1. Type d'opération modifiable : Produit ou Dépense */}
                <Text style={[styles.previewSectionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {tr("Type d'opération :", 'نوع العملية :', 'Operation type:')}
                </Text>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  {/* Bouton Produit (crée un produit + un achat dans SQLite) */}
                  <TouchableOpacity
                    style={[
                      styles.typeSelectBtn,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      parsed.type === 'purchase' && styles.typeSelectBtnActive,
                    ]}
                    onPress={() => setParsed((prev) => prev ? { ...prev, type: 'purchase' } : null)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="cart-outline"
                      size={14}
                      color={parsed.type === 'purchase' ? colors.white : colors.forest}
                    />
                    <Text
                      style={[
                        styles.typeSelectBtnText,
                        parsed.type === 'purchase' && styles.typeSelectBtnTextActive,
                      ]}
                    >
                      {tr('Produit', 'منتج', 'Product')}
                    </Text>
                  </TouchableOpacity>

                  {/* Bouton type Dépense (ajoute une dépense directe dans SQLite) */}
                  <TouchableOpacity
                    style={[
                      styles.typeSelectBtn,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      parsed.type === 'expense' && styles.typeSelectBtnActive,
                    ]}
                    onPress={() => setParsed((prev) => prev ? { ...prev, type: 'expense' } : null)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="receipt-outline"
                      size={14}
                      color={parsed.type === 'expense' ? colors.white : colors.forest}
                    />
                    <Text
                      style={[
                        styles.typeSelectBtnText,
                        parsed.type === 'expense' && styles.typeSelectBtnTextActive,
                      ]}
                    >
                      {tr('Dépense', 'مصروف', 'Expense')}
                    </Text>
                  </TouchableOpacity>

                </View>

                {/* 2. Montant modifiable en TND (accepte virgule ou point décimal) */}
                <View style={[styles.previewRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {tr('Montant (TND) :', 'المبلغ (د.ت) :', 'Amount (TND):')}
                  </Text>
                  <TextInput
                    style={[styles.editableInput, { textAlign: isRTL ? 'left' : 'right' }]}
                    value={String(parsed.amount)}
                    keyboardType="decimal-pad"
                    onChangeText={(val) => {
                      const num = parseFloat(val.replace(',', '.'));
                      setParsed((prev) => (prev ? { ...prev, amount: isNaN(num) ? 0 : num } : null));
                    }}
                  />
                </View>

                {/* 3. Libellé / Titre de la transaction modifiable */}
                <View style={[styles.previewRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {tr('Libellé :', 'العنوان :', 'Label:')}
                  </Text>
                  <TextInput
                    style={[
                      styles.editableInput,
                      {
                        flex: 1,
                        marginLeft: isRTL ? 0 : 10,
                        marginRight: isRTL ? 10 : 0,
                        textAlign: isRTL ? 'right' : 'left',
                      },
                    ]}
                    value={parsed.title || parsed.label || ''}
                    onChangeText={(txt) => {
                      setParsed((prev) => (prev ? { ...prev, title: txt, label: txt } : null));
                    }}
                    placeholder={tr('Ex: Lait et pain', 'مثال: حليب وخبز', 'Ex: Milk and bread')}
                  />
                </View>

                {/* 4. Catégorie : badge d'incertitude éventuel, ruban horizontal existant, champ libre (création SQLite si nouvelle) et % budget */}
                <View style={{ marginVertical: 4 }}>
                  <View
                    style={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4,
                    }}
                  >
                    <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {tr('Catégorie :', 'الفئة :', 'Category:')}
                    </Text>
                    {/* Pastille ambrée affichée lorsque le moteur NLP n'a pas pu classer la phrase avec certitude */}
                    {parsed.isUncertainCategory && (
                      <View style={styles.uncertainBadge}>
                        <Text style={styles.uncertainBadgeText}>
                          {tr('⚠️ À confirmer', '⚠️ يرجى التأكيد', '⚠️ Confirm')}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Ruban horizontal des catégories existantes issues de SQLite (`db.categories`) */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      gap: 6,
                      paddingVertical: 4,
                    }}
                  >
                    {db.categories.map((c) => {
                      const isSelected = parsed.categoryId === c.id;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={[
                            styles.catChip,
                            isSelected && styles.catChipActive,
                          ]}
                          onPress={() =>
                            setParsed((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    categoryId: c.id,
                                    categoryName: c.name,
                                    isUncertainCategory: false,
                                  }
                                : null
                            )
                          }
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.catChipText,
                              isSelected && styles.catChipTextActive,
                            ]}
                          >
                            {traduireCategorie(c.name)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Saisie ou modification directe du nom de la catégorie (si introuvable dans `db.categories`, `applyVoiceTransaction` la créera dans SQLite) */}
                  <TextInput
                    style={[styles.editableInput, { marginTop: 6, textAlign: isRTL ? 'right' : 'left' }]}
                    value={parsed.categoryName || ''}
                    onChangeText={(catTxt) => {
                      const normalizedInput = catTxt.trim().toLowerCase();
                      const match = db.categories.find(
                        (c) => {
                          const rawName = (typeof c.name === 'string' ? c.name : String(c.name || '')).toLowerCase();
                          const translated = traduireCategorie(rawName).toLowerCase();
                          return rawName === normalizedInput || translated === normalizedInput;
                        }
                      );
                      setParsed((prev) =>
                        prev
                          ? {
                              ...prev,
                              categoryId: match ? match.id : 'custom-voice-cat',
                              categoryName: match ? match.name : catTxt,
                              isUncertainCategory: false,
                            }
                          : null
                      );
                    }}
                    placeholder={tr(
                      'Nom exact de la catégorie...',
                      'اسم الفئة الدقيق...',
                      'Exact category name...'
                    )}
                  />

                  {/* Pourcentage d'allocation du budget (1 à 100 %, 5 % par défaut) attribué dans le budget actif si la catégorie est nouvellement suivie */}
                  <View style={[styles.previewRow, { marginTop: 6, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {tr(
                        'Allocation du budget (%) :',
                        'نسبة تخصيص الميزانية (%) :',
                        'Budget allocation (%):'
                      )}
                    </Text>
                    <TextInput
                      style={[styles.editableInput, { width: 75, textAlign: 'center' }]}
                      value={String(parsed.initialAllocationPercent ?? 5)}
                      keyboardType="numeric"
                      onChangeText={(pctVal) => {
                        const val = parseInt(pctVal, 10);
                        setParsed((prev) =>
                          prev
                            ? {
                                ...prev,
                                initialAllocationPercent: isNaN(val)
                                  ? 5
                                  : Math.min(100, Math.max(1, val)),
                              }
                            : null
                        );
                      }}
                    />
                  </View>
                </View>

                {/* 5. Date ISO modifiable (`AAAA-MM-JJ`) */}
                <View style={[styles.previewRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {tr('Date (AAAA-MM-JJ) :', 'التاريخ (YYYY-MM-DD) :', 'Date (YYYY-MM-DD):')}
                  </Text>
                  <TextInput
                    style={[styles.editableInput, { minWidth: 120, textAlign: isRTL ? 'left' : 'right' }]}
                    value={parsed.date}
                    onChangeText={(d) => {
                      setParsed((prev) => (prev ? { ...prev, date: d } : null));
                    }}
                  />
                </View>

                {/* 6. Champs spécifiques affichés uniquement lorsque le type est « Achat » (`purchase`) */}
                {parsed.type === 'purchase' && (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    {/* Magasin / enseigne */}
                    <View style={[styles.previewRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {tr('Magasin :', 'المتجر :', 'Store:')}
                      </Text>
                      <TextInput
                        style={[
                          styles.editableInput,
                          {
                            flex: 1,
                            marginLeft: isRTL ? 0 : 10,
                            marginRight: isRTL ? 10 : 0,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                        value={parsed.store || ''}
                        onChangeText={(s) => setParsed((prev) => prev ? { ...prev, store: s } : null)}
                        placeholder={tr('Ex: Monoprix, Épicerie...', 'مثال: مغازة، عطار...', 'Ex: Supermarket, Grocery...')}
                      />
                    </View>

                    {/* Quantité numérique et unité de mesure */}
                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                          {tr('Quantité :', 'الكمية :', 'Quantity:')}
                        </Text>
                        <TextInput
                          style={[styles.editableInput, { textAlign: isRTL ? 'right' : 'left', marginTop: 4 }]}
                          value={String(parsed.quantity || 1)}
                          keyboardType="decimal-pad"
                          onChangeText={(q) => {
                            const num = parseFloat(q.replace(',', '.'));
                            setParsed((prev) => prev ? { ...prev, quantity: isNaN(num) ? 1 : num } : null);
                          }}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.previewFieldLbl, { textAlign: isRTL ? 'right' : 'left' }]}>
                          {tr('Unité :', 'الوحدة :', 'Unit:')}
                        </Text>
                        <TextInput
                          style={[styles.editableInput, { textAlign: isRTL ? 'right' : 'left', marginTop: 4 }]}
                          value={parsed.unit || 'pièce'}
                          onChangeText={(u) => setParsed((prev) => prev ? { ...prev, unit: u } : null)}
                          placeholder={tr('Ex: pièce, kg, L', 'مثال: قطعة، كغ، لتر', 'Ex: piece, kg, L')}
                        />
                      </View>
                    </View>
                  </View>
                )}

                {/* Bouton principal de validation finale : déclenche `handleConfirm` et l'écriture SQLite */}
                <View style={{ marginTop: 12 }}>
                  <Button
                    label={t('confirmer_transaction')}
                    onPress={handleConfirm}
                    loading={busy}
                  />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardModalContainer>
    </Modal>
  );
}

/** Feuille de styles graphiques de la modale vocale et de l'aperçu modifiable */
const styles = StyleSheet.create({
  // Voile noir semi-transparent alignant la feuille blanche en bas de l'écran
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  // Feuille blanche glissante à coins supérieurs arrondis (24 px) occupant jusqu'à 92% de la hauteur disponible
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingBottom: 16,
  },
  // Barre d'en-tête supérieure avec filet gris clair en bas
  header: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  // Titre principal vert forêt en gras extra-fort
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forest,
  },
  // Sous-titre gris indiquant les langues vocales prises en charge
  subtitle: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  // Bouton circulaire gris clair contenant l'icône croix de fermeture
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Marges intérieures du corps défilant de la modale
  body: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
  },
  // Carte gris très clair encadrant la transcription vocale éditable
  transcriptCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  // Libellé « Phrase reconnue : » au-dessus du champ de saisie
  transcriptLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gray,
    marginBottom: 4,
  },
  // Zone de saisie multiligne de la phrase dictée ou tapée
  transcriptInput: {
    fontSize: 14,
    color: colors.forest,
    fontWeight: '500',
    minHeight: 40,
  },
  // Section regroupant le titre et le bandeau défilant des 10 exemples
  samplesSection: {
    marginBottom: 16,
  },
  // Titre de la section des phrases d'essai rapides
  samplesLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.gray,
    marginBottom: 8,
  },
  // Alignement horizontal des puces d'exemples avec espacement de 8 px
  samplesScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  // Puce cliquable individuelle d'une phrase d'exemple
  sampleChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Texte d'exemple en vert forêt dans chaque puce
  sampleChipText: {
    fontSize: 12,
    color: colors.forest,
    fontWeight: '600',
  },
  // Carte d'aperçu modifiable à fond clair et bordure lavande (#C7D2FE)
  previewCard: {
    backgroundColor: '#FAFBFD',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
    gap: 10,
    marginTop: 6,
  },
  // En-tête interne de la carte d'aperçu séparé par un trait fin
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
  },
  // Titre de la carte d'aperçu
  previewTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  // Ligne clé/valeur alignant libellé à gauche et champ éditable à droite
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  // Libellé gris des champs de l'aperçu (Montant, Libellé, Catégorie, Date...)
  previewFieldLbl: {
    fontSize: 13,
    color: colors.gray,
    fontWeight: '600',
  },
  // Style réservé/hérité pour l'affichage en lecture seule d'une valeur d'aperçu
  previewFieldVal: {
    fontSize: 14,
    color: colors.forest,
    fontWeight: '700',
  },
  // Style réservé/hérité pour un badge de type de transaction
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  // Style réservé/hérité pour le texte du badge de type
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  // Champ de saisie blanc bordé utilisé pour modifier montant, libellé, catégorie, %, date, magasin, quantité et unité
  editableInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 15,
    fontWeight: '800',
    color: colors.forest,
    minWidth: 90,
    textAlign: 'right',
    backgroundColor: colors.white,
  },
  // Sous-titre de section dans l'aperçu (« Type d'opération : »)
  previewSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.gray,
    marginTop: 4,
    marginBottom: 4,
  },
  // Bouton de choix de type (Produit / Dépense) à l'état inactif
  typeSelectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // État sélectionné du bouton de type : fond vert forêt plein
  typeSelectBtnActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  // Libellé du bouton de type inactif
  typeSelectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forest,
  },
  // Libellé blanc du bouton de type sélectionné
  typeSelectBtnTextActive: {
    color: colors.white,
  },
  // Badge ambré d'avertissement « ⚠️ À confirmer » lorsque la catégorie est incertaine
  uncertainBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  // Texte brun foncé du badge de catégorie incertaine
  uncertainBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  // Puce de catégorie inactive dans le ruban horizontal
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Puce de catégorie sélectionnée : fond vert menthe avec bordure vert forêt
  catChipActive: {
    backgroundColor: colors.mint,
    borderColor: colors.forest,
  },
  // Texte d'une puce de catégorie inactive
  catChipText: {
    fontSize: 12,
    color: colors.forest,
    fontWeight: '600',
  },
  // Texte en gras renforcé pour la puce de catégorie sélectionnée
  catChipTextActive: {
    fontWeight: '800',
    color: colors.forest,
  },
  // Rangée centrée des 4 indices de langue d'analyse (Auto, FR, AR, EN)
  langPillRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  // Pastille individuelle de langue d'analyse (état inactif)
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Pastille de langue d'analyse active : fond vert forêt plein
  langPillActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  // Libellé d'une pastille de langue inactive
  langPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
  // Libellé blanc de la pastille de langue sélectionnée
  langPillTextActive: {
    color: colors.white,
  },
  // En-tête de la carte de transcription alignant le titre et le badge de langue détectée
  transcriptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  // Badge vert menthe pâle affichant la langue détectée dans la phrase
  langBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  // Texte du badge de langue détectée
  langBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forest,
  },
});
