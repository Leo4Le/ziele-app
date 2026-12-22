# CLAUDE.md – Ziele-App (To-do-App mit Monats-, Wochen- und Tagesplanung)

## Worum es geht

Eine persönliche To-do-App für **Handy und PC**. Der Nutzer schreibt sich **Monatsziele** auf, bricht sie in **Wochenaufgaben** herunter und legt bei Bedarf (z. B. vor einer Deadline) schnell einen **Tagesplan** an. Eine **Statistik-Seite** zeigt, wie viel von dem Geplanten tatsächlich umgesetzt wurde. Dazu gibt es einen **Monats-Recap** und einen **Jahresrückblick**.

Es gibt genau einen Nutzer (den Besitzer). Beide Geräte müssen **denselben Datenstand** haben.

Sprache der Oberfläche: **Deutsch**. Zeitzone: **Europe/Berlin**. Wochen beginnen am **Montag** (ISO-Kalenderwochen).

---

## Technik (festgelegt)

| Bereich | Entscheidung |
|---|---|
| Frontend | React + TypeScript + Vite |
| PWA | `vite-plugin-pwa` (installierbar auf Handy und PC, App-Icon, Offline-Start) |
| Daten und Sync | Supabase (Postgres + Auth), kostenloser Tarif |
| Login | Supabase Auth mit E-Mail + Passwort (Konto einmalig im Supabase-Dashboard angelegt, Registrierung aus). Magic Link (PKCE) nur als Ausweg; Code aus der Mail geht nicht, weil Mail-Vorlagen ohne eigenes SMTP nicht editierbar sind – nur der Besitzer nutzt die App |
| Routing | `HashRouter` (wegen GitHub Pages, sonst 404 beim Neuladen von Unterseiten) |
| Diagramme | Recharts |
| Icons | `lucide-react` (einheitliche Linien-Icons, Strichstärke 1,8 über `LucideProvider` in `main.tsx`), keine Emojis als Icons |
| Datum | Eigene Helfer in `src/lib/dates.ts` (`Intl`, Europe/Berlin, Datumswerte als `YYYY-MM-DD`-Strings), kein date-fns |
| Styling | Tailwind CSS, mobile-first, Dark Mode |
| Hosting | GitHub Pages unter `https://<github-name>.github.io/<repo-name>/` |
| Deployment | GitHub Actions: bei jedem Push auf `main` bauen und auf Pages veröffentlichen |

### Wichtige Hinweise zu GitHub Pages
- In `vite.config.ts` muss `base: '/<repo-name>/'` gesetzt sein.
- Auch im PWA-Manifest `start_url` und `scope` auf `/<repo-name>/` setzen.
- Supabase-URL und Anon-Key kommen als `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` aus den **GitHub Repository Secrets** in den Build. Lokal stehen sie in `.env.local` (steht in `.gitignore`, wird nie committet).
- Der Anon-Key darf im Frontend stehen, **aber nur, wenn Row Level Security (RLS) auf allen Tabellen aktiv ist**. Das ist Pflicht.
- In Supabase unter Authentication → URL Configuration die GitHub-Pages-Adresse und `http://localhost:5173` als Redirect-URLs eintragen.

### Offline-Verhalten
- Die App startet auch ohne Netz (PWA-Cache).
- Umgesetzt in `src/lib/offline.ts` (ohne Zusatzbibliothek): Lesezugriffe laufen über `cachedRows()` und werden in `localStorage` gespiegelt. **Alle Schreibzugriffe laufen über `write()`** (bzw. die Ops in `src/lib/tasks.ts`), nie direkt über `supabase.from(...).insert/update/delete`. Ohne Netz landen sie in einer Warteschlange, die beim Online-Gehen der Reihe nach abgespielt wird. Neue Zeilen bekommen ihre `id` im Browser (`crypto.randomUUID()`).
- Konfliktregel: Die zuletzt beim Server ankommende Änderung gewinnt (`updated_at` setzt der Trigger).

---

## Datenmodell

Ohne diese Felder funktioniert die Statistik nicht. Deshalb von Anfang an genau so umsetzen.

