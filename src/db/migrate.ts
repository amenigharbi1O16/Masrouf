// ============================================================
// FICHIER : src/db/migrate.ts
// MISSION DU FICHIER :
//   Orchestrer les migrations incrémentales, idempotentes et sans perte de données
//   du schéma SQLite `masrouf.db` sur Android et iOS (création des budgets à dates libres,
//   des tables familiales Masrouf Famille, des vues de compatibilité et des colonnes sur mesure).
//
// RÔLE DANS L'APPLICATION :
//   Gestionnaire de migrations versionnées et sécurisées pour la base SQLite locale.
//   Ce script assure l'évolution incrémentale de la structure de données sans perte :
//   - Transition des mois civils fixes ('YYYY-MM') vers les budgets à périodes libres
//     (date de début et date de fin personnalisées).
//   - Migration du calcul des prix (passage du prix unitaire au prix total multiplié par la quantité).
//   - Normalisation des chemins de photos d'articles vers des noms de fichiers relatifs.
//   - Installation des tables familiales (`family_fund`, `family_allocation`, `money_request`,
//     `family_budget`) et des colonnes personnalisées sur `user` et `category`.
//   - Enregistrement des étapes appliquées dans la table d'audit `schema_migrations`.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Appelé automatiquement par `initDatabase()` dans `src/db/database.ts` à chaque démarrage
//   de l'application. Il garantit que même une ancienne installation mise à jour dispose de
//   toutes les tables, vues, déclencheurs et colonnes attendus par `sqlite-bridge.ts` et `queries.ts`.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme une équipe d'architectes et d'électriciens qui rénove une maison
//   pendant que les habitants y vivent encore : chaque modification (nouvelle prise,
//   déplacement d'un mur) est testée, tamponnée dans un carnet de chantier (`schema_migrations`),
//   sans jamais couper le courant ni casser les meubles existants.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT DANS L'INTERFACE UTILISATEUR :
//   Permet à l'utilisateur de conserver tous ses anciens reçus, catégories et photos
//   lorsqu'il met à jour l'application, tout en profitant immédiatement des nouvelles fonctionnalités
//   (sélecteur de dates personnalisées sur le calendrier, camembert d'analyses,
//   caisse familiale et enveloppes enfants sur l'espace Parent).
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `expo-sqlite` (`import type { SQLiteDatabase }`) : fournit uniquement le typage TypeScript
//     strict de l'instance SQLite synchrone ouverte par `database.ts` (`masrouf.db` sur Android/iOS),
//     permettant à toutes les fonctions de migration d'appeler `execSync`, `runSync`, `getFirstSync`
//     et `getAllSync` en toute sécurité sans alourdir le bundle JavaScript.
// ============================================================

// Import de type uniquement depuis `expo-sqlite` : fournit la signature `SQLiteDatabase`
// (méthodes synchrones `execSync`, `runSync`, `getFirstSync`, `getAllSync` sur `masrouf.db`)
// pour typer la base passée par `database.ts`, sans aucune dépendance exécutable supplémentaire.
import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * MISSION DE LA FONCTION : dejaFaite
 *   Vérifie si un identifiant de migration précis (ex: 'purchase_price_is_total_v1')
 *   a déjà été appliqué avec succès dans la table `schema_migrations`.
 *
 * RÔLE DANS L'APPLICATION :
 *   Garantit le principe d'idempotence : une mise à niveau ne sera jamais exécutée
 *   deux fois, évitant ainsi de multiplier deux fois un prix par sa quantité.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Aucun rendu visuel direct. Empêche les corruptions de données invisibles.
 *
 * @param db Instance active de la base SQLite
 * @param id Clé textuelle unique de la migration
 */
function dejaFaite(db: SQLiteDatabase, id: string): boolean {
  const row = db.getFirstSync<{ id: string }>(
    `SELECT id FROM schema_migrations WHERE id = ?`,
    [id]
  );
  return row != null;
}

