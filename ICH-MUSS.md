# Was du tun musst

Neueste Punkte unten. Erledigte Punkte kannst du abhaken oder löschen.

## 1. Morgen: „Noch offen von früher“ prüfen *(Handy oder PC)*

1. Lass heute eine Aufgabe offen.
2. Öffne morgen **Heute**. Oben muss „Noch offen von früher“ mit der Aufgabe stehen.
3. Tippe auf **auf heute übernehmen**. Die Aufgabe steht danach in der Liste von heute.

## 2. ~~Test-Konto für Claude anlegen~~ – erledigt am 21.12.

Damit ich neue Ansichten selbst im Browser durchklicken kann, statt dich jedes Mal zu fragen.

1. Supabase-Dashboard → **Authentication** → **Users** → **Add user** → **Create new user**.
2. E-Mail: eine zweite Adresse von dir, z. B. `deinname+test@gmail.com` (das `+test` landet trotzdem in deinem Postfach). Passwort: ein neues, nur dafür.
3. **Auto Confirm User** anhaken → **Create user**.
4. Trag in die Datei `.env.local` im Projektordner zwei neue Zeilen ein:
   ```
   E2E_EMAIL=deinname+test@gmail.com
   E2E_PASSWORD=das-test-passwort
   ```
   Die Datei wird nie hochgeladen. Das Test-Konto sieht wegen RLS nur seine eigenen (leeren) Daten, nicht deine.

## 3. Monat testen *(Handy oder PC, nach dem nächsten Deployment)*

1. Öffne **Monat** und lege 2–3 Ziele an.
2. Benenne eines um, markiere eines als erledigt (Balken springt auf 100 %), streiche eines und öffne es wieder.
3. Mit den Pfeilen ‹ › zum nächsten Monat und zurück wechseln.

## 4. Woche testen *(Handy oder PC, nach dem nächsten Deployment)*

1. Öffne **Woche**, wähle unten bei **Ziel** ein Monatsziel und trag zwei Aufgaben ein. Sie erscheinen unter dem Namen des Ziels.
2. Tippe bei einer Aufgabe auf **→ heute**. Unter **Heute** steht sie jetzt als Tagesaufgabe.
3. Mit ‹ eine Woche zurück, dort eine Aufgabe anlegen, mit **zur aktuellen Woche** zurück. Oben erscheint „Unerledigte Aufgaben in diese Woche verschieben?“ → **Ausgewählte verschieben**.
4. Unter **Monat** zeigt das Ziel jetzt 0/2 (bzw. 0/3) und die Wochenaufgaben beim Aufklappen.

## 5. Statistik ansehen *(nach dem nächsten Deployment)*

1. Hak ein paar Aufgaben ab, öffne **Statistik** und wechsle zwischen den Zeiträumen.
2. Prüfe grob: Quote, Wochentag-Balken und Uhrzeit-Balken passen zu dem, was du abgehakt hast.

## 6. App installieren *(Handy, nach dem nächsten Deployment)*

1. Öffne https://leo4le.github.io/ziele-app/ im Handy-Browser und lade einmal neu.
2. **Android/Chrome:** Menü ⋮ → **App installieren** (oder **Zum Startbildschirm hinzufügen**).
   **iPhone/Safari:** Teilen-Symbol → **Zum Home-Bildschirm**.
3. Öffne die App vom Startbildschirm: Sie startet ohne Browser-Leiste mit blauem Ziel-Icon.
4. Melde dich in der installierten App einmal an (auf dem iPhone hat sie einen eigenen Speicher).

## 7. Offline testen *(Handy, nach dem nächsten Deployment, am besten in der installierten App)*

1. App öffnen, einmal **Heute**, **Woche** und **Monat** antippen (damit sie zwischengespeichert sind).
2. Flugmodus an. App schließen und neu öffnen: Sie startet, oben steht **Offline**, deine Aufgaben sind da.
3. Offline eine Aufgabe anlegen und eine abhaken. Oben steht „2 Änderungen warten“.
4. Flugmodus aus. Nach ein paar Sekunden verschwindet der Hinweis. Am PC nach dem Neuladen prüfen: beide Änderungen sind da.