### Tabelle `goals` (Monatsziele)
| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer (für RLS) |
| `title` | text | Name des Ziels |
| `description` | text, optional | |
| `month` | date | Erster Tag des Monats, z. B. `2027-01-01` |
| `status` | text | `open`, `done`, `dropped` |
| `color` | text, optional | Farbe zur Zuordnung in der Oberfläche |
| `created_at` | timestamptz | |
| `completed_at` | timestamptz, optional | |
| `updated_at` | timestamptz | |

### Tabelle `tasks` (Wochen- und Tagesaufgaben)
| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | uuid | Primärschlüssel |
| `user_id` | uuid | Besitzer (für RLS) |
| `title` | text | |
| `level` | text | `week` oder `day` |
| `goal_id` | uuid, optional | Verknüpfung zum Monatsziel |
| `parent_task_id` | uuid, optional | Tagesaufgabe → Wochenaufgabe |
| `planned_week` | date, optional | Montag der Woche (bei `level = week`) |
| `planned_date` | date, optional | Tag (bei `level = day`) |
| `status` | text | `open`, `done`, `moved`, `dropped` |
| `moved_to_id` | uuid, optional | Bei `moved`: Verweis auf die neue Aufgabe |
| `priority` | smallint, optional | 1 = wichtig, 2 = normal, 3 = niedrig |
| `deadline` | timestamptz, optional | |
| `created_at` | timestamptz | |
| `completed_at` | timestamptz, optional | Genaue Uhrzeit des Abhakens – wichtig für die Statistik |
| `updated_at` | timestamptz | |

### Regeln
- **Verschieben** erzeugt eine **neue** Aufgabe in der Zielwoche bzw. am Zieltag. Die alte bekommt `status = moved` und `moved_to_id`. So bleibt nachvollziehbar, was ursprünglich geplant war.
- **Umsetzungsquote** = `done / (done + open)` in einem Zeitraum. Verschobene **und gestrichene** Aufgaben zählen **nicht** als Fehlschlag, sondern werden separat ausgewiesen (Wunsch vom 22.12.: Streichen ist eine bewusste Entscheidung, kein Versäumnis).
- Der Fortschritt eines Monatsziels ergibt sich aus den erledigten verknüpften Wochenaufgaben **plus den Tagesaufgaben, die direkt dem Ziel zugeordnet sind** (Tagesaufgaben unter einer Wochenaufgabe zählen nicht zusätzlich, keine Doppelzählung) – oder wird manuell auf `done` gesetzt.
- Alle Datumsberechnungen in Europe/Berlin, nicht in UTC.

### Sicherheit
- RLS auf allen Tabellen aktivieren.
- Policies: Lesen, Einfügen, Ändern und Löschen nur, wenn `user_id = auth.uid()`.
- Das SQL für Tabellen und Policies liegt in `supabase/schema.sql` im Repo, damit es nachvollziehbar ist.

---

## Ansichten

Navigation unten (Handy) bzw. seitlich (PC): **Heute · Woche · Monat · Statistik · Rückblick**

### 1. Heute (Tagesplan)
- Liste der Aufgaben für heute, abhaken mit einem Tipp.
- **Schnell-Eingabe:** schwebender „+“-Knopf unten rechts (Heute, Woche, Monat; Taste `n`) öffnet ein Fenster (`NewTasksSheet`, am Handy von unten): **jede Zeile wird eine Aufgabe**, Ziel Heute / Morgen / Datum / Woche (im Monat auch „Monatsziele“).
- Optional „Gehört zu“: Monatsziel (zählt für dessen Fortschritt) oder Wochenaufgabe (Teilschritt), beides auch direkt neu anlegbar.
- Unerledigtes von gestern wird oben angezeigt mit „auf heute übernehmen“ oder „streichen“.

### 2. Woche
- Aufgaben der aktuellen Kalenderwoche, gruppiert nach Monatsziel.
- Wochenwechsel mit Pfeilen (KW anzeigen).
- Am Wochenende bzw. beim Öffnen einer neuen Woche: „Unerledigte Aufgaben in diese Woche verschieben?“ mit Auswahl pro Aufgabe.
- Aus einer Wochenaufgabe kann man mit einem Klick eine Tagesaufgabe machen.

