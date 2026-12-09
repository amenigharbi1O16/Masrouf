# Documentation du code source

Cette documentation décrit les **104 fichiers de `src/`**, les scripts de développement, les principaux fichiers de configuration et les relations écran → composant → logique. Les numéros sont ceux du code lu le 3 décembre 2026. Les écrans utilisent en général `Screen` (`src/components/Screen.tsx`) comme gabarit; les composants réutilisables sont décrits dans leur propre section.

> Périmètre : fichiers source maintenus du projet. `node_modules/`, `.expo/` et `dist/` sont des dépendances, caches ou sorties générées, pas du code source Masrouf. Aucun fichier TypeScript/TSX applicatif n’a été modifié pour produire ce document.

## 1. Architecture et arborescence

```text
src/
  app/          routes Expo Router, organisées en écrans utilisateur, Parent et Produit
  components/   composants visuels partagés et composants de formulaires
  constants/    thème, unités et mots-clés de catégories
  db/           ouverture SQLite, migrations et requêtes SQL
  hooks/        hooks de thème et de préférence système
  i18n/         traductions françaises, anglaises et arabes
  state/        types métier, état global, sélecteurs et pont SQLite
  theme/        réexports du thème
  utils/        règles métier et services locaux (montants, catégories, PDF, etc.)
```

- **Démarrage et navigation :** `src/app/_layout.tsx` (lignes 68–199) monte `SafeAreaProvider`, `StoreProvider`, `DrawerProvider`, `LanguageProvider`, `DrawerHost` et la pile Expo Router. `Gate` protège les routes et renvoie les profils non-Parent hors de `(admin)` (lignes 79–136). `src/app/index.tsx` (48–74) choisit la route d’accueil ou affiche `LoadingScreen`.
- **Données :** `src/db/database.ts` (47–56, 89–1323) ouvre le fichier local `masrouf.db`; `src/state/sqlite-bridge.ts` charge et convertit les lignes SQL vers les objets TypeScript; `src/state/store.tsx` garde l’état React réactif et appelle le pont lors des mutations. Le miroir AsyncStorage du Store restaure les données au redémarrage (317–360, 520–527).
- **Conséquence :** aucune synchronisation parent/enfant entre appareils n’est définie dans le code. Les analyses familiales lisent les profils et opérations présents dans la base locale de l’appareil (voir `src/app/(admin)/budget-analyses.tsx` 114–117 et `src/components/ChildrenBudgetAnalytics.tsx` 187–225). Le code de confidentialité décrit aussi le stockage local dans `src/app/(admin)/confidentialite.tsx`.
- **Flux transaction :** écran ou modale → `useStore()` → action métier dans `store.tsx` → `sqlite-bridge.ts` → SQLite. Les sélecteurs de `src/state/selectors.ts` recalculent les totaux et statuts affichés.
- **Vocal actuel :** le micro de l’accueil ouvre une modale; son champ prend le focus et la dictée est fournie par le microphone du clavier. Il n’y a pas d’enregistrement audio Masrouf ni de backend vocal (`src/components/VoiceTransactionModal.tsx` 140–157, 306–315; `README.md`, section « Saisie vocale »).

## 2. Dossier `src/app/` — écrans et routes

Chaque plage « rendu » couvre le JSX de l’écran ou de la branche indiquée. Les conditions visibles sont précisées à côté. Les styles d’un écran sont déclarés à la fin du fichier lorsqu’il possède un `StyleSheet`.

### Racine et navigation

- **`src/app/_layout.tsx` — conteneur et contrôle de session.** JSX racine : 166–199. Il affiche l’attente via `LoadingScreen` jusqu’au chargement, la barre de statut et la pile sans en-tête natif; il monte les providers cités plus haut. Les redirections et la restriction `(admin)` sont dans `Gate` 68–136.
- **`src/app/index.tsx` — aiguillage racine.** Lignes 48–74 : ne dessine pas de page métier; affiche `LoadingScreen` pendant l’hydratation puis `Redirect` vers la route calculée par `homeRouteFor` (`src/utils/session.ts` 46–53).
- **`src/app/(tabs)/_layout.tsx` — navigation utilisateur.** Lignes 44–71 : configure les cinq routes `index`, `produits`, `calendrier`, `analyses`, `reglages` dans Expo Router `Tabs`; les écrans sont aussi accessibles via tiroir.
- **`src/app/(admin)/_layout.tsx` — navigation Parent.** Lignes 39–51 : pile Expo Router sans contenu métier; déclare les pages enfants, analyses, dashboard, historique et confidentialité.
- **`src/app/produit/_layout.tsx` — navigation produit.** Lignes 39–51 : pile pour la fiche `/produit/[id]` et son historique.

### Accueil et navigation de l’utilisateur

- **`src/app/(tabs)/index.tsx` — accueil/tableau de bord.** Affichage principal : 321–974; les composants de carte sont définis dans `Cards.tsx` (BudgetCard 80–193, CategoryCard 194–299, TransactionRow 300–373, ExpenseCard 374–434, ProductCard 435–508, InfoRow 509–547). Le contenu varie selon Parent, Enfant ou utilisateur : résumé du budget et reste, catégories, transactions récentes et raccourcis. Bouton « Ajouter une catégorie » : 410–427; il ouvre `CustomCategoryModal` aux lignes 950–962. Micro d’accueil : 920–947; il ouvre `VoiceTransactionModal` aux lignes 964–968. Le filtre de rôle et les montants commencent aux lignes 145–293. Le design du micro est un cercle vert forêt 58×58 avec icône menthe.
- **`src/app/welcome.tsx` — accueil de découverte.** Rendu des trois phases : 255–400 (logo et CTA), 401–555 (carrousel de présentation), 556–854 (choix Compte personnel ou Famille/Parent); styles 873–1176. Appelle `BotanicalBackground`, `LanguageSelector`, `MasroufLogo` et les primitives typographiques/boutons. Les transitions et choix de rôle sont gérés dans le composant 91–254.
- **`src/app/login.tsx` — connexion.** JSX 158–255 : sélecteur de langue, bannière/logo, champs e-mail/mot de passe, erreurs, bouton de connexion et lien inscription. Appelle `LanguageSelector`, `MasroufLogo`, `Screen`, `AlertBanner`, `Input`, `Button`. La validation et la connexion locale se trouvent dans la logique du composant 83–157 et le Store.
- **`src/app/inscription.tsx` — création de compte.** JSX 172–360, styles 361–418 : langue, nom/e-mail/mot de passe et confirmation, critères, choix personnel/famille, alertes et navigation login. Appelle `LanguageSelector`, `Screen` et les composants `ui`. Les contrôles de saisie et l’action d’inscription sont dans 82–171; les règles réutilisées sont dans `utils/security.ts`.
- **`src/app/onboarding.tsx` — assistant en trois étapes.** JSX 138–332 : accueil/logo, choix des catégories, récapitulatif et validation; le bouton final appelle `completeOnboarding`. Appelle `MasroufLogo`, `TransactionRow`, `CategoryPicker`, `Screen` et `ui`. Le bouton de passage à l’étape suivante dépend de la sélection (états et fonctions 78–137, JSX 218–322).
- **`src/app/(tabs)/produits.tsx` — catalogue produits.** Rendu principal 174–379, styles 380–441 : recherche/filtres, cartes produit, accès à l’ajout et état vide. Appelle `ProductCard` (`Cards.tsx`), `Screen` et `ui`; les filtres utilisent les données du Store.
- **`src/app/(tabs)/calendrier.tsx` — calendrier des budgets.** JSX principal 153–462 : navigation par mois, total dépensé, jauge et périodes budgétaires; cartes et lignes par `InfoRow` et `ui`. Les calculs de période et interactions sont dans 82–152; le rendu du calendrier est dans 153–462.
- **`src/app/(tabs)/analyses.tsx` — analyses utilisateur et familiale.** État vide 425–441; écran principal 442–1228; styles 1229–1694. Affiche indicateurs, répartitions et historiques avec `PillBarChart`, `EmptyState`, `SectionTitle`; pour Parent, appelle `ChildrenBudgetAnalytics` (ligne 1213). `isParent` conditionne la section enfants (124–135 et rendu final).
- **`src/app/(tabs)/reglages.tsx` — préférences.** Écran 212–466; helper `Row` déclaré dans 85–142. Affiche profil, budget, catégories, points, sécurité, langues, manuel PDF et déconnexion. Appelle `LanguageSelector`, `Screen` et `ui`; le lien PDF est 437–444 et ouvre `ouvrirManuelUtilisation`.

