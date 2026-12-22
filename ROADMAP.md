# Roadmap

Reihenfolge der Umsetzung. Abgehakt = gebaut, Typprüfung/Linter/Tests grün, eigener Commit.
Was der Besitzer selbst tun muss (SQL, Einstellungen, Handy-Tests), steht in `ICH-MUSS.md`.

## Phasen aus der CLAUDE.md

- [x] Phase 1: Grundgerüst, Navigation, Deployment
- [x] Phase 2: Supabase, Login, Ansicht Heute
- [x] Phase 3: Monat (Monatsziele mit Fortschritt)
- [x] Phase 3: Woche (Wochenaufgaben, KW-Wechsel, gruppiert nach Ziel)
- [x] Phase 3: Verschieben aus der Vorwoche, Tagesaufgabe aus Wochenaufgabe
- [x] Phase 3: Heute – Zuordnung zu Monatsziel/Wochenaufgabe
- [x] Phase 4: `stats.ts` mit Tests
- [x] Phase 4: Statistik-Seite mit allen Diagrammen
- [x] Phase 5: PWA (Manifest, Icons, Service Worker)
- [x] Phase 5: Offline-Cache und Warteschlange
- [x] Phase 6: Monats-Recap
- [x] Phase 6: Jahresrückblick inkl. Wortzählung
- [x] Phase 7: Dark-Mode-Umschalter
- [x] Phase 7: Animation beim Abhaken
- [x] Phase 7: Navigation mit Icons über den Wörtern
- [x] Phase 7: JSON-Export (Backup)

## Extras

- [x] Kategorien/Tags mit Farben
- [x] Wiederkehrende Aufgaben
- [x] Top 3 des Tages
- [x] Rückgängig beim Löschen
- [x] Deadline-Countdown
- [x] Wochen-Review am Sonntag
- [x] Prognose für Monatsziele
- [x] Unteraufgaben
- [x] Notizen pro Aufgabe
- [x] Zeitschätzung
- [x] Suche
- [x] Tastenkürzel am PC
- [x] Wischgesten am Handy
- [x] Konfetti beim Abhaken
- [x] Erfolge/Abzeichen
- [x] Pomodoro-Timer
- [x] Kalenderansicht
- [x] Statistik: Aufschiebe-Index und Quote pro Kategorie
- [x] CSV/JSON-Export und -Import

## Zum Schluss

- [x] Push-Benachrichtigungen: Einstellungsseite
- [x] Push-Benachrichtigungen: Web Push im Frontend (Service Worker, Abo speichern)
- [x] Push-Benachrichtigungen: Supabase Edge Function + Zeitplan (Morgen-Übersicht, Abend-Erinnerung, Deadline, Sonntags-Review, Monats-Recap, Streak-Warnung)

## Entscheidungen

Selbst getroffene Entscheidungen, damit sie nachvollziehbar bleiben.

