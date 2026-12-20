# Was du tun musst

Neueste Punkte unten. Erledigte Punkte kannst du abhaken oder löschen.

## 1. Morgen: „Noch offen von früher“ prüfen *(Handy oder PC)*

1. Lass heute eine Aufgabe offen.
2. Öffne morgen **Heute**. Oben muss „Noch offen von früher“ mit der Aufgabe stehen.
3. Tippe auf **auf heute übernehmen**. Die Aufgabe steht danach in der Liste von heute.

## 2. Test-Konto für Claude anlegen *(Supabase + Projektordner)*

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