/**
 * MISSION DE LA FONCTION : marquer
 *   Enregistre l'identifiant d'une migration réussie dans la table `schema_migrations`
 *   avec l'horodatage exact de son application.
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet aux prochains démarrages de l'application de savoir immédiatement
 *   que cette opération a été finalisée.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Aucun composant graphique : persistance de traçabilité technique.
 *
 * @param db Instance active de la base SQLite
 * @param id Clé textuelle unique de la migration
 */
function marquer(db: SQLiteDatabase, id: string): void {
  db.runSync(`INSERT INTO schema_migrations (id) VALUES (?)`, [id]);
}

/**
 * MISSION DE LA FONCTION : ajouterColonne
 *   Tente d'exécuter une requête SQL d'altération de table (`ALTER TABLE ADD COLUMN`)
 *   en interceptant sans planter les erreurs au cas où la colonne existe déjà.
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet d'ajouter de nouveaux champs (ex: streak_length, seuils de points)
 *   à d'anciennes installations sans faire planter le lancement.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Aucun rendu direct. Met à disposition de nouvelles données pour les jauges d'alertes.
 *
 * @param db Instance active de la base SQLite
 * @param sql Requête SQL d'ajout de colonne
 */
function ajouterColonne(db: SQLiteDatabase, sql: string): void {
  try {
    db.execSync(sql);
  } catch {
    // La colonne existe déjà : on continue sereinement
  }
}

/**
 * MISSION DE LA FONCTION : migrerPrixTotal
 *   Met à jour la colonne `price` de la table `purchase` pour s'assurer qu'elle contient
 *   le montant total payé (prix unitaire × quantité) au lieu du seul prix unitaire.
 *
 * RÔLE DANS L'APPLICATION :
 *   Harmonise les anciens enregistrements avec la nouvelle convention financière de Masrouf.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Corrige les totaux de dépenses affichés sur le tableau de bord et les cartes d'analyses
 *   pour qu'un achat de 3 articles à 2 DT indique bien 6,000 DT et non 2,000 DT.
 *
 * @param db Instance active de la base SQLite
 */
function migrerPrixTotal(db: SQLiteDatabase): void {
  if (dejaFaite(db, 'purchase_price_is_total_v1')) return;

  const lignes = db.getAllSync<{ id: number; price: number; quantity: number }>(
    `SELECT id, price, quantity FROM purchase`
  );

  for (const ligne of lignes) {
    const quantite = ligne.quantity > 0 ? ligne.quantity : 1;
    const total = ligne.price * quantite;
    db.runSync(`UPDATE purchase SET price = ? WHERE id = ?`, [total, ligne.id]);
  }

  marquer(db, 'purchase_price_is_total_v1');
}

/**
 * MISSION DE LA FONCTION : nomDeFichier
 *   Extrait uniquement le nom du fichier (avec son extension) depuis un chemin
 *   absolu ou relatif complexe (ex: '/var/mobile/.../photo123.jpg' -> 'photo123.jpg').
 *
 * RÔLE DANS L'APPLICATION :
 *   Utile car les chemins absolus sur iOS et Android changent d'identifiant d'application (UUID)
 *   à chaque mise à jour système. Seul le nom de fichier reste stable.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Aucun affichage direct : renvoie une chaîne nettoyée.
 *
 * @param chemin Chemin d'accès complet du fichier
 */
function nomDeFichier(chemin: string): string {
  const morceaux = chemin.split(/[/\\]/);
  return morceaux[morceaux.length - 1] ?? '';
}

/**
 * MISSION DE LA FONCTION : migrerNomPhoto
 *   Transforme les anciens chemins absolus de photos stockés dans la table `product`
 *   en noms de fichiers simples et stables.
 *
 * RÔLE DANS L'APPLICATION :
 *   Évite le problème des "photos perdues" lors d'une mise à niveau de l'OS du smartphone.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Garantit que la miniature de la photo du produit (dans la liste du catalogue et la fiche produit)
 *   continue à s'afficher fidèlement sans vignette cassée.
 *
 * @param db Instance active de la base SQLite
 */