### Espace Parent

- **`src/app/(admin)/dashboard.tsx` — tableau familial.** Rendu 170–544, styles 545–1002 : en-tête/tiroir/notifications, carte « enveloppe enfants », quatre raccourcis, enfants et activité récente. Les blocs visuels sont repérés par commentaires JSX aux lignes 175–528. Utilise `Screen`, `useDrawer` et `ui`; filtre enfants et allocations aux lignes 151–157.
- **`src/app/(admin)/enfants.tsx` — gestion des comptes enfants.** Liste et cartes 492–796; création 797–890; identifiants 892–951; allocation 952–1098; réinitialisation mot de passe 1099–1170; succès 1171–1236; styles 1237–1561. Les cartes montrent identité, alloué/dépensé/restant, jauge et actions. `submitCreateChild` valide nom, Gmail et mot de passe puis appelle `actions.createChild` (273–345); `submitGiveMoney` valide et demande confirmation en cas de dépassement (398–424). Appelle `KeyboardModalContainer`, `Screen`, `Input`, `Button`, `AlertBanner`.
- **`src/app/(admin)/budget-analyses.tsx` — budgets du foyer.** JSX principal 331–722, styles 723–1010 : jauge du budget, montant consommé/restant, enveloppes par catégorie, graphe mensuel, résumé enfant et modale d’édition. Enfants reliés par `parentId`/`familyId` (114–117); appelle `ChildrenBudgetAnalytics` (631–636), `PillBarChart`, `Screen` et `ui`.
- **`src/app/(admin)/historique.tsx` — journal familial.** JSX 176–336, styles 337–440 : filtres et liste chronologique des achats, dépenses et allocations; opérations regroupées/triées dans la logique 85–175. Appelle `Screen` et typographie `ui`.
- **`src/app/(admin)/confidentialite.tsx` — informations sécurité et confidentialité.** JSX 97–167, styles 168–204 : introduction et quatre cartes explicatives; n’effectue pas de synchronisation. Appelle `Screen`, `Body`, `Eyebrow`, `SectionTitle`.

### Formulaires et transaction

- **`src/app/budget-mois.tsx` — période et total du budget.** Enfant : branche lecture seule 181–230 (montant fixé par le parent, bouton de répartition); état de budget introuvable en édition 240–364; formulaire normal 365–572. Champs date/total, statut de période, erreurs et boutons. Le montant global n’est pas éditable dans la branche Enfant.
- **`src/app/allocation-budget.tsx` — enveloppes par catégorie.** Rendu 256–369; affiche période, `InfoRow` total/alloué/non-alloué, champs par catégorie, alertes et bouton. Le calcul de ton extrait est 123–127; `computeAutomatedBudgetAllocations` est défini dans `utils/budgetReevaluation.ts` 172–295. `create` enregistre seulement si total positif et pas de dépassement (222–245); les champs et leur blocage sont 308–350.
- **`src/app/nouveau-produit.tsx` — création simultanée produit + achat.** JSX 212–438, styles 439–519 : nom, marque, photo, catégorie, unité, prix, quantité, date/magasin, aperçu de budget et boutons. Appelle `PhotoSourceModal`, `SelectField`, `Screen`, `Input`, `Button`. Validation et enregistrement sont 165–207; ajout photo 273–331.
- **`src/app/nouvel-achat.tsx` — nouvel achat d’un produit déjà au catalogue.** JSX 70–110 : surtitre, `PurchaseForm`, comparer/enregistrer et annuler. La navigation passe par le comparateur; `PurchaseForm` est défini dans `components/PurchaseForm.tsx`.
- **`src/app/nouvelle-depense.tsx` — dépense directe.** JSX 73–116 : titre, surtitre, `ExpenseForm`, enregistrer/annuler. Le formulaire réutilisé est défini dans `components/ExpenseForm.tsx`.
- **`src/app/modifier-produit.tsx` — modifier fiche produit.** État produit absent 101–147; formulaire 148–270 : nom, marque, photo, catégorie, unité, enregistrer/annuler. Appelle `PhotoSourceModal`, `SelectField`, `Screen`, `Input` et `ui`.
- **`src/app/modifier-achat.tsx` — modifier/supprimer achat.** Produit introuvable 127–137; formulaire 138–202 avec `PurchaseForm` verrouillé sur l’article; comparer, annuler et supprimer avec confirmation. Le Store ajuste les totaux selon la différence.
- **`src/app/modifier-depense.tsx` — modifier/supprimer dépense.** État introuvable 78–138; formulaire 139–200 avec `ExpenseForm` prérempli, sauvegarde, annulation et suppression confirmée.
- **`src/app/comparer-prix.tsx` — validation avant achat.** État d’erreur/données manquantes 137–236; comparaison principale 237–349 : fiche produit, variation `PriceIndicator`, historique précédent, `PriceChart`, impact budget, confirmer/modifier. Les deux boutons séparent confirmation et correction.
- **`src/app/confirmation.tsx` — résultat d’enregistrement.** JSX 111–209 : médaillon de validation, message, montant, catégorie, consommation et boutons de retour/continuation; `InfoRow`, `Screen`, `Button`.

### Produit, historique, points et notifications

- **`src/app/produit/[id].tsx` — fiche produit.** Produit absent 94–156; vue 157–347 : identité/photo, mesures/prix, `PriceChart`, statistiques et boutons historique/achat/modifier. Appelle `InfoRow`, `PriceChart`, `Screen`, `AlertBanner`, `Button`, `EmptyState`.
- **`src/app/produit/historique.tsx` — tickets d’un produit.** État vide 90–128; liste et graphique 129–253 : historiques d’achats, magasin, quantité/prix/date et actions. Appelle `PriceChart`, `Screen`, `Button`, `EmptyState`.
- **`src/app/notifications.tsx` — centre de notifications.** État vide 112–169; liste 170–255 : nombre non lus, action « tout marquer lu », cartes d’alertes et raccourcis. Les notifications sont triées dans le composant 67–111; appelle `Screen`, `Button`, `EmptyState`.
- **`src/app/points.tsx` — niveaux et récompenses.** JSX 98–229 : rang, points, jauge, séries, règles et périodes avec `TransactionRow`; bouton de récompense conditionnel. Calcul `pointsFor` vient de `state/selectors.ts`.
- **`src/app/felicitations.tsx` — célébration d’une période réussie.** JSX 98–183 : trophée, période, points/bonus et boutons vers succès ou accueil. L’effet marque la récompense comme célébrée à l’ouverture.
- **`src/app/changer-mot-de-passe.tsx` — sécurité du compte.** JSX 139–219 : titre variable obligatoire/volontaire, bannière, champs de mot de passe et bouton désactivé tant que les critères ne sont pas valides; utilise `Input`, `AlertBanner`, `Button`.