## 8. Rückblick ansehen *(nach dem nächsten Deployment)*

1. Öffne **Rückblick**. Er zeigt den letzten abgeschlossenen Monat (jetzt: November – vermutlich noch leer, weil die App erst seit Dezember läuft).
2. Ab dem 1. Januar steht in **Heute** „Dein Recap für Dezember ist da →“. Tippe darauf und wische durch die Karten.

## 9. Phase 7 ansehen *(nach dem nächsten Deployment)*

1. Oben rechts: **◐** wechselt das Design System → Hell → Dunkel.
2. Unten in der Navigation stehen jetzt Icons über den Wörtern.
3. **⚙** → **Backup herunterladen (JSON)**: Die Datei enthält alle Ziele und Aufgaben. Leg sie z. B. in deine Cloud.

## 10. ~~Migration 001 ausführen~~ – erledigt am 21.12.

Solange du das nicht gemacht hast, pushe ich **gar nichts** mehr – neue Features sammeln sich lokal und gehen danach alle auf einmal online.

1. Öffne die Datei `supabase/migrations/001_extras.sql` im Projektordner, alles markieren (Strg+A), kopieren (Strg+C).
2. Supabase-Dashboard → **SQL Editor** → **New query** → einfügen → **Run**.
3. Erwartet: **„Success. No rows returned“**. Eine Warnung zu „destructive operation“ kommt von den `drop … if exists`-Zeilen → **Run this query**.
4. Unter **Table Editor** gibt es jetzt zusätzlich `tags`, `recurring_tasks` und `week_reviews`.
5. Schreib mir „Migration 001 ausgeführt“. Dann prüfe ich RLS der neuen Tabellen und pushe alles Wartende.

## 11. Kategorien testen *(nach Migration 001 und dem nächsten Deployment)*

1. ⚙ → **Kategorien**: z. B. „Uni“, „Sport“, „Privat“ anlegen, eine Farbe ändern.
2. In **Heute** bei einer Aufgabe auf **…** tippen → Kategorie anhaken → **Speichern**. Unter dem Titel erscheint ein farbiger Punkt mit dem Namen.

## 12. Wiederkehrende Aufgaben testen *(nach Migration 001 und dem nächsten Deployment)*

1. ⚙ → **Wiederkehrende Aufgaben**: „Sport“ täglich, nur Mo/Mi/Fr anlegen; „Wochenplanung“ wöchentlich.
2. **Heute** öffnen: an Mo/Mi/Fr steht „Sport“ in der Liste. **Woche**: „Wochenplanung“ steht unter „Ohne Monatsziel“.
3. Auf dem zweiten Gerät öffnen: die Aufgaben dürfen nicht doppelt erscheinen.

## 13. Top 3 testen *(nach dem nächsten Deployment)*

1. In **Heute** bei bis zu drei Aufgaben auf **☆** tippen: Sie werden zu **★** und rutschen nach oben.
2. Bei einer vierten ist der Stern ausgegraut („Schon 3 Top-Aufgaben“).

## 14. Rückgängig testen *(nach dem nächsten Deployment)*

1. In **Heute** eine Aufgabe mit **×** löschen: Unten erscheint „„…“ gelöscht – Rückgängig“.
2. Innerhalb von 6 Sekunden **Rückgängig** tippen: Die Aufgabe ist wieder da (auch abgehakt/Stern bleiben erhalten).

## 15. ~~GitHub-Anmeldung erneuern~~ – erledigt am 21.12.

Beim Push kam „Invalid username or token“ – die gespeicherte GitHub-Anmeldung ist abgelaufen.

1. Gib hier im Chat ein: `! git push`
2. Es öffnet sich ein Browserfenster zur GitHub-Anmeldung → anmelden und bestätigen.
3. Danach läuft der Push durch; alle wartenden Commits gehen online. Ab dann kann ich wieder selbst pushen.

## 16. Deadline testen *(nach dem nächsten Deployment)*

1. Bei einer Aufgabe **…** → **Deadline** auf heute Abend setzen → **Speichern**. Unter dem Titel steht „⏰ noch … h“ in Gelb.
2. Eine Deadline in der Vergangenheit setzen → rotes „überfällig“.

