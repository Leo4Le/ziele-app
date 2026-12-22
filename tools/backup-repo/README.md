# ziele-app-backup

Privates Repo mit nächtlichen Backups der Ziele-App (`backups/JJJJ-MM-TT.json`, letzte 90 Tage;
ältere Stände bleiben in der Git-Historie).

- Läuft jede Nacht per GitHub Action (`.github/workflows/nightly-backup.yml`), manuell unter
  **Actions → Nächtliches Backup → Run workflow**.
- Wiederherstellen: eine Datei herunterladen und in der App unter ⚙ → **Importieren** auswählen
  (legt fehlende Einträge wieder an, überschreibt nichts).
- Secrets (Settings → Secrets and variables → Actions): `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `BACKUP_EMAIL`, `BACKUP_PASSWORD`.

Dieses Repo muss **privat** bleiben: Die Dateien enthalten alle Aufgaben und Notizen.