- 2026-12-20: Login mit E-Mail + Passwort statt nur Magic Link (Mail-Vorlagen ohne eigenes SMTP nicht editierbar, PKCE-Link nur im selben Browser).
- 2026-12-20: Pushen nur, solange keine Migration aus `supabase/migrations/` auf Ausführung wartet. Features ohne Migration werden sofort gepusht.
- 2026-12-20: Kein date-fns: Datumslogik in `src/lib/dates.ts` mit `Intl` und UTC-Arithmetik auf 'YYYY-MM-DD'-Strings (getestet). Spart eine Abhängigkeit.
- 2026-12-20: Fortschritt eines Monatsziels = erledigte / (verknüpfte Wochenaufgaben ohne `moved`). Manuell „erledigt“ = 100 %.
- 2026-12-20: Ziel löschen löscht keine Aufgaben, deren `goal_id` wird leer (`on delete set null`).
- 2026-12-20: Woche: Verschieben-Abfrage erscheint nur in der aktuellen KW und listet alle offenen Wochenaufgaben früherer Wochen (wie Heute). Standardmäßig alle ausgewählt.
- 2026-12-20: „→ heute“ aus einer Wochenaufgabe legt eine Tagesaufgabe mit `parent_task_id` an; bei einer künftigen Woche am Montag dieser Woche.
- 2026-12-20: Heute: Zuordnung per Auswahlfeld (offene Monatsziele des Monats + offene Wochenaufgaben der KW). Wochenaufgabe gewählt → `goal_id` wird von ihr übernommen.
- 2026-12-21: Statistik zählt Tages- **und** Wochenaufgaben. Zeitraum-Zuordnung über das geplante Datum (Tag bzw. Montag der Woche). Wochentag/Uhrzeit/Heatmap/Streaks über `completed_at` (Berlin-Zeit).
- 2026-12-21: Aktuelle Streak darf gestern enden – heute ist noch nicht vorbei.
- 2026-12-21: Verschoben-Quote = verschobene / alle Aufgaben im Zeitraum.
- 2026-12-21: Statistik lädt alle Zeilen seitenweise (`fetchAll`, je 1000), weil Supabase pro Abfrage max. 1000 Zeilen liefert.
- 2026-12-21: Heatmap zeigt den gewählten Zeitraum. Diagramme einfarbig (eine Datenreihe je Diagramm), Heatmap als einfarbige Hell-→-Dunkel-Skala mit eigenen Dark-Mode-Stufen.
- 2026-12-21: PWA mit `registerType: 'autoUpdate'`: ein neues Deployment ersetzt die zwischengespeicherte App beim nächsten Start ohne Rückfrage. Icons aus `public/icon.svg` per `@vite-pwa/assets-generator` erzeugt.
- 2026-12-21: `npm audit` meldet mittelschwere Funde in `glob`/`minimatch` (über workbox-build, nur beim Build). Kein Laufzeitrisiko, daher hingenommen.
- 2026-12-21: Offline ohne neue Abhängigkeit (`src/lib/offline.ts`): Lesezugriffe werden in `localStorage` (`cache:*`) gespiegelt, alle Schreibzugriffe laufen über `write()` und landen ohne Netz in einer Warteschlange, die beim Wieder-online-Gehen (und beim Zurückkehren in die App) der Reihe nach abgearbeitet wird. Neue Zeilen bekommen ihre `id` im Browser (`crypto.randomUUID()`), damit Verschieben auch offline funktioniert.
- 2026-12-21: Konfliktregel vereinfacht: die zuletzt beim Server ankommende Änderung gewinnt (`updated_at` setzt der Trigger beim Abspielen). Für einen Nutzer auf zwei Geräten ausreichend.
- 2026-12-21: Vom Server abgelehnte Offline-Änderungen blockieren die Warteschlange nicht, sondern werden verworfen und rot angezeigt. Beim Abmelden werden Cache und Warteschlange gelöscht (mit Rückfrage, falls noch etwas wartet).
- 2026-12-21: Offline-Daten gehören einem Konto (`offline-owner`). Meldet sich ein anderes Konto an, werden Cache und Warteschlange verworfen, bevor etwas abgespielt wird (Befund aus der automatischen Sicherheitsprüfung).
- 2026-12-21: Recap-Hinweis „Dein Recap für … ist da“ erscheint in Heute an den Tagen 1–7 eines Monats, ausblendbar (gemerkt pro Gerät).
- 2026-12-21: „Erstellt“ im Recap zählt nach `created_at` (Berlin-Datum), alle anderen Recap-Zahlen nach geplantem Datum bzw. `completed_at`. Wortzählung trennt auch an Bindestrichen („Mathe-Klausur“ → mathe, klausur); bei Gleichstand alphabetisch.
- 2026-12-21: Jahresrückblick des laufenden Jahres ab Dezember, sonst ist das Vorjahr das neueste. Vergleich der Quote mit dem Vorjahr. Monate ohne geplante Aufgaben zählen nicht für bester/schwächster Monat.
- 2026-12-21: Dark Mode über die Klasse `.dark` auf <html> (Tailwind `@custom-variant`). Umschalter oben rechts: System → Hell → Dunkel, gemerkt pro Gerät. Ein kleines Inline-Skript in index.html setzt die Klasse vor dem ersten Zeichnen.
- 2026-12-21: Neue Seite **Einstellungen** (Zahnrad oben rechts, nicht in der Hauptnavigation, damit diese bei 5 Einträgen bleibt). Dort liegen Backup/Export, später Import und Push-Einstellungen.
- 2026-12-21: Alle Datenbank-Erweiterungen der Extras stehen in **einer** Migration `supabase/migrations/001_extras.sql` (Tags, wiederkehrende Aufgaben, Wochen-Review, Notizen, Checkliste, Zeitschätzung), damit der Besitzer nur einmal SQL ausführen muss. `schema.sql` bleibt die Grundlage, Migrationen kommen nummeriert obendrauf.
- 2026-12-21: Ab Migration 001 wird gar nicht mehr gepusht, bis der Besitzer sie ausgeführt hat (auch keine Features ohne DB-Änderung – Regel wörtlich genommen). Commits sammeln sich lokal; die Reihenfolge der Extras bleibt wie gewünscht.
- 2026-12-21: „Top 3 des Tages“ nutzt das vorhandene Feld `priority = 1` (max. 3 pro Tag, in der App erzwungen) – keine neue Spalte.
- 2026-12-21: Unteraufgaben als `checklist` (JSON-Array) an der Aufgabe statt als eigene Aufgaben: zählen nicht in der Statistik, ein einziges Update pro Änderung (offline-freundlich).
- 2026-12-21: Sicherheitsbefund zu 001: Aufgaben verweisen über einen zusammengesetzten Fremdschlüssel `(recurring_id, user_id)` nur auf Wiederholungen desselben Kontos; eindeutige Indizes enthalten `user_id` und werden per drop/create angelegt. (goal_id/parent_task_id aus schema.sql verweisen weiter einfach auf die id – fremde Zeilen sind per RLS unsichtbar, Registrierung ist aus.)
- 2026-12-21: Tags werden unter ⚙ Einstellungen verwaltet und über den neuen Detail-Dialog einer Aufgabe („…“) zugeordnet. Der Dialog sammelt alle Änderungen und speichert mit einem Update. Neue Tags bekommen reihum eine Farbe aus einer festen Palette; ändern per Farbwähler.
- 2026-12-21: Wiederkehrende Aufgaben: Vorlagen unter ⚙ Einstellungen (täglich mit optionalen Wochentagen oder wöchentlich, pausierbar). Exemplare entstehen nur für heute/diese Woche beim Öffnen von Heute/Woche (einmal pro Tag und Sitzung), verpasste Tage werden nicht nachgeholt. Ziel/Kategorie an der Vorlage: Felder vorhanden, aber noch ohne Bedienelement.
- 2026-12-21: Aufgaben werden ohne Rückfrage gelöscht, 6 s lang gibt es „Rückgängig“ (legt die Zeile unverändert mit derselben id wieder an). Monatsziele behalten die Rückfrage, weil der Server beim Löschen die Verknüpfung der Aufgaben leert und Rückgängig sie nicht wiederherstellen könnte.
- 2026-12-21: Verschieben kopiert jetzt auch Kategorien, Notizen, Checkliste und Zeitschätzung; `recurring_id` bleibt beim Original.
- 2026-12-21: Erster Durchlauf mit dem Test-Konto im Browser (Heute, Woche, Monat, Statistik, Rückblick, Einstellungen): alles funktioniert. Behoben: „1 Tage“, Jahres-Heatmap scrollt jetzt zu den letzten Wochen, Fehlergrenze pro Seite (ein Fehler macht nicht mehr die ganze App weiß).
- 2026-12-21: Deadline wird im Aufgaben-Dialog gesetzt (Datum + Uhrzeit, Gerätezeitzone). Countdown nur an offenen Aufgaben: „noch 3 T“, „noch 1 T 3 h“, „noch 8 h“, „überfällig“; unter 24 h gelb, überfällig rot (Text trägt die Info, Farbe verstärkt).
- 2026-12-21: Wochen-Review als aufklappbare Karte in der Woche (sonntags automatisch offen, solange noch kein Review gespeichert ist): Zahlen der Woche + „Lief gut“, „Besser machen“, „Fokus nächste Woche“. Der Fokus erscheint oben in der Folgewoche.
- 2026-12-21: Prognose nur für offene Ziele im laufenden Monat: Fortschritt vs. vergangener Monatsanteil (±10 Prozentpunkte = „Auf Kurs“), Hochrechnung der erledigten Wochenaufgaben bis Monatsende im bisherigen Tempo. Strich im Balken zeigt, wo man bei gleichmäßigem Tempo stünde.
- 2026-12-21: Zeitschätzung in Minuten (1–1440) im Aufgaben-Dialog, „~1 h 30 min“ in der Liste, Summe der offenen Aufgaben oben in Heute. Notizen: Textfeld im Dialog, erste Zeile als Vorschau.
- 2026-12-21: Suche (🔍 oben rechts) durchsucht Titel und Notizen von Aufgaben sowie Monatsziele serverseitig (ILIKE, max. 50/20 Treffer), braucht Netz. Sonderzeichen der PostgREST-Filtersyntax werden aus der Eingabe entfernt (`lib/search.ts`, getestet).
- 2026-12-21: Wischgesten: in allen Aufgabenlisten nach rechts = abhaken/zurücknehmen, nach links = löschen (mit Rückgängig). Schwelle 80 px, senkrechte Bewegungen bleiben Scrollen. Maus/Tastatur nutzen weiter die Knöpfe.
- 2026-12-21: Konfetti ohne Bibliothek (`lib/confetti.ts`, ~40 Zeilen Canvas), kleiner Ausbruch an der Checkbox bzw. Zeile bei jedem Abhaken; bei „Bewegung reduzieren“ aus.
- 2026-12-21: Erfolge werden aus vorhandenen Daten berechnet, nichts gespeichert (13 Abzeichen: Meilensteine, Serien, Ziele, perfekter Tag, Top 3, Frühaufsteher 4–7 Uhr, Nachteule ab 23 Uhr). Anzeige am Ende der Statistik mit Fortschritt für noch nicht erreichte.
- 2026-12-21: Pomodoro: Start aus dem Aufgaben-Dialog (🍅), 25 min Fokus / 5 min Pause im Wechsel, Leiste oben über dem Inhalt mit Pause/Stopp, Ton + Vibration am Phasenende, Stand im localStorage (übersteht Neuladen, wird beim Abmelden gelöscht). Anzahl Pomodoros pro Aufgabe wird nicht gespeichert.
- 2026-12-21: Kalender (Link „🗓 Kalenderansicht“ unter Monat, Route /kalender, nicht in der Hauptnavigation): Monatsraster Mo–So mit Tagesaufgaben, Tag antippen zeigt seine Aufgaben zum Abhaken.
- 2026-12-21: Aufschiebe-Index = Verschiebungen pro Aufgabe im Zeitraum (über die moved_to_id-Ketten; Kette endet an einer nicht verschobenen Aufgabe oder verlässt den Zeitraum). Quote pro Kategorie zählt eine Aufgabe in jeder ihrer Kategorien.
- 2026-12-21: Export: JSON-Backup (Version 2, alle 5 Tabellen) und Aufgaben als CSV (Semikolon, UTF-8 mit BOM für Excel). Import: JSON-Backup oder CSV (Pflichtspalten title + planned_date bzw. planned_week). Nur bekannte Spalten wohlgeformter Zeilen, nie user_id; vorhandene ids werden übersprungen (doppelter Import ist harmlos). CSV-Spalten goal/tags werden beim Import ignoriert.
- 2026-12-21: Sicherheitsbefund CSV-Formel-Injection: Zellen, die mit = + - @ (oder Tab/CR) beginnen, bekommen beim Export ein ' vorangestellt; der Import entfernt es wieder (getestet).
- 2026-12-21: Push: pg_cron ruft alle 5 Minuten die Edge Function `send-push` auf (Geheimnis aus dem Supabase Vault im Header `x-cron-secret`, Funktion ohne JWT-Prüfung). Die Funktion entscheidet pro Nutzer in seiner Zeitzone, was fällig ist (`due.ts`): jede Art höchstens einmal (Schlüssel in `push_log`), nur innerhalb einer Stunde nach der eingestellten Zeit, Deadline-Erinnerung je Aufgabe+Deadline einmal. Abgelaufene Abos (404/410) werden gelöscht.
- 2026-12-21: VAPID-Schlüssel und Cron-Geheimnis wurden lokal erzeugt und liegen nur in `.env.local` bzw. `supabase/functions/send-push/.env` (beide gitignored). VAPID_SUBJECT = App-URL statt E-Mail-Adresse.
- 2026-12-21: Einstellungen für Push unter ⚙ → Benachrichtigungen; ohne gespeicherte Einstellungen gelten die Standardwerte (alles an, 7:30 / 20:00 / So 18:00 / 21:00 / 2 h vor Deadline).
- 2026-12-22: Sicherheitsbefunde Push: Edge Function schickt nur an bekannte Push-Dienste (allowedEndpoint, getestet; zusätzlich Prüfregel in 002) mit 5 s Timeout. Vor dem Abmelden wird das Push-Abo des Geräts entfernt; bei Kontowechsel wird ein altes Browser-Abo verworfen; enablePush übernimmt kein Abo, das dem aktuellen Konto nicht gehört.
- 2026-12-22: Abmelden hängt nicht mehr am Push-Aufräumen (max. 3 s, Fehler werden ignoriert, signOut läuft immer). Statt beim Kontowechsel einmalig zu verwerfen, prüft die App bei jedem Login, ob das Browser-Abo dem aktuellen Konto gehört (per RLS sichtbar), und verwirft es sonst.
- 2026-12-22: Abmelden: Browser-Abo wird zuerst lokal gekündigt (ohne Netz), globales signOut mit 3-s-Frist, bei Fehler lokales signOut. Ohne Sitzung kündigt die App jedes Push-Abo. Cache-Ergebnisse und Schreibzugriffe sind an das angemeldete Konto gebunden: Abfragen, die nach dem Abmelden zurückkommen, werden verworfen; ohne Konto wird nichts geschrieben oder eingereiht (im Browser-Test gefunden, getestet).