### Catégories, manuel et aiguillage

- **`src/app/gerer-categories.tsx` — sélection des catégories suivies.** JSX 153–222, styles 223–246 : catégories par type, compteur, avertissement si la sélection est vide, suppression confirmée, sauvegarder/annuler. `CategoryPicker` est défini dans `components/CategoryPicker.tsx`; logique de bascule/sauvegarde 83–151.
- **`src/app/manuel-utilisation.tsx` — manuel.** Données de pages FR/EN/AR environ 90–410; écran 485–619; styles 620–792. Affiche les pastilles de langue, bouton de PDF externe, page A4 simulée et pagination. Le bouton ouvre `ouvrirFichierPdfNatif` de `utils/pdf.ts`.

## 3. Fichiers fi `src/components/`

### Écrans, navigation w menus

- [AppHeader.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/AppHeader.tsx) — barre fou9 l’écran. [Screen.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/Screen.tsx) houwa elli y3ayetlou. Ywarri titre, bouton retour wala menu, cloche notifications w raccourci réglages. Bouton retour ya3mel `router.back()`; el cloche temchi lel notifications; el menu y7ell drawer. **Lignes :** rendu 80–225, styles 226–260. **Appelle :** `useDrawer`, `useRouter`, `useAuth`, `useStore`, `useTranslation`; ma yركّبch composant UI enfant. **Bibliothèques :** React, React Native, Expo Router, `@expo/vector-icons`.
- [Screen.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/Screen.tsx) — gabarit mta3 écran: zone sûre, fond, en-tête AppHeader, scroll vertical w clavier ma yghatteech formulaires. Yesta3mlouh barcha routes, kif Accueil, budget, analyses, login, fiches produits. Yakhou contenu écran fi `children`; ynajjem zeda yaffichi bouton flottant. **Lignes :** rendu 89–211, styles 212–265. **Appelle :** `AppHeader`, `useTranslation`; fournit `SafeAreaView`, défilement, évitement clavier et FAB au contenu appelant. **Bibliothèques :** React, React Native, `react-native-safe-area-context`.
- [DrawerContext.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/DrawerContext.tsx) — ma yaffich chay wa7dou. Y7afeظ b état menu: ouvert wala msakker. AppHeader w écran parent ynajmou yطلبو menou `open()`; les drawers yسكّrou rou7hom ki user ykhtar destination. **Lignes :** contexte/provider et fonctions 63–88. **Appelle :** aucun composant; expose `useDrawer`, `DrawerProvider`. **Bibliothèques :** React Context et hooks.
- [DrawerHost.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/DrawerHost.tsx) — [`_layout.tsx`](C:/Users/USER/Documents/react-native-project/masrouf/src/app/_layout.tsx) yركّbou mara wa7da fi racine. Y9ra rôle men store: parent/admin → AdminDrawer; user/enfant → AppDrawer. **Lignes :** choix et rendu 41–52. **Appelle :** `AdminDrawer`, `AppDrawer`, `useStore`. **Bibliothèques :** React.
- [AdminDrawer.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/AdminDrawer.tsx) — menu latéral mta3 parent/famille. DrawerHost houwa elli yaffichih lel parent. Ywarri liens espace familial, gestion enfants, budgets, historique, notifications w réglages/manuel/langue. **Lignes :** logique/rendu 99–412, styles 413–555. **Appelle :** `SideDrawer`, `LanguageSelector`, `MasroufLogo`, `useDrawer`, `useStore`, `useAuth`, `useTranslation`. **Bibliothèques :** React, React Native, Expo Router, `react-native-safe-area-context`, `@expo/vector-icons`.
- [AppDrawer.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/AppDrawer.tsx) — menu mta3 user normal/enfant, zeda yji men DrawerHost. Yجهّز liens w sous-titre role, ba3d y3addi kol chay lel [SideDrawer.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/SideDrawer.tsx). **Lignes :** construction et rendu 53–115. **Appelle :** `SideDrawer`, `useStore`, `useTranslation`. **Bibliothèques :** React.
- [SideDrawer.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/SideDrawer.tsx) — panneau visuel partagé elli AppDrawer yesta3mlou: voile sombre, menu animé, nom/photo ou logo, rôle, liens cliquables, langue w déconnexion. **Lignes :** rendu/interactions 133–476, styles 477–674. **Appelle :** `MasroufLogo`, `LanguageSelector`, `useDrawer`, `useRouter`, `useAuth`, `useTranslation`. **Bibliothèques :** React, React Native, Expo Router, `react-native-safe-area-context`, `@expo/vector-icons`.
- [BotanicalBackground.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/BotanicalBackground.tsx) — décor SVG botanique. Yesta3mlouh écran [welcome.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/welcome.tsx) comme arrière-plan; ma fihch logique compte/budget. **Lignes :** dessin 46–177, styles 178–203. **Appelle :** couleurs `constants/theme`; aucun composant Masrouf. **Bibliothèques :** React, React Native, `react-native-svg`.
- [MasroufLogo.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/MasroufLogo.tsx) — logo vectoriel Masrouf. Yaffichi fi welcome, login, onboarding w menus. Taille/couleur tetbaddel selon les props. **Lignes :** SVG et variantes 60–147. **Appelle :** couleurs `constants/theme` et primitives SVG; aucun composant Masrouf. **Bibliothèques :** React, React Native, `react-native-svg`.
- [LanguageSelector.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/LanguageSelector.tsx) — boutons FR/EN/AR. Yesta3mlouh welcome, login, inscription, réglages w drawer. Ki user ybaddel langue, y3ayet lel action langue; provider y3awed yترجم l’interface w ya3mel RTL lel arabe. **Lignes :** choix compact/étendu 88–261, styles 262–426. **Appelle :** `useTranslation`, `changerLangue`. **Bibliothèques :** React, React Native.

### Cartes w sélecteurs

- [Cards.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/Cards.tsx) — fichier fih 6 composants:
  - `BudgetCard`: carte budget principale fi Accueil; montant consommé/restant, total, pourcentage w jauge. **Lignes 80–193.**
  - `CategoryCard`: carte catégorie w enveloppe prévue/consommée; tبرز dépassement b couleur d’alerte. **Lignes 194–299.**
  - `TransactionRow`: ligne transaction compacte. Fi Accueil, onboarding w points; yaffichi titre, détail, montant w parfois coche. **Lignes 300–373.**
  - `ExpenseCard`: carte dépense directe dans l’historique récent de l’Accueil. **Lignes 374–434.**
  - `ProductCard`: carte produit fi catalogue w écran comparaison; yaffichi nom, catégorie, unité, prix récent. **Lignes 435–508.**
  - `InfoRow`: ligne label/valeur fi budget, calendrier, fiche produit, confirmation, points w formulaire achat. **Lignes 509–547.** Styles communs 548–617. **Appelle :** `ProductThumb`, `getCategoryIcon`, formatters et traductions. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [ProductThumb.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ProductThumb.tsx) — vignette produit. ProductCard fi Cards.tsx yesta3mlou bech ywarri photo; ken ma famech photo, yaffichi icône produit par défaut. **Lignes :** rendu 59–80, styles 81–93. **Appelle :** aucun composant Masrouf. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [CategoryPicker.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/CategoryPicker.tsx) — liste catégories sélectionnables. Yesta3mlouh [onboarding.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/onboarding.tsx) lel choix initial, w [gerer-categories.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/gerer-categories.tsx) lel gestion ba3d. L’écran ya3tih liste, sélection actuelle w callbacks; il affiche compteur, groupes, icônes w options édition/suppression catégories personnalisées. **Lignes :** props/choix 86–289, styles 290–394. **Appelle :** `SectionTitle`, `getCategoryIcon`, `isChildrenCategory`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [ChildrenBudgetAnalytics.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ChildrenBudgetAnalytics.tsx) — widget suivi budget enfants, yesta3mlouh analyses générales w analyses budget famille. Ywarri alloué, consommé, restant, pourcentage w comparaison par mois. Ma ywarri-ch les détails personnels mta3 achats enfants; ba3d yesta3ml PillBarChart lel historique. **Lignes :** calculs/rendu 100–520, styles 521–669. **Appelle :** `PillBarChart`, `SectionTitle`, `getChildMonthlyHistory`, formatters. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [Chips.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/Chips.tsx) — barre pastilles de filtre. Fi code el actuel ma l9itech écran yimportih مباشرة; el filtres elli fil pages ybaniw ma3moulin directement fil écran. **Lignes :** rendu 66–101, styles 102–135. **Appelle :** `useTranslation`; il n’est pas branché à un écran actuellement. **Bibliothèques :** React, React Native.
