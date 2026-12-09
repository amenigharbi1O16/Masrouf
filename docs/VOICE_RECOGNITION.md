# Saisie vocale dans Masrouf

## Fonctionnement

Masrouf utilise la dictée vocale du clavier installé sur le téléphone. Le bouton micro de l'accueil ouvre la fenêtre de saisie; le champ de phrase y reçoit automatiquement le focus et le clavier s'ouvre. Touchez le micro de ce clavier pour dicter. La voix est convertie en texte par le service du clavier; Masrouf reçoit ce texte et lance son analyse existante.

Le bouton Masrouf n'enregistre pas d'audio et ne démarre pas un moteur de reconnaissance vocale. L'application n'envoie ni audio ni texte à un serveur de transcription. Aucun module natif supplémentaire n'est requis pour Expo Go.

## Utilisation

1. Toucher le bouton micro sur l'accueil pour ouvrir **Transaction vocale**.
2. Le champ est automatiquement sélectionné et le clavier s'ouvre; toucher le micro du clavier pour dicter.
3. Vérifier la phrase et l'aperçu Masrouf. Si le montant ou sa devise n'est pas bien transcrit, corriger le texte ou les champs de l'aperçu.
4. Confirmer pour enregistrer la transaction dans SQLite. Rien n'est enregistré avant cette confirmation.

Si le clavier n'affiche pas de micro, vérifier ses réglages de saisie vocale et ses autorisations système, ou saisir la phrase au clavier. Les autorisations du microphone sont gérées par le clavier et Android; Masrouf ne demande pas l'accès direct au microphone pour ce parcours.

## Analyse des produits, dépenses et montants

Masrouf réutilise `src/utils/voiceParser.ts`. L'aperçu propose uniquement **Produit** (achat de produit) ou **Dépense**. Les phrases détectées comme don ou allocation sont traitées comme une dépense dans ce parcours; les autres écrans et opérations de l'application ne sont pas changés.

Le montant est interprété en dinars tunisiens (TND). Les chiffres sont normalisés depuis plusieurs écritures numériques, y compris les chiffres arabes, persans et devanagari. Le parseur reconnaît les devises `DT`, `TND`, `dinar(s)`, `dinnar`, `دينار` et `دنانير`, ainsi que des nombres écrits en français, anglais, arabe/Derja, espagnol, italien, allemand et portugais. Un nombre en lettres après un marqueur de prix comme « pour », « for », « por », « für » ou « بـ » peut aussi être pris pour le montant sans répéter le mot dinar. Il distingue les quantités physiques telles que « deux kilos » du prix lorsqu'un prix monétaire est indiqué. La dictée peut quand même confondre des nombres; relire le montant avant de confirmer.

Exemples de phrases :

- « J'ai acheté deux kilos de pommes pour 5 dinars. »
- « I bought apples for 5 dinars. »
- « شريت تفاح بخمسة دنانير. »
- « chrit tfe7a b khamsa dinar »

Pour l'arabe et la Derja, le clavier peut produire de l'arabe ou de l'arabizi selon sa langue et ses réglages. Le texte reste modifiable. Les pastilles de langue Masrouf orientent son analyse; elles ne changent pas la langue du clavier. Pour les langues qui ne figurent pas dans les règles de nombres ci-dessus, les montants dictés en chiffres restent interprétables, mais Masrouf ne peut pas garantir l'interprétation de nombres écrits en toutes lettres.

## Expo Go et limites

L'application s'ouvre avec les commandes habituelles :

```powershell
npm install
npx expo start
```

Scanner le QR code avec Expo Go. La dictée dépend du clavier et du service vocal configurés sur le téléphone; leur disponibilité, leurs langues, leur précision et leur besoin d'Internet peuvent varier selon l'appareil et ses réglages. Masrouf ne peut pas garantir qu'un clavier donné propose le micro ou reconnaisse correctement le tunisien parlé. En l'absence de dictée, la saisie manuelle et les autres fonctions SQLite restent disponibles.