## 17. Wochen-Review testen *(nach dem nächsten Deployment, am besten am Sonntag)*

1. **Woche** öffnen → **Wochen-Review** aufklappen (sonntags ist es schon offen) → Felder ausfüllen → **Review speichern**.
2. Mit **›** in die nächste Woche: oben steht „Dein Fokus für diese Woche: …“.

## 18. Prognose ansehen *(nach dem nächsten Deployment)*

1. **Monat** öffnen: Unter dem Balken eines Ziels mit Wochenaufgaben steht „Auf Kurs / Vor dem Plan / Hinter dem Plan · Prognose: x von y bis Monatsende“.
2. Der graue Strich im Balken zeigt, wie viel vom Monat schon vorbei ist.

## 19. Unteraufgaben testen *(nach dem nächsten Deployment)*

1. Bei einer Aufgabe **…** → unter **Unteraufgaben** zwei Punkte eintippen (Enter fügt hinzu) → einen abhaken → **Speichern**.
2. In der Liste steht „☑ 1/2“.

## 20. Notizen und Zeitschätzung testen *(nach dem nächsten Deployment)*

1. Bei einer Aufgabe **…** → **Zeitschätzung** z. B. 45, **Notizen** etwas eintippen → **Speichern**.
2. Unter dem Titel stehen „~45 min“ und „📝 …“; oben in Heute „Geschätzt noch … für heute“.

## 21. Tastenkürzel am PC testen *(nach dem nächsten Deployment)*

1. `?` drücken: Übersicht der Kürzel.
2. `1`–`5` wechselt die Seiten, `/` öffnet die Suche, `n` springt ins Eingabefeld der Seite.

## 22. Wischgesten testen *(Handy, nach dem nächsten Deployment)*

1. Eine Aufgabe nach **rechts** wischen: Sie wird abgehakt (nochmal = zurück).
2. Nach **links** wischen: Sie wird gelöscht, unten erscheint „Rückgängig“.
3. Prüfe, dass normales Hoch-/Runterscrollen nichts auslöst.

## 23. Pomodoro testen *(nach dem nächsten Deployment)*

1. Bei einer Aufgabe **…** → **🍅 Fokus 25 min**: Oben erscheint eine rote Leiste mit Countdown.
2. **Pause** / **weiter** ausprobieren, App neu laden – der Timer läuft weiter.
3. Nach 25 Minuten (oder zum Test: Leiste laufen lassen) ertönt ein Ton, das Handy vibriert, und die grüne Pause beginnt.

## 24. Kalender testen *(nach dem nächsten Deployment)*

1. **Monat** → **🗓 Kalenderansicht**: Monatsraster mit deinen Tagesaufgaben, heute ist blau markiert.
2. Einen Tag antippen: darunter stehen seine Aufgaben zum Abhaken.

## 25. Export/Import testen *(nach dem nächsten Deployment)*

1. ⚙ → **Backup herunterladen (JSON)** und **Aufgaben als CSV**: beide Dateien öffnen sich bzw. landen im Download-Ordner. Die CSV in Excel/Numbers öffnen – Umlaute korrekt?
2. Die JSON-Datei gleich wieder unter **Importieren** auswählen: Meldung „Nichts Neues zu importieren“ (nichts wird doppelt angelegt).

## 26. ~~Push-Benachrichtigungen einrichten~~ – erledigt am 22.12. (Schlüssel neu erzeugt, Test-Push kam an)

Falls die Schlüssel je wieder neu müssen: Claude erzeugt sie und lädt sie per `npx supabase secrets set` hoch; du trägst nur `VITE_VAPID_PUBLIC_KEY` in GitHub neu ein, aktualisierst das Tresor-Geheimnis (`vault.update_secret`) und schaltest Push am Handy einmal aus und wieder ein.

## 27. Nächtliches Backup in ein privates Repo *(einmalig, ca. 5 Minuten)*

Jede Nacht sichert eine GitHub Action alle Daten als JSON in ein **privates** Repo. Die Vorlage liegt in `tools/backup-repo/`.