- [CustomCategoryModal.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/CustomCategoryModal.tsx) — fenêtre modale maftou7a men l’Accueil bech tzid catégorie. Ykhal-li user ykhtar catégorie suggérée wala yكتب esm jdida, w yحدد type/parts budget. Ya3mel validation w يمنع ta9sim allocations akther men 100%, ba3d y3ayet actions mta3 store. **Lignes :** validation et sauvegarde 269–456; interface 468–1000; styles 1001–1328. **Appelle :** `KeyboardModalContainer`, `AlertBanner`, `Button`, `Input`, `getCategoryIcon`, actions Store. **Bibliothèques :** React, React Native, `@expo/vector-icons`.

### Formulaires w médias

- [ExpenseForm.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ExpenseForm.tsx) — formulaire partagé bin ajout dépense w modification dépense. Les deux écrans yمررولو les valeurs existantes wala vides, catégories w callbacks. Yaffichi catégorie, montant, date, note; yverifi les champs w يعطي alert ken date barra période budget. **Lignes :** validations 112–264, formulaire 265–369. **Appelle :** `SelectField`, `AlertBanner`, `Button`, `Hint`, `Input`, sélecteurs `currentBudget`/`spentByCategory`, `useStore`, formatters, `useTranslation`. **Bibliothèques :** React, React Native.
- [PurchaseForm.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/PurchaseForm.tsx) — formulaire partagé bin achat jdid w édition achat. Yaffichi produit, quantité/unité, prix, magasin/date; yverifi saisie w budget actif. Ki validation tنجah, l’écran appelant yقرر يكمل lel comparaison prix wala ysajjel modification. **Lignes :** validation/calculs 123–236, champs/actions 237–408. **Appelle :** `InfoRow`, `SelectField`, `AlertBanner`, `Body`, `Button`, `Hint`, `Input`, Store, `currentBudget`, unités, formatters et `useTranslation`. **Bibliothèques :** React, React Native, Expo Router.
- [SelectField.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/SelectField.tsx) — champ choix: tap y7ell liste/modal d’options, w sélection ترجع lel écran. Yesta3mlouh ExpenseForm, PurchaseForm, w formulaires produit bech ykhtar catégorie wala unité. **Lignes :** champ et liste 93–240, styles 241–313. **Appelle :** `useTranslation`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [PhotoSourceModal.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/PhotoSourceModal.tsx) — popup choix source photo. Yesta3mlouh [nouveau-produit.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/nouveau-produit.tsx) w [modifier-produit.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/modifier-produit.tsx). Ki user ykhtar caméra/galerie, l’écran y3ayet lel fonctions fi utils/photos.ts; el URI elli ترجع تتخزن fel fiche produit w tafficha ProductThumb. **Lignes :** contenu/actions 83–285, styles 286–390. **Appelle :** `Button`, `useTranslation`; les écrans appelants appellent `utils/photos.ts`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [VoiceTransactionModal.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/VoiceTransactionModal.tsx) — popup saisie vocale/texte men Accueil. Yحلل phrase, يجهّز montant/catégorie/type w les autres champs, ba3d ywarri aperçu قابل للتعديل. Ki user y2akked, yeb3ath transaction lel action mta3 store. **Lignes :** focus auto et analyse 126–279; interface 280–779; styles 780–1087. Le champ reçoit le focus 150–157 et utilise la dictée du clavier (aucun micro Masrouf dans la modale); `analyzeText` 167–209; confirmation 234–275. **Appelle :** `KeyboardModalContainer`, `AlertBanner`, `Button`, `parseVoiceInput`, `detectLanguage`, `toArabicScript`, `useStore`, `formatTND`, `useTranslation`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [PriceChart.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/PriceChart.tsx) — graphique ligne évolution prix. Yesta3mlouh écran détail produit, historique produit w comparateur. L’écran yمرّرلو liste points/date/prix; composant يرسم courbe w libellés. **Lignes :** calculs/rendu 77–283, styles 284–359. **Appelle :** formatteur `dt` et `useTranslation`. **Bibliothèques :** React, React Native.
- [KeyboardModalContainer.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/KeyboardModalContainer.tsx) — conteneur pour les modales qui doivent rester visibles avec le clavier ouvert; utilisé par catégorie, formulaire enfant, analyses budget et saisie vocale. **Lignes :** écoute clavier et placement 39–130, styles 131–148. **Appelle :** aucun composant Masrouf. **Bibliothèques :** React, React Native (`Modal`, clavier et vues natives).

### Fichiers fi `src/components/ui/`

Hedhom brique sghira: l’écran yمرّر props, w kol wa7da ترسم partie UI معروفة.

- [AlertBanner.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/AlertBanner.tsx) — message visuel succès/erreur/attention/info. Yesta3mlouh formulaires, réglages, écran enfants, budget w modales bech ywarri message elli écran déjà قررou. tone yحدد couleur/icône; composant ma ya3melch validation wa7dou. **Lignes :** rendu 90–146, styles 147–166. **Appelle :** `useTranslation`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [Button.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/Button.tsx) — bouton partagé: action principale, secondaire wala destructive. Barcha écrans yesta3mlouh. label howa texte, onPress houwa action, loading ywarri spinner, disabled ywa9ef clic. **Lignes :** rendu et interaction 69–119, styles 120–135. **Appelle :** aucun composant Masrouf. **Bibliothèques :** React, React Native (`Pressable`, `ActivityIndicator`).
- [EmptyState.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/EmptyState.tsx) — affichage explicatif ki liste/section fergha, kif ma famech produit, notification, historique wala budget. L’écran y3tih titre, texte, icône w bouton optionnel; bouton ynajjem yb3ath lel action “zid awel produit” par exemple. **Lignes :** rendu 72–104, styles 105–137. **Appelle :** `Button`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [Input.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/Input.tsx) — champ texte standardisé mta3 login, inscription, budget, dépense, achat, recherche w réglages. Ywarri label, valeur, placeholder w clavier adapté. L’écran yمدّلو erreur/aide; ken champ invalide, ywarri bordure/message rouge. **Lignes :** champ et gestion visuelle 84–180, styles 181–223. **Appelle :** `useTranslation`. **Bibliothèques :** React, React Native.
- [PillBarChart.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/PillBarChart.tsx) — graphique capsules mensuel. Yesta3mlouh analyses w [ChildrenBudgetAnalytics](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ChildrenBudgetAnalytics.tsx). L’écran y3tih valeurs déjà محضّرة; user ki yenzel 3la barre, chart ywarri détail mois: consommé, alloué, restant w pourcentage. **Lignes :** format montant 88–109; graphique 110–360; styles 361–527. **Appelle :** `formatTND`; reçoit les éléments d’historique. **Bibliothèques :** React, React Native.
- [PriceIndicator.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/PriceIndicator.tsx) — pastille comparaison prix fi [comparer-prix.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/comparer-prix.tsx). Yaffichi premier achat, hausse, baisse wala stabilité, avec montant/pourcentage elli calculhom écran/selectors. **Lignes :** rendu 71–179, styles 180–199. **Appelle :** `dt`, type `PriceChange`, `useTranslation`. **Bibliothèques :** React, React Native, `@expo/vector-icons`.
- [Skeleton.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/Skeleton.tsx) — formes animées pendant chargement. Naftes el fichier fih LoadingScreen, écran complet elli yesta3mlouh [app/index.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/index.tsx) w [_layout.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/app/_layout.tsx) wa9t database/session mazelt ma wajdetch. LoadingScreen مركّب men plusieurs Skeleton. **Lignes :** composant Skeleton 56–112, LoadingScreen 113–133, styles 134–143. **Appelle :** `Skeleton`. **Bibliothèques :** React, React Native (`Animated`, `Platform`).
- [Typography.tsx](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/Typography.tsx) — 4 styles de texte partagés: Eyebrow surtitre, SectionTitle titre, Body paragraphe, Hint aide sghira. Yesta3mlouhom presque tous les écrans; ينسق taille/couleur w alignement FR/EN/AR. **Lignes :** déclarations des quatre composants 58–166. **Appelle :** `useTranslation`. **Bibliothèques :** React, React Native.
- [ui/index.ts](C:/Users/USER/Documents/react-native-project/masrouf/src/components/ui/index.ts) — point d’export wa7ed lel composants UI. Par exemple écran ينجم يعمل import `{ Button, Input }` from `@/components/ui`; hedha fichier ma yaffichich contenu. **Lignes :** exports 1–49. **Appelle :** réexporte les huit fichiers UI listés ci-dessus. **Bibliothèques :** aucune; imports locaux seulement.