## Nachträge (22.12.)

- [x] Automatisches Backup: beim ersten Öffnen am Tag Kopie aller Daten in IndexedDB, letzte 7 Tage, Wiederherstellen unter ⚙
- [x] Wöchentlicher Hinweis „Backup speichern?“ mit JSON-Download
- [x] Nächtliches Backup per GitHub Action in privates Repo `ziele-app-backup` (Vorlage `tools/backup-repo/`, Einrichtung durch Besitzer)

- 2026-12-22: Wiederherstellen (lokal wie aus Datei) legt nur fehlende Einträge wieder an und ändert nichts Bestehendes – ein Backup kann so nie neuere Daten überschreiben. Lokale Backups sind pro Konto gespeichert und werden beim Abmelden gelöscht (Datenschutz auf geteilten Geräten).
- 2026-12-22: Nächtliches Backup meldet sich mit dem App-Login des Besitzers an (Secret im privaten Repo), nicht mit dem Service-Role-Key: so gilt RLS, und ein geleaktes Secret öffnet nur die eigenen Daten statt der ganzen Datenbank. Dateien im App-Format, 90 Tage im Arbeitsstand, ältere in der Git-Historie.
- 2026-12-22: Sicherheitsbefund Backups: Tages-Backup wird nur gespeichert, wenn vor und nach dem Schreiben noch dasselbe Konto angemeldet ist; Kopien anderer Konten werden direkt beim Login entfernt; beim Abmelden wird vor und nach signOut aufgeräumt.

