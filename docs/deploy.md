# Deployment: Coolify auf Hetzner

Ablauf: **Merge auf `main` → GitHub Actions testet, baut ein Docker-Image (`ghcr.io/nilskindlimann/nils-kindlimann-portfolio`) → ruft den Deploy-Webhook von Coolify auf → Coolify holt das neue Image und startet es neu.** Gleich aufgebaut wie `ch.wanderkrimi`.

Das Image enthält den Node.js-Server (`server/`), der die API unter `/api` und die gebaute Website aus `dist/` ausliefert. Die Datenbank ist ein eigener PostgreSQL-Dienst in Coolify.

## Einrichtung in Coolify (Stand 12.12.2026, live)

Coolify der Agentur: `coolify.add-use.ch` → Projekt **nkstudios** → Service **portfolio** (Docker Compose). App und Datenbank laufen im selben Stack; Coolify erzeugt Benutzer, Passwort und Admin-Token über seine `SERVICE_*`-Variablen:

```yaml
services:
  app:
    image: 'ghcr.io/nilskindlimann/nils-kindlimann-portfolio:latest'
    environment:
      - SERVICE_FQDN_APP_3000
      - 'DATABASE_URL=postgres://${SERVICE_USER_POSTGRES}:${SERVICE_PASSWORD_POSTGRES}@db:5432/portfolio'
      - 'ADMIN_TOKEN=${SERVICE_PASSWORD_64_ADMIN}'
    depends_on:
      db:
        condition: service_healthy
  db:
    image: 'postgres:17-alpine'
    environment:
      - 'POSTGRES_USER=${SERVICE_USER_POSTGRES}'
      - 'POSTGRES_PASSWORD=${SERVICE_PASSWORD_POSTGRES}'
      - POSTGRES_DB=portfolio
    volumes:
      - 'pgdata:/var/lib/postgresql/data'
```

(Die Healthchecks stehen in Coolify unter *Edit Compose File*.) Domains: `https://nkstudios.ch`, `https://www.nkstudios.ch`, Port 3000. Das GHCR-Paket ist öffentlich, weil das Repo öffentlich ist.

**Deploy:** Nach dem Merge warten, bis GitHub Actions (*Deploy*) grün ist, dann in Coolify beim Service **portfolio** *Restart ▾ → Restart (pull latest)*. Das holt das neueste `:latest`-Image (zuletzt so ausgerollt am 22.12.2026). Für automatische Deploys bei jedem Merge braucht es in Coolify *Settings → API access* und einen Token mit Recht *deploy*; dann im Repo die Secrets `COOLIFY_WEBHOOK` (`https://coolify.add-use.ch/api/v1/deploy?uuid=<service-uuid>`) und `COOLIFY_TOKEN` setzen.

## DNS bei Hostpoint (umgestellt am 12.12.2026)

- `A` `nkstudios.ch` und `A` `www` → `2.31.204.29` (Coolify-Server, nur IPv4)
- `AAAA` `nkstudios.ch` gelöscht. `www` hat jetzt einen eigenen Eintrag, darum greifen die Wildcards `*.nkstudios.ch` dort nicht mehr.
- `MX`, SPF-`TXT`, `autoconfig`/`autodiscover` und die Wildcards blieben unverändert.
- Rückgängig: in Hostpoint *DNS-Zone → History* die Version vom 30.11.2026 wiederherstellen. Das alte WordPress liegt weiter auf dem Hostpoint-Webhosting.

## Mails (Kontakt-Chat und Gästebuch)

In Coolify beim Service **portfolio** unter *Environment Variables* setzen, danach neu starten. Die Werte gehören nie ins Repo:

| Variable | Wert |
|---|---|
| `SMTP_HOST` | `asmtp.mail.hostpoint.ch` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | volle Adresse des Hostpoint-Postfachs |
| `SMTP_PASS` | Passwort dieses Postfachs |
| `CONTACT_TO` | Adresse, an die Nachrichten gehen |
| `CONTACT_FROM` | leer lassen oder gleich wie `SMTP_USER` |

Test: im Kontakt-Chat eine Nachricht mit eigener Adresse schicken. Es kommen zwei Mails (Benachrichtigung und Bestätigung). Ohne SMTP landet die Nachricht trotzdem in der Datenbank.

## Add Captcha im Kontakt-Chat

`CAP_ENDPOINT` (Adresse des Site Keys auf captcha.add-use.ch) und `CAP_SECRET` (sein Geheimnis, nur in Coolify). Fehlt eins davon, gilt die Rechenaufgabe. Kontrolle: `https://nkstudios.ch/api/captcha` zeigt `"type":"cap"`. Beim Site Key muss `nkstudios.ch` als Herkunft erlaubt sein.

## Nachrichten lesen

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://nkstudios.ch/api/messages
```

Oder direkt in der Datenbank über Coolify (*Service portfolio → Terminal → db*, `psql -U $POSTGRES_USER portfolio`): `SELECT * FROM messages ORDER BY created_at DESC;`

## Gästebuch freigeben

`ADMIN_TOKEN` kommt aus Coolifys `SERVICE_PASSWORD_64_ADMIN` (in der Compose-Datei verdrahtet, *Environment Variables* → anzeigen). Wert in den Passwortmanager, nie ins Repo.

- `https://nkstudios.ch/admin.html` öffnen, Token eingeben (bleibt nur im Tab, `sessionStorage`), Notizen freigeben, ablehnen oder löschen.
- Schnelltest nach einem Deploy: `https://nkstudios.ch/api/notes` liefert `[]` oder eine Liste → Tabelle `notes` existiert.

## Rollback

Den fehlerhaften PR auf GitHub zurücknehmen (Revert). Das ist ein neuer Merge auf `main` und deployt den vorherigen Stand. Alternativ in Coolify ein älteres Image-Tag (`:<commit-sha>`) setzen.