**Wichtig vorab:** Die Action meldet sich mit deinem App-Login an (so sieht sie wegen RLS nur deine Daten). Dafür liegt dein Passwort als verschlüsseltes Secret im privaten Repo. Nimm für die App ein Passwort, das du nirgends sonst benutzt.

**A. Privates Repo anlegen** *(Browser)*
1. github.com → **+** → **New repository**.
2. Name `ziele-app-backup`, **Private** auswählen, **nichts** hinzufügen (keine README) → **Create repository**.

**B. Vier Secrets eintragen** *(Browser)*
1. https://github.com/Leo4Le/ziele-app-backup/settings/secrets/actions → jeweils **New repository secret**:
   - `SUPABASE_URL` = `https://aauegkkpuledoqmjyzoq.supabase.co`
   - `SUPABASE_ANON_KEY` = der Wert hinter `VITE_SUPABASE_ANON_KEY=` in `.env.local`
   - `BACKUP_EMAIL` = die E-Mail, mit der du dich in der App anmeldest
   - `BACKUP_PASSWORD` = dein App-Passwort
2. Schreib mir „Backup-Repo angelegt“ – dann lade ich die Vorlage hoch und starte den ersten Lauf.

**C. Prüfen** *(Browser, nach meinem Upload)*
1. Im Repo **Actions** → **Nächtliches Backup**: der erste Lauf hat einen grünen Haken.
2. Im Ordner `backups/` liegt eine Datei mit dem heutigen Datum.
3. Wiederherstellen im Notfall: Datei herunterladen → App ⚙ → **Importieren**.

## 28. Automatisches Backup und Wochenhinweis ansehen *(nach dem nächsten Deployment)*

1. App öffnen, dann ⚙ → **Automatische Backups**: ein Eintrag mit dem heutigen Datum.
2. In **Heute** steht einmal pro Woche „Backup speichern?“ → **Speichern** lädt eine Datei herunter, **Später** blendet den Hinweis für 7 Tage aus.

## 29. Neue Wünsche vom 22.12. testen *(nach dem nächsten Deployment)*

1. **Zurückblättern:** In Woche, Monat, Kalender und Rückblick ist der Pfeil ‹ an deinem Kontostart (Dezember 2026 bzw. KW 51) ausgegraut.
2. **Vergangene Woche:** In **Woche** mit ‹ zu KW 51: oben „x von y erledigt“, erledigte mit Haken, nicht erledigte mit gelbem „offen“, darunter Verschobenes/Gestrichenes.
3. **Überfällige Aufgaben:** In **Heute** erscheint ein Kartenstapel „x Aufgaben sind überfällig“. Oberste Karte: **Heute** / **Diese Woche** / **Datum wählen** – die Karte fliegt weg, die nächste rückt nach. Am Handy nach rechts wischen = Heute (grün), nach links = Diese Woche (blau). Antippen der Überschrift zeigt alle als Liste.
4. **Streichen:** kleines „streichen“ auf der Karte → unten „Aufgabe gestrichen – Rückgängig“.
5. **Gestrichen:** In **Woche** unten „Gestrichen (n)“ aufklappen → **Wiederherstellen** → Heute / Diese Woche / Datum wählen. Die Aufgabe taucht dort wieder auf.

## 30. ~~Migration 004 ausführen~~ – erledigt am 22.12.

1. Datei `supabase/migrations/004_achievements.sql` öffnen → alles kopieren.
2. Supabase → **SQL Editor** → **New query** → einfügen → **Run** („Success“).
3. Schreib mir „Migration 004 ausgeführt“ – dann prüfe ich RLS und lade die Erfolge hoch.

## 31. Erfolge und Streaks testen *(nach Migration 004 und dem nächsten Deployment)*