### Kifech composant يوصل lel écran?

Exemple bouton formulaire:

`nouvelle-depense.tsx` (lignes 73–116)
    ↓ yركّب `ExpenseForm` w yبعث `onSubmit`
`ExpenseForm.tsx` (lignes 112–369)
    ↓ yesta3mel `Input`, `SelectField`, `AlertBanner`, `Button`
`ui/Button.tsx` (lignes 69–119)
    ↓ wa9t user yenzel, ynنفذ `onPress`
`nouvelle-depense.tsx`
    ↓ ينادي action fel Store w يمشي lel écran confirmation

## 4. Dossier `src/state/` — types, calculs et mutations

- **`types.ts` (56–561)** : contrats `Role`, `AccountType`, `Category`, `User`, `Budget`, `Product`, `Purchase`, `Expense`, `MoneyAllocation`, `ParsedVoiceTransaction`, `DB`, `Result`; aucun rendu.
- **`store.tsx` (301–2838)** : `StoreProvider` et `useStore`, hydratation/mise en miroir locale et actions métier. Les créations de catégorie sont 1596–1695; création enfant 1754–1820; allocation parent→enfant 1848–2025; transaction vocale 2434–2625. Les pages appellent ses actions pour persister et rafraîchir l’UI.
- **`sqlite-bridge.ts` (101–1475)** : assemble les lignes SQL dans `DB`; conversions utilisateur et relations familiales; écritures `sqliteAddUser` 737–759, budget 898–998, produit 999–1016, achat 1068–1087, catégorie 1223–1252 et allocations/transactions. Appelé par `store.tsx` et `database.ts`.
- **`selectors.ts` (60–555)** : calculs purs utilisés par les écrans : périodes/budgets (60–86), transactions (118–240), synthèse/statut (249–348), historique prix (364–436), dépenses mensuelles et points (450–555). Aucun rendu.
- **`seed.ts` (116–246)** : fabrique le jeu initial quand SQLite et stockage miroir sont vides; aucune page propre, les données alimentent login/accueil.

## 5. Dossier `src/db/` — persistance

- **`database.ts` (47–1323)** : ouvre SQLite mobile (`masrouf.db`), initialise le schéma et expose sauvegarde locale; les migrations sont dans `migrate.ts`.
- **`database.web.ts` (42–1392)** : adaptateur de base pour le Web avec interface compatible; ne remplace pas la base SQLite mobile.
- **`migrate.ts` (373–639)** : création/mise à niveau progressive du schéma; conserve la compatibilité des anciennes données.
- **`queries.ts` (52–2456)** : types et opérations SQL de compatibilité pour authentification/utilisateurs, catégories, produits, achats, dépenses, budgets et agrégats analytiques. Les fichiers écran passent généralement par le Store/pont.

## 6. Dossiers utilitaires, constantes et langue

### `src/utils/`

- **`analyticsHistory.ts` (45–319)** : fabrique périodes et historiques mensuels Parent/Enfant/Utilisateur; consommé par les graphiques et analyses.
- **`assets.ts` (67–87)** : choisit un asset selon la clé et la langue; aucune UI.
- **`auth.tsx` (46–71)** : hook `useAuth`; expose utilisateur, rôle et permissions à la navigation/écrans.
- **`budgetReevaluation.ts` (84–325)** : bornes du mois précédent, dépenses réelles par catégorie (114–148), répartition automatique (172–295) et validation de plafond (315–325). Appelé par `allocation-budget.tsx`.
- **`categoryIcons.ts` (58–422)** : associe une icône aux catégories; utilisé dans les cartes et sélecteurs.
- **`categoryMatching.ts` (39–296)** : normalise noms, reconnaît catégorie canonique Enfant, compare/dédoublonne; utilisé par formulaires, Store et SQLite bridge.
- **`format.ts` (118–435)** : format monnaie DT, dates/périodes, nombres, dates ISO, unité/prix unitaire; affichage de presque tous les écrans.
- **`i18n.ts` (159–417)** : traduction catégorie/niveau, dictionnaire, contexte `LanguageProvider` et hook `useTranslation` (283–417). Fournit RTL et textes aux écrans.
- **`languageStorage.ts` (36–186)** : type `Langue`, choix FR/AR/EN, stockage pré-login et application du sens RTL (74–170); appelé par traductions, réglages et manuel.
- **`notifications.ts` (88–781)** : permissions/canaux et notifications mobiles, badge, calcul d’alertes budget (317–781) et notifications achat/dépense; appelé par Store/écrans.
- **`pdf.ts` (49–185)** : associe les trois PDF, résout l’asset (68–85), ouverture externe (101–161) et navigation vers le manuel (162–185). Appelé par réglages/manuel.
- **`photos.ts` (49–157)** : demande permission, ouvre caméra ou galerie, recadre carré et renvoie URI; appelé par formulaires produit.
- **`security.ts` (48–221)** : hachage mot de passe, critères de robustesse, validation Gmail/e-mail et mot de passe temporaire; inscription, login, comptes enfants.
- **`session.ts` (46–53)** : calcule route d’accueil selon rôle; utilisé par Gate/index.
- **`voiceParser.ts` (132–1059)** : détection texte FR/EN/AR, chiffres/Derja, montant/prix, nom, catégorie, magasin, quantité/unité/date; consommé uniquement après la dictée clavier par `VoiceTransactionModal`.

### `src/constants/`, `src/hooks/`, `src/theme/`, `src/i18n/`