## Wünsche vom 22.12.

- [x] Zurückblättern bis zum Kontostart begrenzen (Woche, Monat, Kalender, Rückblick; Statistik-Zeitraum beginnt frühestens am Kontostart)
- [x] Vergangene Wochen: erledigt / offen / verschoben / gestrichen mit Zusammenfassung
- [x] Überfällige Aufgaben als Kartenstapel neu einplanen (Heute / Diese Woche / Datum, Wischen, Streichen klein)
- [x] Gestrichen: Rückgängig-Meldung, Bereich „Gestrichen“ mit Wiederherstellen + neu einplanen, nicht in Statistik/Streaks
- [x] Erfolge mit Animationen, zwei Streaks mit Flammen, Rekord „Beste Woche“, Mehrfach-Abzeichen, Abzeichen-Seite, Speicherung in Supabase

- 2026-12-22: Kontostart = `created_at` des Supabase-Users (Berliner Datum), App setzt ihn beim Login (`lib/account.ts`). Rückblick zeigt vor dem ersten abgeschlossenen Monat einen Hinweis statt leerer Karten. „Tag“-Ansicht (Heute) blättert nicht, daher dort nichts zu begrenzen.
- 2026-12-22: Vergangene Woche = Rückschau statt Planung: Wochen- und Tagesaufgaben der KW, oben „x von y erledigt“ (y = erledigt + offen; verschobene und gestrichene getrennt darunter, nicht als verpasst gezählt). Offene lassen sich noch nachträglich abhaken; Eingabefeld und Verschieben-Abfrage nur in aktuellen/künftigen Wochen.
- 2026-12-22: Kartenstapel (`OverdueStack`) ersetzt „Noch offen von früher“ (Heute) und die Mehrfachauswahl „Unerledigte Aufgaben verschieben?“ (Woche). Heute zeigt überfällige Tages- und Wochenaufgaben, Woche die überfälligen Wochenaufgaben. Aktionen: Heute / Diese Woche / Datum wählen (ab heute) / streichen (klein). Ziel bestimmt die Ebene: eine Wochenaufgabe auf „Heute“ wird zur Tagesaufgabe (Verschieben-Regel bleibt: neue Aufgabe, alte = moved). Wischen nutzt den vorhandenen `useSwipe`.
- 2026-12-22: Quote = erledigt / (erledigt + offen); gestrichene zählen wie verschobene nicht als verpasst (auch Ziel-Fortschritt, Wochen-Review, Statistik-Kacheln). CLAUDE.md-Regel angepasst. Bereich „Gestrichen (n)“ unten in der Woche (letzte 100): „Wiederherstellen“ öffnet dieselben Knöpfe wie der Stapel; neu einplanen folgt der Verschieben-Regel (gestrichene alte Zeile wird „verschoben“).
- 2026-12-22: Erfolge neu aufgebaut (ersetzt die alten 13 berechneten Abzeichen): Momente werden als Zeilen in `achievement_events` (Migration 004, RLS, eindeutig je Nutzer+Schlüssel) gespeichert; der erste Abgleich trägt die Vergangenheit still nach, danach wird nur Neues gefeiert (kurze Karte + Konfetti, bei „Bewegung reduzieren“ nur die Karte; >3 auf einmal = eine Sammelmeldung). Ein anderes Gerät, das denselben Moment zuerst speichert, „gewinnt“ – dort kommt die Animation, hier nicht.
- 2026-12-22: Streaks: normal = Tage mit ≥ 1 erledigten Aufgabe; perfekt = alle Tagesaufgaben des Tages erledigt, eine verschobene bricht, gestrichene zählen nicht, Tage ohne Tagesaufgaben überspringen, heute zählt erst wenn perfekt. Flammen in 5 Stufen (1/3/7/14/30 Tage), ab 7 Tagen mit Leuchten.
- 2026-12-22: Wochen-Abzeichen zählen nach Erledigt-Datum (Berliner KW). Mehrfach: Wochenstart (erste Aufgabe der Woche), ≥ 10 in einer Woche, alle Wochenaufgaben einer geplanten Woche erledigt (eine verschobene verhindert es, sofort vergeben), 7-Tage-Streak (+1 je volle 7 Tage einer Serie), neuer Wochenrekord (nur wenn ein früherer Rekord übertroffen wird). Einmalig: erste Aufgabe, 10/50/100 insgesamt, erstes Ziel, Top 3, Frühaufsteher, Nachteule.