1. **Heute:** oben zwei Flammen – orange „Streak“ (Tage mit mind. einer erledigten Aufgabe), blau-gold „perfekt“ (Tage, an denen alle Tagesaufgaben erledigt waren). Sie werden ab 3/7/14/30 Tagen größer.
2. Beim ersten Öffnen nach dem Update kommt **keine** Animationsflut – bisherige Erfolge werden still eingetragen.
3. Die erste erledigte Aufgabe einer neuen Woche (z. B. am Montag) zeigt oben kurz „Glückwunsch, erste Aufgabe diese Woche geschafft!“ mit Konfetti. Am anderen Gerät kommt die Meldung danach **nicht** noch einmal.
4. **Statistik** ganz unten: „Erfolge“ mit Beste Woche, längsten Streaks und allen Abzeichen (farbig mit Datum und ×Anzahl bzw. grau mit Hinweis).
5. Mit „Bewegung reduzieren“ (iPhone: Einstellungen → Bedienungshilfen → Bewegung) kommt nur die Meldung, ohne Konfetti und Animation.

## 32. Wünsche vom 22.12. (Teil 2) testen *(nach dem nächsten Deployment)*

1. **Breite:** Am Handy in jedem Reiter (besonders **Monat**) seitlich wischen – nichts lässt sich nach rechts schieben, kein weißer Balken.
2. **Icons:** Lupe, Mond/Sonne und Zahnrad oben sowie die Navigation unten sehen einheitlich aus (dünne Linien-Icons). Das Design-Icon wechselt bei jedem Tippen: System → Hell → Dunkel.
3. **Abhaken:** Aufgabe abhaken → Haken „ploppt“, kurzes Konfetti, Android vibriert kurz (iPhone kann das im Browser nicht). Unter ⚙ → **Beim Abhaken** „Leiser Ton“ einschalten → beim nächsten Abhaken ein kurzes „Pling“. Beides wieder ausschalten können.
4. **Ring:** In **Heute** oben rechts füllt sich der Ring mit jeder erledigten Aufgabe (z. B. 3/5), bei allen erledigt wird er grün.
5. **Tag geschafft:** Letzte offene Aufgabe von heute abhaken → große Karte „Tag geschafft!“ in der Mitte mit Konfetti. Wieder öffnen und erneut abhaken → kommt **nicht** noch einmal. Dasselbe in **Woche** mit der letzten Wochenaufgabe („Woche geschafft!“) und in **Monat** mit „erledigt“ bei einem Ziel („Monatsziel erreicht: …“).
6. **Woche:** Oben „Wochenaufgaben“, darunter „Tagesaufgaben“ nach Tag (heute blau markiert). Abgehakte rutschen in jeder Liste kurz animiert ans Ende.
7. **Gehört zu (Heute, unter dem Eingabefeld):** Auch ganz ohne Ziele sichtbar. „+ Neues Monatsziel …“ bzw. „+ Neue Wochenaufgabe …“ wählen → Namen eingeben → ist sofort ausgewählt. Erledigte Wochenaufgaben stehen nicht mehr in der Liste.
8. **Kalender** (Monat → Kalenderansicht): Legende oben, Monatsziele rot, Tagesaufgaben blau, am Montag ein gelbes Feld mit der Zahl der Wochenaufgaben; Tag antippen → darunter Tages- und Wochenaufgaben.
9. Mit „Bewegung reduzieren“: keine Rutsch-Animation, kein Konfetti, Feier nur als schlichte Karte.

## 33. Nachträge vom 22.12. (Teil 3) testen *(nach dem nächsten Deployment)*

1. **Neue Aufgaben:** In Heute, Woche und Monat unten rechts der runde **+**-Knopf → Fenster fährt von unten herein. Zwei Zeilen eintippen, **Morgen** wählen → **Hinzufügen** → beide stehen unter „Für morgen geplant“. **Datum** zeigt ein Datumsfeld, in der Woche ist **Diese Woche** (bzw. die angezeigte KW) vorgewählt, im Monat **Monatsziele**. Antippen des dunklen Hintergrunds schließt das Fenster.
2. **Fortschritt:** Eine Tagesaufgabe über „Gehört zu“ direkt einem Monatsziel zuordnen und abhaken → im **Monat** steigt der Balken dieses Ziels. Eine Tagesaufgabe, die einer Wochenaufgabe zugeordnet ist, ändert ihn nicht.
3. **Push-Icon:** Beim nächsten Push zeigt die Statusleiste (Android) einen weißen Kreis mit Haken statt eines weißen Quadrats; in der aufgeklappten Nachricht das blaue App-Icon.