- **`constants/theme.ts` (lignes 28–235)** : couleurs, espacements, rayons, styles de carte/bouton/champ; appliqué aux composants.
- **`constants/units.ts` (lignes 1–57; unités déclarées 47–57)** : liste d’unités standardisées pour formulaire produit/achat.
- **`constants/categoryKeywords.ts` (38–270)** : dictionnaire de mots clés et fonction de rapprochement (202–270); sert à classer le texte de transaction.
- **`hooks/use-theme.ts` (49–57)** : expose le thème courant; aucun affichage à lui seul.
- **`hooks/use-color-scheme.ts` (41–44) et `use-color-scheme.web.ts` (41–65)** : lecture du mode clair/sombre natif/Web.
- **`i18n/fr.json`, `i18n/en.json`, `i18n/ar.json` (lignes 1–830 dans chaque fichier)** : dictionnaires de libellés; lus par `i18n.ts`. Arabe utilise RTL. Aucun rendu direct.
- **`theme/index.ts` (lignes 1–30)** : réexporte le thème pour conserver des imports communs.
- **`global.css` (lignes 1–9)** : règles globales du rendu Web; pas de page native.

## 7. Fichiers racine, scripts et médias

### Configuration/documentation racine

- **`package.json` (lignes 1–55)** : dépendances et scripts `start`, `android`, `ios`, `web`, `lint`, `reset-project`; stack Expo 58, React Native, Router, SQLite et Image Picker. Aucun composant/aucune bibliothèque importée à l’exécution : c’est le manifeste.
- **`package-lock.json` (lignes 1–7726)** : versions et dépendances transitives résolues par npm; aucune UI ni fonction exécutée directement.
- **`app.json` (lignes 1–71)** : identité, orientation, permissions Android, plugins Expo et `microphonePermission: false` pour Image Picker (pas d’enregistrement vocal Masrouf). Configuration lue par Expo, pas de composant.
- **`metro.config.js` (lignes 1–32)** : extensions PDF/WASM, résolution Metro et en-têtes Web requis. Appelle la configuration par défaut Metro; utilise `expo/metro-config` et `path`.
- **`tsconfig.json` (lignes 1–20)** : TypeScript strict et alias `@/*` vers `src/*`; configuration compilateur, pas d’UI.
- **`expo-env.d.ts` (lignes 1–3)** : déclaration des types générés Expo Router; aucune UI/librairie importée.
- **`README.md` (lignes 1–25)** : installation, démarrage, stack locale, test Expo et dictée clavier; documentation seulement.
- **`docs/VOICE_RECOGNITION.md` (lignes 1–42)** : explique le flux clavier → analyse locale et les limites de la dictée; documentation seulement.
- **`LICENSE` (lignes 1–21)** : conditions de licence du dépôt; aucune UI.
- **`.gitignore` (lignes 1–71)** : chemins générés/dépendances exclus de Git; configuration seulement.
- **`.claude/settings.json` (lignes 1–5)** : paramètres d’outils du dépôt; aucune logique Masrouf.
- **`.vscode/extensions.json` (ligne 1)** : recommandations d’extensions pour l’éditeur.
- **`.vscode/settings.json` (lignes 1–7)** : préférences locales de l’éditeur.

### `scripts/`

Scripts Node de génération et de vérification (ce ne sont pas des écrans) :

- **`generate-manuals.mjs` (lignes 1–457)** : génère les PDF du manuel FR/EN/AR. **Appels :** système de fichiers/chemins. **Bibliothèques :** Node `node:fs`, `node:path`.
- **`reset-project.js` (lignes 1–145)** : réinitialisation/scaffold référencé par `package.json`. **Appels :** fichiers et invite de confirmation du terminal. **Bibliothèques :** modules intégrés Node `fs`, `path`, `readline`.
- **`test-admin-drawer-responsiveness.mjs` (lignes 1–81)** : vérifie les règles de responsive du tiroir Parent. **Bibliothèques :** `fs` de Node.
- **`test-admin-privacy.mjs` (lignes 1–41)** : vérifie le cloisonnement des données Admin. **Bibliothèques :** `node:fs`.
- **`test-analyses-and-i18n.mjs` (lignes 1–119)** : contrôles d’analyses et de traductions. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-analyses.mjs` (lignes 1–72)** : assertions sur calculs d’analyse. **Bibliothèques :** `node:assert`.
- **`test-auth-validation-i18n.mjs` (lignes 1–328)** : validation e-mail/mot de passe, langues et RTL. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-budget-restrictions-and-exact-dates.mjs` (lignes 1–87)** : restrictions budgétaires et dates exactes. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-categories-and-budget-distribution.mjs` (lignes 1–152)** : catégories et répartition du budget. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-categories-drawer-pdf-improvements.mjs` (lignes 1–191)** : contrôles catégories, tiroir et manuel PDF. **Bibliothèques :** `fs`, `path`.
- **`test-comprehensive-verification.mjs` (lignes 1–389)** : assertions de vérification transversale. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-consumption-and-percentage-calculations.mjs` (lignes 1–161)** : consommation et pourcentages. **Bibliothèques :** `fs`, `path`.
- **`test-e2e-simulation.mjs` (lignes 1–141)** : simulation du parcours de l’application. **Bibliothèques :** `node:assert`.
- **`test-login-language-persistence-and-drawer-cursor.mjs` (lignes 1–108)** : connexion, persistance langue et navigation du tiroir. **Bibliothèques :** `fs`, `path`.
- **`test-metro-issues-fixed.mjs` (lignes 1–115)** : vérifie configuration Metro et références d’i18n/langue. **Modules :** `@/utils/i18n`, `../utils/i18n`, `@/utils/languageStorage`, `./languageStorage`. **Bibliothèques :** `fs`, `path`, `assert`.
- **`test-migration.mjs` (lignes 1–182)** : contrôles de migration SQLite. **Bibliothèques :** `node:sqlite`.
- **`test-notification-system.mjs` (lignes 1–207)** : assertions de génération et statut des notifications. **Bibliothèques :** `assert`.
- **`test-notifications-and-user-child-drawer.mjs` (lignes 1–47)** : liens notifications et tiroirs User/Enfant. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-pdf-manual-fix.mjs` (lignes 1–74)** : ouverture du manuel dans les trois langues. **Bibliothèques :** `fs`, `path`, `assert`.
- **`test-persistence-across-sessions.mjs` (lignes 1–155)** : persistance SQLite/AsyncStorage et session. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-phone-notifications.mjs` (lignes 1–53)** : vérifications de notifications sur téléphone. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-registration-and-notifications.mjs` (lignes 1–154)** : création compte et notifications. **Bibliothèques :** `node:assert`, `node:fs`.
- **`test-responsive-phone-sizes.mjs` (lignes 1–123)** : vérifie les dimensions téléphone prises en charge. **Bibliothèques :** `fs`, `path`.
- **`test-rtl-and-language-switching.mjs` (lignes 1–137)** : bascule FR/EN/AR et affichage RTL. **Bibliothèques :** `assert`, `fs`, `path`.
- **`test-three-fixes.mjs` (lignes 1–177)** : trois vérifications ciblées de fonctionnalités. **Bibliothèques :** `fs`.
- **`test-user-request-features.mjs` (lignes 1–88)** : bouton d’ajout catégorie et fonctionnalités demandées. **Bibliothèques :** `node:assert`, `node:fs`.

### Médias

Les fichiers média n’ont pas de lignes de code ni de composants; ils sont chargés par configuration/écrans :