### 3. Monat
- 3–5 Monatsziele mit Fortschrittsbalken.
- Ziel anlegen, bearbeiten, als erledigt oder gestrichen markieren.
- Pro Ziel: zugehörige Wochenaufgaben aufklappbar.

### 4. Statistik
Zeitraum wählbar: diese Woche, dieser Monat, letzte 3 Monate, dieses Jahr.
- **Umsetzungsquote** (Prozent, groß) und Verlauf pro Woche als Liniendiagramm.
- **Produktivität nach Wochentag:** Balkendiagramm, erledigte Aufgaben pro Mo–So.
- **Produktivität nach Uhrzeit:** wann wird am meisten abgehakt (aus `completed_at`).
- **Heatmap** im Stil des GitHub-Contribution-Graphs: ein Kästchen pro Tag, Farbe nach Anzahl erledigter Aufgaben.
- **Quote pro Monatsziel.**
- **Streaks:** aktuelle und längste Serie von Tagen mit mindestens einer erledigten Aufgabe.
- **Verschoben-Quote:** wie oft Aufgaben verschoben werden.

### 5. Rückblick (Monats-Recap und Jahresrückblick)
Aufgemacht als Abfolge von Karten zum Durchwischen (ähnlich „Wrapped“), auf dem PC als scrollbare Seite.

**Monats-Recap** (für jeden abgeschlossenen Monat abrufbar; am Monatsanfang Hinweis „Dein Recap für Dezember ist da“):
- Aufgaben erstellt / erledigt / verschoben / gestrichen
- Umsetzungsquote, verglichen mit dem Vormonat (↑ / ↓)
- Monatsziele erreicht (x von y), mit Liste
- Produktivster Tag (Datum mit den meisten erledigten Aufgaben)
- Produktivster Wochentag und produktivste Tageszeit
- Längste Streak im Monat
- **Häufigste Wörter** in den Aufgabentiteln (Top 10, als Wortwolke oder Liste)
- Aufgabe, die am häufigsten verschoben wurde

**Jahresrückblick** (ab Dezember und für vergangene Jahre abrufbar):
- Alles aus dem Monats-Recap, aufs Jahr gerechnet
- Bester und schwächster Monat (nach Quote und nach Anzahl)
- Quote pro Monat als Diagramm
- Jahres-Heatmap
- Häufigste Wörter des Jahres (Top 20) und Wörter pro Monat
- Alle erreichten Monatsziele des Jahres
- Gesamtzahl Tage mit mindestens einer erledigten Aufgabe

**Wortzählung:**
- Titel kleinschreiben, Satzzeichen entfernen, an Leerzeichen trennen.
- **Deutsche Stoppwörter** herausfiltern (der, die, das, und, für, mit, zu, an, auf, ein, eine, noch, machen, …). Liste in `src/lib/stopwords.ts`.
- Wörter mit weniger als 3 Buchstaben ignorieren.
- Berechnung im Frontend aus den geladenen Aufgaben (bei einem Nutzer reicht das).

---

## Projektstruktur

```
src/
  components/      UI-Teile (TaskList, TaskDetail-Dialog, Heatmap, RecapCards, PomodoroBar …)
  pages/           Heute, Woche, Monat, Statistik, Rueckblick, Kalender, Suche, Einstellungen, Login
  lib/
    supabase.ts    Supabase-Client, fetchAll (über das 1000-Zeilen-Limit)
    offline.ts     Lese-Cache + Schreib-Warteschlange; ALLE Schreibzugriffe über write()
    tasks.ts       Gemeinsame Aufgaben-Ops (abhaken, verschieben, löschen mit Rückgängig …)
    dates.ts       Datum als 'YYYY-MM-DD', Europe/Berlin, Wochen/Monate, Countdown
    stats.ts       Statistik (reine Funktionen)
    recap.ts       Monats-Recap/Jahresrückblick, Wortzählung (stopwords.ts)
    recurring.ts, achievements.ts, feedback.ts, pomodoro.ts, backup.ts, search.ts   je eine Funktion/Feature, mit Tests
  hooks/           useRunner (laden + schreiben + Fehler), useTags, useSwipe
  types.ts         Typen für alle Tabellen
supabase/
  schema.sql       Grundschema (Tabellen, Indizes, RLS)
  migrations/      Nummerierte Erweiterungen (001_…sql); Claude führt sie nie selbst aus
.github/workflows/
  deploy.yml       Build und Veröffentlichung auf GitHub Pages
ROADMAP.md         Feature-Liste mit Haken + Entscheidungslog
ICH-MUSS.md        Schritte, die nur der Besitzer machen kann (SQL, Secrets, Handy-Tests)
```