function migrerNomPhoto(db: SQLiteDatabase): void {
  if (dejaFaite(db, 'photo_filename_only_v1')) return;
  const lignes = db.getAllSync<{ id: number; photo_path: string }>(
    `SELECT id, photo_path FROM product WHERE photo_path != ''`
  );
  for (const ligne of lignes) {
    const nom = nomDeFichier(ligne.photo_path);
    if (nom !== ligne.photo_path) {
      db.runSync(`UPDATE product SET photo_path = ? WHERE id = ?`, [nom, ligne.id]);
    }
  }
  marquer(db, 'photo_filename_only_v1');
}

/**
 * MISSION DE LA FONCTION : creerVuesPrixTotal
 *   Définit la vue SQL unifiée `achats` combinant à la fois les achats de produits (`purchase`)
 *   et les dépenses directes sans produit (`expense`), et installe le déclencheur d'insertion.
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet à tous les anciens composants de continuer à requêter la vue `achats`
 *   avec calcul dynamique automatique du prix unitaire et du prix total.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Alimente la liste des dépenses récentes sur le tableau de bord avec les icônes,
 *   magasins, titres et montants en dinars tunisiens.
 *
 * @param db Instance active de la base SQLite
 */
function creerVuesPrixTotal(db: SQLiteDatabase): void {
  // Supprimer triggers d'abord (toujours possible sans conflit)
  try { db.execSync(`DROP TRIGGER IF EXISTS trg_achats_insert;`); } catch { }

  // Vérifier si 'achats' est une TABLE physique ou une VIEW
  const typeAchats = db.getFirstSync<{ type: string }>(
    `SELECT type FROM sqlite_master WHERE name = 'achats'`
  );
  if (typeAchats?.type === 'table') {
    // achats est une TABLE physique → on la renomme pour ne pas la perdre
    try { db.execSync(`ALTER TABLE achats RENAME TO achats_old;`); } catch { }
  } else {
    try { db.execSync(`DROP VIEW IF EXISTS achats;`); } catch { }
  }

  // Supprimer triggers produits et vue produits
  try { db.execSync(`DROP TRIGGER IF EXISTS trg_produits_insert;`); } catch { }
  try { db.execSync(`DROP TRIGGER IF EXISTS trg_produits_update;`); } catch { }
  try { db.execSync(`DROP TRIGGER IF EXISTS trg_produits_delete;`); } catch { }

  const typeProduits = db.getFirstSync<{ type: string }>(
    `SELECT type FROM sqlite_master WHERE name = 'produits'`
  );
  if (typeProduits?.type === 'table') {
    try { db.execSync(`ALTER TABLE produits RENAME TO produits_old;`); } catch { }
  } else {
    try { db.execSync(`DROP VIEW IF EXISTS produits;`); } catch { }
  }

  // Création de la vue unifiée `achats` (fusion `purchase` + `expense` avec décalage d'ID +1 000 000
  // sur les dépenses directes et calcul dynamique `prix_unitaire = price / quantity`) et du
  // déclencheur `trg_achats_insert` qui dispatche toute insertion vers la bonne table physique.
  // Alimente `(tabs)/index.tsx`, `(tabs)/calendrier.tsx`, `(tabs)/analyses.tsx` et `comparer-prix.tsx`.
  db.execSync(`
    CREATE VIEW achats AS
    SELECT
      p.id,
      p.product_id as produit_id,
      p.user_id as utilisateur_id,
      NULL as magasin_id,
      p.category_id as categorie_id,
      p.notes as titre,
      CASE WHEN p.quantity IS NULL OR p.quantity = 0 THEN 0
           ELSE p.price / p.quantity END as prix_unitaire,
      p.quantity as quantite,
      p.price as prix_total,
      p.date as date_achat,
      substr(p.date, 1, 7) as mois,
      p.notes,
      p.store as magasin_nom
    FROM purchase p
    UNION ALL
    SELECT
      e.id + 1000000 as id,
      NULL as produit_id,
      e.user_id as utilisateur_id,
      NULL as magasin_id,
      e.category_id as categorie_id,
      e.label as titre,
      e.amount as prix_unitaire,
      1 as quantite,
      e.amount as prix_total,
      e.date as date_achat,
      substr(e.date, 1, 7) as mois,
      e.notes,
      '' as magasin_nom
    FROM expense e;

    CREATE TRIGGER trg_achats_insert
    INSTEAD OF INSERT ON achats
    BEGIN
      INSERT INTO purchase (user_id, product_id, category_id, price, quantity, unit, store, date, month, notes)
      SELECT
        NEW.utilisateur_id,
        NEW.produit_id,
        COALESCE(NEW.categorie_id, (SELECT category_id FROM product WHERE id = NEW.produit_id), 1),
        COALESCE(NEW.prix_total, NEW.prix_unitaire * COALESCE(NEW.quantite, 1)),
        COALESCE(NEW.quantite, 1),
        COALESCE((SELECT unit FROM product WHERE id = NEW.produit_id), 'pièce'),
        COALESCE(
          (SELECT nom FROM magasins WHERE id = NEW.magasin_id),
          'Non précisé'
        ),
        COALESCE(NEW.date_achat, date('now')),
        substr(COALESCE(NEW.date_achat, date('now')), 1, 7),
        COALESCE(NEW.notes, '')
      WHERE NEW.produit_id IS NOT NULL;

      INSERT INTO expense (user_id, category_id, amount, label, date, month, notes)
      SELECT
        NEW.utilisateur_id,
        COALESCE(NEW.categorie_id, 9),
        COALESCE(NEW.prix_total, NEW.prix_unitaire),
        COALESCE(NULLIF(NEW.titre, ''), 'Dépense'),
        COALESCE(NEW.date_achat, date('now')),
        substr(COALESCE(NEW.date_achat, date('now')), 1, 7),
        COALESCE(NEW.notes, '')
      WHERE NEW.produit_id IS NULL;
    END;
  `);

  // Création de la vue de compatibilité `produits` (alias français de la table `product`)
  // et de ses trois déclencheurs `INSTEAD OF` (`trg_produits_insert`, `trg_produits_update`,
  // `trg_produits_delete`) qui répercutent toute écriture vers `product`.
  // Alimente le catalogue articles dans `(tabs)/produits.tsx`, `nouveau-produit.tsx` et `modifier-produit.tsx`.
  db.execSync(`
    CREATE VIEW produits AS
    SELECT
      id,
      name as nom,
      brand as marque,
      unit as unite,
      category_id as categorie_id,
      user_id as created_by,
      photo_path,
      photo_path as photo_uri,
      created_at
    FROM product;

    CREATE TRIGGER trg_produits_insert
    INSTEAD OF INSERT ON produits
    BEGIN
      INSERT INTO product (name, brand, unit, category_id, user_id, photo_path)
      VALUES (
        NEW.nom,
        COALESCE(NEW.marque, ''),
        COALESCE(NEW.unite, 'pièce'),
        NEW.categorie_id,
        NEW.created_by,
        COALESCE(NEW.photo_path, NEW.photo_uri, '')
      );
    END;

    CREATE TRIGGER trg_produits_update
    INSTEAD OF UPDATE ON produits
    BEGIN
      UPDATE product SET
        name = COALESCE(NEW.nom, name),
        brand = COALESCE(NEW.marque, brand),
        unit = COALESCE(NEW.unite, unit),
        category_id = COALESCE(NEW.categorie_id, category_id),
        photo_path = COALESCE(NEW.photo_path, NEW.photo_uri, photo_path)
      WHERE id = OLD.id;
    END;

    CREATE TRIGGER trg_produits_delete
    INSTEAD OF DELETE ON produits
    BEGIN
      DELETE FROM product WHERE id = OLD.id;
    END;
  `);
}