- `assets/manuals/manuel_fr.pdf`, `manuel_en.pdf`, `manuel_ar.pdf` : manuels ouverts par `src/utils/pdf.ts`.
- `assets/images/` : `android-icon-background.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `banner_ar.png`, `banner_ar@2x.png`, `banner_ar@3x.png`, `banner_en.png`, `banner_en@2x.png`, `banner_en@3x.png`, `banner_fr.png`, `banner_fr@2x.png`, `banner_fr@3x.png`, `expo-badge-white.png`, `expo-badge.png`, `expo-logo.png`, `favicon.png`, `icon.png`, `logo-glow.png`, `react-logo.png`, `react-logo@2x.png`, `react-logo@3x.png`, `splash-icon.png`, `tutorial-web.png`, `tabIcons/explore.png`, `tabIcons/explore@2x.png`, `tabIcons/explore@3x.png`, `tabIcons/home.png`, `tabIcons/home@2x.png`, `tabIcons/home@3x.png` : icônes, bannières et visuels web/mobile.
- `assets/expo.icon/` : `icon.json`, `Assets/expo-symbol 2.svg`, `Assets/grid.png` : ressources de l’icône Expo.
- `AR/Design system.png` et `FR/Design system.png` : références visuelles, pas des composants exécutés.

## Appels internes w bibliothèques — les autres fichiers source

Houni liste les **imports directs** (ce que chaque fichier appelle lui-même). Les missions et plages de lignes de ces fichiers sont expliquées dans les rubriques `src/app`, `src/state`, `src/db`, `src/utils`, `src/constants`, `src/hooks`, `src/i18n` et `src/theme` ci-dessus. « Composants » désigne les composants visuels; « modules locaux » couvre aussi Store, fonctions utilitaires et types. Les composants de `src/components/` ont déjà leurs appels et bibliothèques dans la section juste au-dessus.

### Fichiers fi `src/app/`

- **`src/app/_layout.tsx`** — Composants : `DrawerHost`, `ui/LoadingScreen`; modules locaux : `DrawerContext`, `Store`, `i18n`, `session`. Bibliothèques : React, React Native, Expo Router, Expo Status Bar, `react-native-safe-area-context`.
- **`src/app/index.tsx`** — Composant : `ui/LoadingScreen`; modules locaux : Store et `session`. Bibliothèques : React, Expo Router.
- **`src/app/(tabs)/_layout.tsx`** — Modules locaux : aucun; bibliothèques : React et Expo Router (`Tabs`).
- **`src/app/(admin)/_layout.tsx`** — Modules locaux : aucun; bibliothèques : React et Expo Router (`Stack`).
- **`src/app/produit/_layout.tsx`** — Modules locaux : aucun; bibliothèques : React et Expo Router (`Stack`).
- **`src/app/(tabs)/index.tsx`** — Composants : `BudgetCard`, `CategoryCard`, `ExpenseCard`, `ProductCard`, `TransactionRow`, `CustomCategoryModal`, `VoiceTransactionModal`, `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, format, i18n, icônes catégories. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/welcome.tsx`** — Composants : `BotanicalBackground`, `LanguageSelector`, `MasroufLogo`, primitives `ui`; modules locaux : thème et traductions. Bibliothèques : React, React Native, `react-native-safe-area-context`, Expo Status Bar, `react-native-svg`, `@expo/vector-icons`, Expo Router.
- **`src/app/login.tsx`** — Composants : `MasroufLogo`, `LanguageSelector`, `Screen`, `AlertBanner`, `Input`, `Button`; modules locaux : auth, session, i18n, sécurité, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/inscription.tsx`** — Composants : `LanguageSelector`, `Screen`, primitives `ui`; modules locaux : auth, i18n, sécurité, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/onboarding.tsx`** — Composants : `MasroufLogo`, `TransactionRow`, `CategoryPicker`, `Screen`, primitives `ui`; modules locaux : Store, thème, i18n, icônes catégories. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(tabs)/produits.tsx`** — Composant : `ProductCard`, `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, types, format, i18n, thème. Bibliothèques : React, React Native, Expo Router.
- **`src/app/(tabs)/calendrier.tsx`** — Composants : `InfoRow`, `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router.
- **`src/app/(tabs)/analyses.tsx`** — Composants : `Screen`, `ChildrenBudgetAnalytics`, `PillBarChart`, `EmptyState`, `SectionTitle`; modules locaux : historique analytique, sélecteurs, Store, catégories, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(tabs)/reglages.tsx`** — Composants : `LanguageSelector`, `Screen`, primitives `ui`; modules locaux : Store, format, i18n, icônes catégories, PDF, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(admin)/dashboard.tsx`** — Composants : `Screen`, primitives `ui`; modules locaux : `DrawerContext`, Store, format, i18n, rapprochement catégories, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(admin)/enfants.tsx`** — Composants : `KeyboardModalContainer`, `Screen`, `Input`, `Button`, `AlertBanner`; modules locaux : Store, types, format, i18n, sécurité, rapprochement catégories, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(admin)/budget-analyses.tsx`** — Composants : `KeyboardModalContainer`, `Screen`, `ChildrenBudgetAnalytics`, `PillBarChart`, primitives `ui`; modules locaux : historique analytique, Store, format, i18n, rapprochement catégories, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(admin)/historique.tsx`** — Composants : `Screen`, typographie `ui`; modules locaux : Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/(admin)/confidentialite.tsx`** — Composants : `Screen`, `Body`, `Eyebrow`, `SectionTitle`; modules locaux : i18n et thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/budget-mois.tsx`** — Composants : `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, format, i18n, rapprochement catégories. Bibliothèques : React, React Native, Expo Router.
- **`src/app/allocation-budget.tsx`** — Composants : `InfoRow`, `Screen`, primitives `ui`; modules locaux : Store, format, i18n, réévaluation budget, rapprochement catégories. Bibliothèques : React, React Native, Expo Router.
- **`src/app/nouveau-produit.tsx`** — Composants : `Screen`, `SelectField`, `PhotoSourceModal`, `Input`, `Button`; modules locaux : unités, Store, format, photos, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/nouvel-achat.tsx`** — Composants : `PurchaseForm`, `Screen`, primitives `ui`; module local : i18n. Bibliothèques : React, Expo Router.
- **`src/app/nouvelle-depense.tsx`** — Composants : `ExpenseForm`, `Screen`, primitives `ui`; modules locaux : Store et i18n. Bibliothèques : React, Expo Router.
- **`src/app/modifier-produit.tsx`** — Composants : `Screen`, `SelectField`, `PhotoSourceModal`, primitives `ui`; modules locaux : unités, Store, photos, i18n, thème. Bibliothèques : React, React Native, Expo Router.
- **`src/app/modifier-achat.tsx`** — Composants : `PurchaseForm`, `Screen`, primitives `ui`; modules locaux : Store et i18n. Bibliothèques : React, React Native, Expo Router.
- **`src/app/modifier-depense.tsx`** — Composants : `ExpenseForm`, `Screen`, primitives `ui`; modules locaux : Store et i18n. Bibliothèques : React, React Native, Expo Router.
- **`src/app/comparer-prix.tsx`** — Composants : `InfoRow`, `PriceChart`, `PriceIndicator`, `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, format, i18n. Bibliothèques : React, React Native, Expo Router.
- **`src/app/confirmation.tsx`** — Composants : `InfoRow`, `Screen`, `Button`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/produit/[id].tsx`** — Composants : `InfoRow`, `PriceChart`, `Screen`, `AlertBanner`, `Button`, `EmptyState`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/produit/historique.tsx`** — Composants : `PriceChart`, `Screen`, `Button`, `EmptyState`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/notifications.tsx`** — Composants : `Screen`, `Button`, `EmptyState`; modules locaux : Store, format, i18n, types, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/points.tsx`** — Composants : `TransactionRow`, `Screen`, primitives `ui`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router.
- **`src/app/felicitations.tsx`** — Composants : `InfoRow`, `Screen`, `Button`; modules locaux : sélecteurs, Store, format, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/changer-mot-de-passe.tsx`** — Composants : `Screen`, `Input`, `AlertBanner`, `Button`; modules locaux : Store, i18n, sécurité, thème. Bibliothèques : React, React Native, Expo Router.
- **`src/app/gerer-categories.tsx`** — Composants : `CategoryPicker`, `Screen`, primitives `ui`; modules locaux : Store, types, i18n, thème. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.
- **`src/app/manuel-utilisation.tsx`** — Composants : `Screen`, primitives `ui`; modules locaux : thème, i18n et `utils/pdf`. Bibliothèques : React, React Native, Expo Router, `@expo/vector-icons`.

### Fichiers fi `src/state/` w `src/db/`

- **`src/state/types.ts`** — Appels : aucun; définit les contrats métier employés par Store, SQLite et écrans. Bibliothèques : aucune.
- **`src/state/store.tsx`** — Modules locaux : `security`, `languageStorage`, `format`, `categoryMatching`, thème, `seed`, notifications, `sqlite-bridge`, types. Bibliothèques : React et `@react-native-async-storage/async-storage`.
- **`src/state/sqlite-bridge.ts`** — Modules locaux : `database`, types, sécurité, format, rapprochement catégories. Bibliothèques : aucune; SQLite est appelé à travers le module DB.
- **`src/state/selectors.ts`** — Modules locaux : format et types; calcule états dérivés sans composant. Bibliothèques : aucune.
- **`src/state/seed.ts`** — Modules locaux : sécurité, format et types; fabrique les données initiales. Bibliothèques : aucune.
- **`src/db/database.ts`** — Module local : migration. Bibliothèque : `expo-sqlite`.
- **`src/db/database.web.ts`** — Modules/composants : aucun import externe; adaptateur de stockage destiné au Web.
- **`src/db/migrate.ts`** — Bibliothèque : `expo-sqlite`; aucune UI.
- **`src/db/queries.ts`** — Module local : `database`; aucune bibliothèque externe importée.

### Fichiers fi `src/utils/`

- **`src/utils/analyticsHistory.ts`** — Modules locaux : types et format; aucune UI ni bibliothèque externe.
- **`src/utils/assets.ts`** — Bibliothèque : React Native (choix d’assets selon plateforme); aucun composant rendu.
- **`src/utils/auth.tsx`** — Module local : Store; hook d’authentification, sans UI propre. Bibliothèques : aucune.
- **`src/utils/budgetReevaluation.ts`** — Modules locaux : types et format; calcul budgétaire pur. Bibliothèques : aucune.
- **`src/utils/categoryIcons.ts`** — Bibliothèque : `@expo/vector-icons` pour typer/associer les icônes; aucun affichage.
- **`src/utils/categoryMatching.ts`** — Module local : types; normalisation et correspondance de catégories. Bibliothèques : aucune.
- **`src/utils/format.ts`** — Appels/modules : aucun import; fonctions de formatage utilisées par l’UI et la logique. Bibliothèques : aucune.
- **`src/utils/i18n.ts`** — Modules locaux : dictionnaires `fr.json`, `ar.json`, `en.json`, Store, categoryMatching, languageStorage. Bibliothèques : React, React Native, `expo-secure-store`.
- **`src/utils/languageStorage.ts`** — Bibliothèques : React Native et `expo-secure-store`; gère langue mémorisée et direction RTL.
- **`src/utils/notifications.ts`** — Modules locaux : types et format. Bibliothèques : `expo-notifications`, `expo-constants`, React Native.
- **`src/utils/pdf.ts`** — Module local : languageStorage. Bibliothèques : React Native, `expo-linking`, `expo-web-browser`, `expo-asset`, Expo Router.
- **`src/utils/photos.ts`** — Bibliothèques : React Native et `expo-image-picker`; permissions caméra/galerie et URI photo.
- **`src/utils/security.ts`** — Bibliothèque : `expo-crypto`; hachage et validation, aucune UI.
- **`src/utils/session.ts`** — Module local : types; aiguillage rôle → route. Bibliothèques : aucune.
- **`src/utils/voiceParser.ts`** — Modules locaux : `categoryKeywords` et types; analyse du texte dicté, sans UI ni bibliothèque externe.

### Fichiers fi `src/constants/`, `src/hooks/`, `src/i18n/`, `src/theme/`

- **`src/constants/categoryKeywords.ts`** — Modules locaux : types et categoryMatching; aucune bibliothèque externe.
- **`src/constants/theme.ts` (lignes 28–235)** — Aucun appel de composant/module; expose les constantes visuelles utilisées par les écrans et composants.
- **`src/constants/units.ts` (lignes 1–57)** — Aucun appel de composant/module ou bibliothèque; liste d’unités partagée.
- **`src/hooks/use-color-scheme.ts`** — Bibliothèque : React Native; lit le thème système.
- **`src/hooks/use-color-scheme.web.ts`** — Bibliothèques : React et React Native; variante Web du hook système.
- **`src/hooks/use-theme.ts`** — Modules locaux : constantes thème et hook `use-color-scheme`; assemble le thème, sans UI.
- **`src/i18n/fr.json`, `src/i18n/en.json`, `src/i18n/ar.json` (lignes 1–830 chacun)** — Aucun composant ni bibliothèque importée; dictionnaires chargés par `utils/i18n.ts`.
- **`src/theme/index.ts` (lignes 1–30)** — Module local : réexport de `constants/theme`; aucune UI ni bibliothèque.
- **`src/global.css` (lignes 1–9)** — Aucun composant ou import de bibliothèque; styles globaux Web.

## 8. Index des relations composant → écran

- `Screen` → presque toutes les routes; il appelle `AppHeader` et fournit défilement/clavier/FAB.
- `Cards` (`BudgetCard`, `CategoryCard`, `ExpenseCard`, `ProductCard`, `TransactionRow`, `InfoRow`) → accueil, analyses, calendrier, catalogue, fiche produit, points, confirmation et dashboards Parent.
- `PurchaseForm` → nouvel achat et modification d’achat; `ExpenseForm` → nouvelle dépense et modification.
- `PhotoSourceModal` → nouveau produit et modification produit → fonctions `utils/photos.ts` → URI stockée via Store/SQLite.
- `CustomCategoryModal` → bouton de l’accueil (`index.tsx` 425–427, 950–962) → `store.addCustomCategory` (1636–1695) → SQLite.
- `VoiceTransactionModal` → bouton micro de l’accueil (920–968) → `voiceParser.ts` → aperçu éditable → confirmation `store.applyVoiceTransaction` → SQLite.
- `CategoryPicker` → onboarding et gestion catégories; `ChildrenBudgetAnalytics` → analyses utilisateur Parent et analyses familiales Parent.
- `DrawerHost` → choisit tiroir Parent ou utilisateur; `AdminDrawer`/`AppDrawer` → `SideDrawer` → `DrawerContext`.
- `PillBarChart`/`PriceChart`/`PriceIndicator` → graphiques des dépenses, analyses familiales et comparateur/historique produit.
- `Button`, `Input`, `AlertBanner`, `EmptyState`, `Typography` → briques visuelles centrales réutilisées par la majorité des écrans.

## 9. Vérification de l’exhaustivité

Inventaire source vérifié avec `rg --files src` : **104 fichiers** couverts — `app/` 37, `components/` 32, `utils/` 15, `state/` 5, `db/` 4, `hooks/` 3, `i18n/` 3, `constants/` 3, `theme/` 1 et `global.css` 1. Les 26 scripts, fichiers de configuration racine, README, documentation vocale et médias du manuel sont également recensés. Les sorties générées et dépendances installées sont exclues du périmètre de code maintenu.