Logik steht in **reinen Funktionen** in `src/lib/` und hat Vitest-Tests (`npm test`); Seiten rechnen nicht selbst. Prüfen vor jedem Commit: `npx tsc -b`, `npx oxlint`, `npm test`.

Neue Spalten/Tabellen: als nummerierte Migration in `supabase/migrations/` schreiben, Typ in `types.ts` und Standardwerte in `offline.ts` (`DEFAULTS`) ergänzen; nicht pushen, bevor der Besitzer die Migration ausgeführt hat.

Browser-Tests: Test-Konto steht in `.env.local` (`E2E_EMAIL`, `E2E_PASSWORD`, nie committen). Es sieht wegen RLS nur eigene Daten.

---

## Reihenfolge der Umsetzung

1. **Grundgerüst:** Vite + React + TS + Tailwind, HashRouter, Navigation, Deployment auf GitHub Pages läuft (leere Seiten sind ok).
2. **Supabase:** `schema.sql`, RLS, Login per E-Mail + Passwort, Aufgaben anlegen/abhaken/löschen in der Ansicht **Heute** inkl. Schnell-Eingabe.
3. **Woche und Monat:** Monatsziele, Wochenaufgaben, Verknüpfungen, Verschieben.
4. **Statistik-Seite** mit allen Diagrammen, `stats.ts` mit Tests.
5. **PWA und Offline:** Manifest, Icons, Service Worker, lokaler Cache, Warteschlange für Offline-Änderungen.
6. **Rückblick:** Monats-Recap und Jahresrückblick inkl. Wortzählung.
7. **Feinschliff:** Dark Mode, Animationen beim Abhaken, Export der Daten als JSON (Backup).

Nach jeder Phase: lokal testen (`npm run dev`), dann pushen, dann auf dem Handy prüfen.

---

## Arbeitsweise für Claude Code

- Der Nutzer ist Informatik-Student, aber bei Einrichtung (Supabase, GitHub, Terminal) **einfache, nummerierte Einzelschritte** geben, wenige auf einmal, Menünamen genau so, wie sie in der jeweiligen Oberfläche heißen.
- Schritte, die der Nutzer selbst im Browser machen muss (Supabase-Projekt anlegen, Secrets in GitHub eintragen, Pages aktivieren), klar als solche kennzeichnen.
- Keine Secrets committen. `.env.local` muss in `.gitignore` stehen.
- Vor größeren Änderungen am Datenmodell kurz nachfragen, weil das die Statistik beeinflusst.
- Nach jeder Phase kurz zusammenfassen, was fertig ist und was als Nächstes kommt.

---

## Einmalige Einrichtung durch den Nutzer (Checkliste)

1. GitHub-Repo anlegen (z. B. `ziele-app`), öffentlich (für kostenloses GitHub Pages).
2. Kostenloses Projekt auf supabase.com anlegen, Region Frankfurt (eu-central-1).
3. Aus Supabase unter Project Settings → API die **Project URL** und den **anon public key** kopieren.
4. Im GitHub-Repo unter Settings → Secrets and variables → Actions die beiden Werte als `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` eintragen.
5. Im GitHub-Repo unter Settings → Pages als Source **GitHub Actions** wählen.
6. `supabase/schema.sql` im Supabase SQL Editor ausführen (wird in Phase 2 erstellt).
7. App-Adresse im Handy-Browser öffnen → „Zum Startbildschirm hinzufügen“.
