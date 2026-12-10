# Deployment: Coolify auf Hetzner

Ablauf: **Merge auf `main` → GitHub Actions testet, baut ein Docker-Image (`ghcr.io/nilskindlimann/nils-kindlimann-portfolio`) → ruft den Deploy-Webhook von Coolify auf → Coolify holt das neue Image und startet es neu.** Gleich aufgebaut wie `ch.wanderkrimi`.

Das Image enthält den Node.js-Server (`server/`), der die API unter `/api` und die gebaute Website aus `dist/` ausliefert. Die Datenbank ist ein eigener PostgreSQL-Dienst in Coolify.

## Einmalige Einrichtung in Coolify

1. **Datenbank:** im Projekt *+ New → Database → PostgreSQL*. Nach dem Start die *Postgres URL (internal)* kopieren.
2. **App:** *+ New → Docker Image* → `ghcr.io/nilskindlimann/nils-kindlimann-portfolio:latest`.
   - Port: `3000`
   - Umgebungsvariablen: `DATABASE_URL` = interne URL aus Schritt 1, optional `ADMIN_TOKEN` (langer Zufallswert, zum Lesen der Nachrichten)
   - Healthcheck: Pfad `/api/health`
   - Domains: `https://nkstudios.ch,https://www.nkstudios.ch` (Coolify holt die HTTPS-Zertifikate selbst, sobald DNS zeigt)
3. **Image-Zugriff:** Das Paket auf GitHub öffentlich machen (*Packages → nils-kindlimann-portfolio → Package settings → Change visibility → Public*) oder in Coolify eine Registry mit einem GitHub-Token (`read:packages`) hinterlegen.
4. **Webhook:** In der App unter *Webhooks* die Deploy-URL kopieren; unter *Keys & Tokens* einen API-Token mit Recht *deploy* erstellen.
5. **GitHub-Secrets** im Repo setzen (Settings → Secrets and variables → Actions): `COOLIFY_WEBHOOK`, `COOLIFY_TOKEN`.

Ab dann deployt jeder Merge auf `main` automatisch. Manuell: *Actions → Deploy → Run workflow*.

## Domain nkstudios.ch umziehen

Die Domain liegt bei Hostpoint (Nameserver `ns.hostpoint.ch`), dort läuft heute das alte WordPress **und die E-Mail**.

- Im Hostpoint-DNS **nur** die Web-Einträge ändern:
  - `A` für `nkstudios.ch` und `www` → IPv4 des Hetzner-Servers
  - `AAAA` für `nkstudios.ch` und `www` → IPv6 des Servers **oder löschen**. Bleibt der alte `AAAA` stehen, landen IPv6-Besucher weiter beim WordPress.
- `MX` (`mx1/mx2.mail.hostpoint.ch`) und den SPF-`TXT` **nicht anfassen**, sonst geht die Mail kaputt.
- Vorher eine Sicherung des WordPress machen (Hostpoint-Backup oder Export). Gelöscht werden muss es nicht; es ist nach der Umstellung einfach nicht mehr erreichbar.

## Nachrichten lesen

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://nkstudios.ch/api/messages
```

Oder direkt in der Datenbank über Coolify (*Database → Terminal*): `SELECT * FROM messages ORDER BY created_at DESC;`

## Rollback

Den fehlerhaften PR auf GitHub zurücknehmen (Revert). Das ist ein neuer Merge auf `main` und deployt den vorherigen Stand. Alternativ in Coolify ein älteres Image-Tag (`:<commit-sha>`) setzen.