/**
 * MISSION DE LA FONCTION : migrateDatabase
 *   Point d'entrée global orchestrant toutes les migrations de schéma dans l'ordre chronologique.
 *   Initialise le tableau de suivi, crée les tables de budgets libres (`budget`, `envelope`),
 *   applique les nouveaux barèmes de points et convertit les anciens mois civils en périodes réelles.
 *
 * RÔLE DANS L'APPLICATION :
 *   Appelé par `initDatabase()` dans `src/db/database.ts` à chaque démarrage.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Garantit que l'écran de sélection de dates sur le calendrier et les rapports
 *   d'analyses disposent de structures de données complètes et à jour.
 *
 * @param db Instance active de la base SQLite
 */
export function migrateDatabase(db: SQLiteDatabase): void {
  // 1. Recréer immédiatement les vues achats et produits
  try {
    creerVuesPrixTotal(db);
  } catch (err) {
    console.warn('[Migration] Recréation initiale des vues :', err);
  }

  // 2. Active le mode WAL, les clés étrangères et crée le carnet d'audit `schema_migrations`
  //    pour éviter qu'une migration déjà exécutée soit relancée au démarrage suivant.
  db.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 3. Crée les tables des budgets à périodes libres :
  //    - `budget`   : définit une période (`start_date`..`end_date`), le plafond `total`,
  //                 et l'état d'évaluation de fin de période (`is_evaluated`, `succeeded`) pour les points.
  //    - `envelope` : stocke le montant alloué à chaque catégorie pour un `budget_id` donné.
  //    Alimente `budget-mois.tsx`, `allocation-budget.tsx`, `(tabs)/index.tsx`, `(tabs)/analyses.tsx` et `points.tsx`.
  db.execSync(`
    CREATE TABLE IF NOT EXISTS budget (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
      start_date   TEXT    NOT NULL,
      end_date     TEXT    NOT NULL,
      total        REAL    NOT NULL,
      is_evaluated INTEGER NOT NULL DEFAULT 0,
      succeeded    INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS envelope (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      budget_id   INTEGER NOT NULL REFERENCES budget(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES category(id) ON DELETE CASCADE,
      amount      REAL    NOT NULL DEFAULT 0,
      UNIQUE(budget_id, category_id)
    );
  `);

  // 4. Ajout idempotent de colonnes d'évolution sur `alert_log`, `points_log` et `settings`
  //    (liaison au `budget_id`, points par période, longueur de série et seuils vert/orange/rouge).
  ajouterColonne(db, `ALTER TABLE alert_log ADD COLUMN user_id INTEGER;`);
  ajouterColonne(db, `ALTER TABLE alert_log ADD COLUMN budget_id INTEGER REFERENCES budget(id) ON DELETE CASCADE;`);
  ajouterColonne(db, `ALTER TABLE points_log ADD COLUMN user_id INTEGER;`);
  ajouterColonne(db, `ALTER TABLE points_log ADD COLUMN budget_id INTEGER REFERENCES budget(id) ON DELETE CASCADE;`);
  ajouterColonne(db, `ALTER TABLE settings ADD COLUMN points_per_period INTEGER NOT NULL DEFAULT 100;`);
  ajouterColonne(db, `ALTER TABLE settings ADD COLUMN green_until INTEGER NOT NULL DEFAULT 79;`);
  ajouterColonne(db, `ALTER TABLE settings ADD COLUMN orange_from INTEGER NOT NULL DEFAULT 80;`);
  ajouterColonne(db, `ALTER TABLE settings ADD COLUMN red_from INTEGER NOT NULL DEFAULT 100;`);
  ajouterColonne(db, `ALTER TABLE settings ADD COLUMN streak_length INTEGER NOT NULL DEFAULT 3;`);

  // 5. Applique une seule fois le barème officiel de gamification et les seuils colorés des jauges
  //    (100 pts/période respectée, +50 bonus après 3 périodes réussies, paliers 300/1000 pts,
  //    jauge verte <= 79%, orange >= 80%, rouge >= 100%) qui pilotent `points.tsx` et les barres du tableau de bord.
  if (!dejaFaite(db, 'settings_design_v1')) {
    db.execSync(`
      UPDATE settings SET
        points_per_period = 100,
        points_streak_bonus = 50,
        streak_length = 3,
        points_per_category = 0,
        points_monthly_bonus = 0,
        threshold_beginner = 0,
        threshold_saver = 300,
        threshold_expert = 1000,
        green_until = 79,
        orange_from = 80,
        red_from = 100;
    `);
    marquer(db, 'settings_design_v1');
  }

  // 6. Aligne les 16 catégories officielles de départ (type 'product' ou 'expense' et pourcentages
  //    recommandés) qui alimentent l'assistant `onboarding.tsx` et `allocation-budget.tsx`.
  if (!dejaFaite(db, 'categories_screen41_v1')) {
    const officiels: [string, number, string][] = [
      ['Alimentation', 40, 'product'],
      ['Vêtements et chaussures', 5, 'product'],
      ['Hygiène et soins', 4, 'product'],
      ['Maison et équipement', 4, 'product'],
      ['Matériel informatique', 2, 'product'],
      ['Santé et médicaments', 5, 'product'],
      ['Transport', 10, 'expense'],
      ['Factures', 12, 'expense'],
      ['Éducation', 3, 'expense'],
      ['Loisirs', 4, 'expense'],
      ['Enfants', 2, 'expense'],
      ['Aide familiale', 2, 'expense'],
      ['Épargne', 4, 'expense'],
      ['Dons', 1, 'expense'],
      ['Frais bancaires', 1, 'expense'],
      ['Autres', 1, 'expense'],
    ];
    for (const [nom, pct, type] of officiels) {
      db.runSync(
        `UPDATE category SET default_percent = ?, is_default = 1, type = ? WHERE name_key = ? COLLATE NOCASE`,
        [pct, type, nom]
      );
    }
    marquer(db, 'categories_screen41_v1');
  }

  // 7. Migre les anciens budgets mensuels civils (`month_budget` / `category_budget` au format 'YYYY-MM')
  //    vers les tables à périodes libres (`budget` et `envelope`) et rattache les anciens journaux
  //    `alert_log` / `points_log` au `budget_id` correspondant pour conserver tout l'historique utilisateur.
  if (!dejaFaite(db, 'month_budget_to_budget_v1')) {
    // Un mois civil devient une période du 1er au dernier jour
    db.execSync(`
      INSERT INTO budget (user_id, start_date, end_date, total, is_evaluated, created_at)
      SELECT
        mb.user_id,
        mb.month || '-01',
        date(mb.month || '-01', '+1 month', '-1 day'),
        mb.total,
        mb.is_evaluated,
        mb.created_at
      FROM month_budget mb
      WHERE NOT EXISTS (
        SELECT 1 FROM budget b
        WHERE b.user_id = mb.user_id
          AND b.start_date = mb.month || '-01'
      );
    `);

    db.execSync(`
      INSERT INTO envelope (budget_id, category_id, amount)
      SELECT b.id, cb.category_id, cb.amount
      FROM category_budget cb
      JOIN budget b
        ON b.user_id = cb.user_id
       AND b.start_date = cb.month || '-01'
      WHERE NOT EXISTS (
        SELECT 1 FROM envelope e
        WHERE e.budget_id = b.id AND e.category_id = cb.category_id
      );
    `);

    try {
      db.execSync(`
        UPDATE alert_log
        SET budget_id = (
          SELECT b.id FROM budget b
          WHERE b.user_id = alert_log.user_id
            AND b.start_date = alert_log.month || '-01'
        )
        WHERE budget_id IS NULL AND alert_log.user_id IS NOT NULL;
      `);
    } catch { }

    try {
      db.execSync(`
        UPDATE points_log
        SET budget_id = (
          SELECT b.id FROM budget b
          WHERE b.user_id = points_log.user_id
            AND b.start_date = points_log.month || '-01'
        )
        WHERE budget_id IS NULL AND points_log.user_id IS NOT NULL;
      `);
    } catch { }

    marquer(db, 'month_budget_to_budget_v1');
  }

  migrerPrixTotal(db);
  migrerNomPhoto(db);
  creerVuesPrixTotal(db);

  // --- MIGRATION SYSTÈME FAMILIAL & CATÉGORIES SUR MESURE (MASROUF FAMILLE) ---
  // Colonnes ajoutées sur `user` pour le mode Famille Parent/Enfant :
  // - `parent_id`       : identifiant du compte Parent responsable de cet Enfant.
  // - `family_id`       : identifiant du foyer familial partagé.
  // - `account_type`    : type de compte ('personal', 'family', 'child').
  // - `balance`         : solde disponible actuel du compte (alimente l'accueil Enfant et Parent).
  // - `allocated_total` : total cumulé des montants reçus ou alloués.
  // - `family_name`     : nom affiché du foyer familial sur l'espace Parent (`(admin)/dashboard.tsx`, `(admin)/enfants.tsx`).
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN parent_id TEXT;`);
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN family_id TEXT;`);
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN account_type TEXT DEFAULT 'personal';`);
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN balance REAL NOT NULL DEFAULT 0;`);
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN allocated_total REAL NOT NULL DEFAULT 0;`);
  ajouterColonne(db, `ALTER TABLE user ADD COLUMN family_name TEXT;`);

  // Colonnes ajoutées sur `category` pour les catégories personnalisées et familiales (`gerer-categories.tsx`) :
  // - `user_id`     : propriétaire de la catégorie sur mesure (NULL pour les catégories système).
  // - `description` : note descriptive optionnelle affichée dans la gestion des catégories.
  // - `color`       : couleur hexadécimale personnalisée du badge/icône à l'écran.
  // - `is_custom`   : 1 si créée par l'utilisateur ou le Parent, 0 si catégorie standard.
  // - `scope`       : portée de visibilité ('personal' pour soi, 'family' partagée avec les enfants).
  ajouterColonne(db, `ALTER TABLE category ADD COLUMN user_id TEXT;`);
  ajouterColonne(db, `ALTER TABLE category ADD COLUMN description TEXT;`);
  ajouterColonne(db, `ALTER TABLE category ADD COLUMN color TEXT;`);
  ajouterColonne(db, `ALTER TABLE category ADD COLUMN is_custom INTEGER DEFAULT 0;`);
  ajouterColonne(db, `ALTER TABLE category ADD COLUMN scope TEXT DEFAULT 'personal';`);

  // Création des 4 tables relationnelles du module Masrouf Famille et normalisation des comptes :
  //   1. `family_fund`       : caisse centrale familiale gérée par le Parent (`balance` disponible
  //                            et `total_contributions` cumulées). Alimente la carte de trésorerie
  //                            familiale et les vérifications de dotation dans `(admin)/dashboard.tsx` et `(admin)/enfants.tsx`.
  //   2. `family_allocation` : journal des versements/allocations effectués par le Parent vers un Enfant
  //                            (`parent_id`, `child_id`, `child_name`, `amount`, `note`, `date`).
  //                            Alimente l'historique des transferts dans `(admin)/enfants.tsx`,
  //                            `(admin)/historique.tsx` et le solde reçu côté Enfant (`(tabs)/index.tsx`).
  //   3. `money_request`     : demandes d'argent soumises par un Enfant à son Parent (`amount`, `reason`,
  //                            `status` = 'pending' / 'approved' / 'rejected', `responded_at`).
  //                            Persiste les requêtes d'argent de poche entre l'interface Enfant et le Parent.
  //   4. `family_budget`     : budgets familiaux périodiques du Parent (`start_date`, `end_date`, `total`)
  //                            avec répartition JSON (`allocations` par enfant/enveloppe).
  //                            Alimente les graphiques et suivis multi-membres dans `(admin)/budget-analyses.tsx`
  //                            et `(admin)/enfants.tsx`.
  //   5. Mises à jour de sécurité/cohérence : convertit l'ancien rôle `'admin'` en `'parent'`
  //      et maintient `is_active = 1` pour éviter tout blocage de compte.
  db.execSync(`
    CREATE TABLE IF NOT EXISTS family_fund (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      total_contributions REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_allocation (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      child_name TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_request (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      child_name TEXT NOT NULL,
      amount REAL NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      responded_at TEXT
    );

    CREATE TABLE IF NOT EXISTS family_budget (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      allocations TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Migration automatique des rôles 'admin' vers 'parent'
    UPDATE user SET role = 'parent' WHERE role = 'admin';
    -- Suppression totale de la suspension : tous les comptes sont actifs
    UPDATE user SET is_active = 1;
  `);
}