## Wünsche vom 22.12. (Teil 2)

- [x] Layout-Fehler Handy: Monat ließ sich seitlich scrollen; alle Seiten bei 360 px geprüft
- [x] Belohnung beim Abhaken: Haken-Animation, Vibration, optionaler Ton (⚙), Fortschrittsring in Heute, große Feier für Tag/Woche geschafft und Monatsziel erreicht
- [x] Woche neu: Wochenaufgaben oben, Tagesaufgaben der Woche nach Tag darunter; überall offene oben, erledigte rutschen animiert nach unten
- [x] „Zuordnen“ → „Gehört zu“: immer sichtbar, Erklärsatz, nur offene Wochenaufgaben, Monatsziel/Wochenaufgabe direkt neu anlegen
- [x] Kalender: Tagesaufgaben blau, Wochenaufgaben gelb, Monatsziele rot, Legende
- [x] Einheitliche Icons (lucide-react) statt Emojis

- 2026-12-22: Überlauf kam vom Eingabefeld im Monat: Eingabefelder sind im Flex-Layout nie schmaler als ihre Standardbreite (~20 Zeichen), dafür braucht es `min-w-0`. Prüfung per Skript: `scrollWidth > clientWidth` auf allen Seiten bei 360 px (angemeldet).
- 2026-12-22: Icons aus `lucide-react` (einzige neue Abhängigkeit, nur genutzte Icons landen im Build), Strichstärke 1,8 für alle über `LucideProvider`. Abzeichen-Icons liegen in `components/BadgeIcon.tsx`, damit `lib/achievements.ts` ohne React bleibt.
- 2026-12-22: Vibration (15 ms, Standard an) und Ton (WebAudio-„Pling“, Standard aus) sind Geräte-Einstellungen in `localStorage` (`lib/feedback.ts`), wie das Design. iPhone-Browser unterstützen keine Vibration.
- 2026-12-22: „Tag geschafft“ = gleiche Regel wie die perfekte Streak (alle Tagesaufgaben erledigt, eine verschobene verhindert es, gestrichene zählen nicht). „Woche geschafft“ = vorhandenes Abzeichen „Woche fertig“. Monatsziel erreicht = jedes Ziel auf „erledigt“. Alle drei laufen über `achievement_events` (Schlüssel `day-all:<Datum>`, `goal-done:<id>`), kommen also je Tag/Woche/Ziel nur einmal, auch über beide Geräte; keine neue Migration nötig. Gefeiert wird nur, was zu gestern oder später gehört – ältere Momente (z. B. direkt nach dem Update) werden still eingetragen.
- 2026-12-22: Sortierung offen → erledigt steckt in `TaskList` (`openFirst`, stabil, also bleiben z. B. die Top 3 oben); die Rutsch-Animation misst die Zeilenposition vor und nach dem Neuladen (FLIP), ohne Bibliothek.
- 2026-12-22: „Gehört zu“ ist eine Auswahl unter dem Eingabefeld (kein eigener Dialog); „+ Neu …“ fragt per Eingabefenster nach dem Namen, wie „umbenennen“ im Monat. Hinweis: Der Fortschritt eines Monatsziels zählt weiterhin nur verknüpfte Wochenaufgaben, verknüpfte Tagesaufgaben zeigen nur, wofür sie sind.
- 2026-12-22: Kalender: Wochenaufgaben stehen als gelbes Feld mit Anzahl am Montag der Woche (ganze Titel passen auf 360 px nicht), Monatsziele als rote Leiste über dem Raster; Farbe ist nie der einzige Hinweis (Legende, Überschriften, Screenreader-Text).

## Nachträge (22.12., Teil 3)

- [x] Ziel-Fortschritt zählt direkt zugeordnete Tagesaufgaben mit
- [x] Push: monochromes Badge-Icon für die Statusleiste, farbiges App-Icon als großes Bild
- [x] Neue Aufgaben in eigenem Fenster über einen „+“-Knopf (Heute, Woche, Monat)

- 2026-12-22: Fortschritt eines Monatsziels = Wochenaufgaben + Tagesaufgaben mit `goal_id` und ohne `parent_task_id`. Eine Tagesaufgabe unter einer Wochenaufgabe (auch „→ heute“ aus der Woche) zählt nur über die Wochenaufgabe (Entscheidung des Besitzers). Gilt für Monat, Prognose und „Quote pro Monatsziel“; die Liste im Monat zeigt jetzt „Aufgaben“ (KW bzw. Datum).
- 2026-12-22: Badge `public/badge-96x96.png` (weiße Silhouette, transparent, Quelle `badge.svg`, im Browser gerendert); Android nutzt davon nur den Alphakanal – das alte Badge war ein volles Quadrat und wurde deshalb als weiße Fläche angezeigt. Großes Bild bleibt das farbige `pwa-192x192.png`.
- 2026-12-22: `NewTasksSheet` ersetzt die drei Eingabefelder (Heute, Woche, Monat). Ziele: Heute / Morgen / Datum (ab heute) / Woche (die angezeigte, in vergangenen Wochen die aktuelle) / im Monat „Monatsziele“ (angezeigter Monat). „Gehört zu“ lädt offene Ziele und Wochenaufgaben selbst (auch offline aus dem Cache); Wochenaufgaben nur bei Tageszielen. Taste `n` öffnet das Fenster, Tippen auf den Hintergrund oder Escape schließt es. Seiten haben unten mehr Abstand, damit der Knopf nichts verdeckt.
