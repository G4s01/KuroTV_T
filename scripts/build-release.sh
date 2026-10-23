#!/usr/bin/env bash
# ==============================================================================
# KuroTV - Automated Release & Cloudflare R2 OTA Pipeline
# ==============================================================================
# This script handles:
# 1. Prerequisite verification (git, node, npm, java, gh, r2 cli)
# 2. Environment loading (.env.local / .env)
# 3. Interactive SemVer bumping & Changelog editing
# 4. Local Android Release APK compilation via Gradle
# 5. SHA256 generation & manifest.json creation
# 6. Cloudflare R2 upload (always overwriting latest.apk & manifest.json)
# 7. Git commit, tag vX.Y.Z, push, and GitHub Release publication
# ==============================================================================

set -euo pipefail

# ANSI Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

log_info() {
  echo -e "${CYAN}${BOLD}[INFO]${NC} $1"
}

log_success() {
  echo -e "${GREEN}${BOLD}[SUCCESS]${NC} $1"
}

log_warn() {
  echo -e "${YELLOW}${BOLD}[WARNING]${NC} $1"
}

log_error() {
  echo -e "${RED}${BOLD}[ERROR]${NC} $1"
}

banner() {
  echo -e "${PURPLE}${BOLD}"
  echo "╔═══════════════════════════════════════════════════════════════════╗"
  echo "║                  KuroTV Android TV Release Tool                  ║"
  echo "║                OTA In-App Updater & Cloudflare R2                ║"
  echo "╚═══════════════════════════════════════════════════════════════════╝"
  echo -e "${NC}"
}

if [[ "${1:-}" =~ ^(-h|--help)$ ]]; then
  banner
  echo "Uso: ./scripts/build-release.sh [opzioni]"
  echo ""
  echo "Opzioni:"
  echo "  -h, --help    Mostra questa guida ed esce"
  echo ""
  echo "Variabili d'ambiente supportate in .env.local o .env:"
  echo "  EXPO_PUBLIC_UPDATE_MANIFEST_URL  URL del manifest.json (es. https://r2.kurotv.app/manifest.json)"
  echo "  R2_BUCKET_NAME                   Nome del bucket R2 (default: kurotv-releases)"
  echo "  R2_PUBLIC_URL                    URL pubblico R2 (default: https://r2.kurotv.app)"
  echo "  R2_ACCOUNT_ID                    ID Account Cloudflare"
  echo "  R2_ACCESS_KEY_ID                 Access Key ID Cloudflare R2"
  echo "  R2_SECRET_ACCESS_KEY             Secret Access Key Cloudflare R2"
  echo "  R2_ENDPOINT_URL                  Endpoint S3 R2 (https://<ACCOUNT_ID>.r2.cloudflarestorage.com)"
  echo ""
  exit 0
fi

banner

# ------------------------------------------------------------------------------
# 1. Prerequisite Checks
# ------------------------------------------------------------------------------
log_info "Verifica dei prerequisiti di sistema..."

MISSING_PREREQS=0

check_cmd() {
  if ! command -v "$1" &> /dev/null; then
    log_error "Comando mancante: $1 ($2)"
    MISSING_PREREQS=1
  fi
}

check_cmd "git" "Necessario per il versioning del repository"
check_cmd "node" "Node.js runtime"
check_cmd "npm" "Node Package Manager"
check_cmd "gh" "GitHub CLI (necessario per creare le GitHub Releases)"
check_cmd "java" "Java Development Kit (JDK 17+ richiesto da Android Gradle)"

# Check R2 CLI tool (wrangler, npx wrangler, or aws-cli)
R2_TOOL=""
if command -v wrangler &> /dev/null; then
  R2_TOOL="wrangler"
  log_success "Rilevato Cloudflare Wrangler CLI per R2."
elif command -v aws &> /dev/null; then
  R2_TOOL="aws"
  log_success "Rilevato AWS CLI per storage R2 S3-compatibile."
elif npx --yes wrangler --version &> /dev/null; then
  R2_TOOL="npx wrangler"
  log_success "Rilevato npx wrangler per storage R2."
else
  log_warn "Nessun client R2 (wrangler o aws-cli) rilevato nel PATH."
  log_warn "Puoi installare wrangler con: npm install -g wrangler"
  log_warn "Oppure aws-cli con il gestore pacchetti del tuo sistema."
fi

if [ "$MISSING_PREREQS" -ne 0 ]; then
  log_error "Prerequisiti mancanti. Risolvi le dipendenze sopra indicate e riprova."
  exit 1
fi

# Verify gh authentication
if ! gh auth status &> /dev/null; then
  log_warn "GitHub CLI ('gh') non risulta autenticato."
  log_warn "Esegui 'gh auth login' prima di pubblicare la release su GitHub."
fi

# ------------------------------------------------------------------------------
# 2. Load Environment Variables
# ------------------------------------------------------------------------------
log_info "Caricamento variabili d'ambiente..."

if [ -f "${ROOT_DIR}/.env.local" ]; then
  log_info "Caricamento credenziali da .env.local"
  # shellcheck source=/dev/null
  set -a
  source "${ROOT_DIR}/.env.local"
  set +a
elif [ -f "${ROOT_DIR}/.env" ]; then
  log_info "Caricamento credenziali da .env"
  # shellcheck source=/dev/null
  set -a
  source "${ROOT_DIR}/.env"
  set +a
else
  log_warn "Nessun file .env.local o .env trovato. Creane uno basandoti su .env.example."
fi

R2_BUCKET_NAME="${R2_BUCKET_NAME:-kurotv-releases}"
R2_PUBLIC_URL="${R2_PUBLIC_URL:-https://r2.kurotv.app}"

log_info "Bucket R2 configurato: ${R2_BUCKET_NAME}"
log_info "URL pubblico R2: ${R2_PUBLIC_URL}"

# ------------------------------------------------------------------------------
# 3. Determine Current & Next Version
# ------------------------------------------------------------------------------
CURRENT_VERSION=$(node -p "require('./package.json').version || '1.0.0'")
CURRENT_VERSION_CODE=$(node -p "try { require('./app.json').expo.android.versionCode || 1 } catch { 1 }")

log_info "Versione corrente: ${BOLD}v${CURRENT_VERSION}${NC} (Build ${CURRENT_VERSION_CODE})"

# SemVer calculation: parse numbers safely via node (handles pre-releases and metadata without bash arithmetic error)
SEMVER_PARTS=$(node -e "
  const v = '${CURRENT_VERSION}'.replace(/^[vV]/, '');
  const [main] = v.split('-');
  const [maj, min, pat] = (main || '1.0.0').split('.').map(n => parseInt(n, 10) || 0);
  console.log([maj, min, pat].join(' '));
")
read -r MAJOR MINOR PATCH <<< "${SEMVER_PARTS}"

NEXT_PATCH="${MAJOR}.${MINOR}.$((PATCH + 1))"
NEXT_MINOR="${MAJOR}.$((MINOR + 1)).0"
NEXT_MAJOR="$((MAJOR + 1)).0.0"

echo ""
echo -e "${BOLD}Seleziona il tipo di incremento SemVer:${NC}"
echo "  1) Patch (v${NEXT_PATCH})      - Bugfix e piccole ottimizzazioni"
echo "  2) Minor (v${NEXT_MINOR})      - Nuove funzionalità o scraper update"
echo "  3) Major (v${NEXT_MAJOR})      - Cambiamenti architetturali rilevanti"
echo "  4) Personalizzata              - Specifica manualmente la versione"
echo ""

VERSION_CHOICE="1"
read -rp "Scelta [1-4] (default: 1): " VERSION_CHOICE || true
VERSION_CHOICE="${VERSION_CHOICE:-1}"

NEW_VERSION=""
case "${VERSION_CHOICE}" in
  1) NEW_VERSION="${NEXT_PATCH}" ;;
  2) NEW_VERSION="${NEXT_MINOR}" ;;
  3) NEW_VERSION="${NEXT_MAJOR}" ;;
  4)
    read -rp "Digita la nuova versione (es. 1.2.0): " NEW_VERSION || true
    if [[ ! "${NEW_VERSION}" =~ ^[0-9]+\.[0-9]+\.[0-9]+ ]]; then
      log_error "Formato versione non valido. Usa la notazione SemVer X.Y.Z"
      exit 1
    fi
    ;;
  *)
    log_error "Scelta non valida."
    exit 1
    ;;
esac

NEW_VERSION_CODE=$((CURRENT_VERSION_CODE + 1))
log_success "Prossima release: v${NEW_VERSION} (versionCode: ${NEW_VERSION_CODE})"

# ------------------------------------------------------------------------------
# 4. Propose & Interactively Edit Changelog / Release Notes
# ------------------------------------------------------------------------------
log_info "Generazione proposta note di rilascio..."

LAST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
RECENT_COMMITS=""
if [ -n "${LAST_TAG}" ]; then
  RECENT_COMMITS=$(git log "${LAST_TAG}"..HEAD --pretty=format:"- %s" 2>/dev/null || echo "")
else
  RECENT_COMMITS=$(git log -n 10 --pretty=format:"- %s" 2>/dev/null || echo "")
fi

if [ -z "${RECENT_COMMITS}" ]; then
  RECENT_COMMITS="- Aggiornamento e miglioramenti prestazionali per KuroTV Android TV."
fi

RELEASE_DATE=$(date "+%Y-%m-%d")
ISO_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

TMP_NOTES=$(mktemp)
trap 'rm -f "${TMP_NOTES}"' EXIT

cat <<EOF > "${TMP_NOTES}"
## [${NEW_VERSION}] - ${RELEASE_DATE}

${RECENT_COMMITS}

### Dettagli Tecnici
- Ottimizzato per Android TV / Leanback launcher
- Supporto flussi multi-bitrate HLS ed ExoPlayer
EOF

EDITOR_TO_USE="${EDITOR:-nano}"
if ! command -v "${EDITOR_TO_USE}" &> /dev/null; then
  EDITOR_TO_USE="vi"
fi

if [ -t 0 ]; then
  echo ""
  echo -e "${YELLOW}Verrà aperto l'editor (${EDITOR_TO_USE}) per rivedere e perfezionare le note di rilascio.${NC}"
  read -rp "Premi INVIO per procedere..." _dummy || true
  "${EDITOR_TO_USE}" "${TMP_NOTES}"
else
  log_info "Ambiente non-interattivo: mantenuta proposta generata per le note di rilascio."
fi

RELEASE_NOTES=$(cat "${TMP_NOTES}")
if [ -z "${RELEASE_NOTES// /}" ]; then
  RELEASE_NOTES="## [${NEW_VERSION}] - ${RELEASE_DATE}\n\n- KuroTV v${NEW_VERSION} release"
fi

# Update CHANGELOG.md cleanly preserving preamble
CHANGELOG_FILE="${ROOT_DIR}/CHANGELOG.md"
if [ ! -f "${CHANGELOG_FILE}" ]; then
  cat <<EOF > "${CHANGELOG_FILE}"
# Changelog

Tutte le modifiche degne di nota a questo progetto saranno documentate in questo file.

Il formato è basato su [Keep a Changelog](https://keepachangelog.com/it/1.0.0/)
e questo progetto aderisce al [Semantic Versioning](https://semver.org/lang/it/).
EOF
fi

node -e "
  const fs = require('fs');
  const changelogPath = '${CHANGELOG_FILE}';
  const notes = fs.readFileSync('${TMP_NOTES}', 'utf8').trim();
  const content = fs.readFileSync(changelogPath, 'utf8');

  // Insert before the first version header (## [) to keep preamble intact
  const match = content.match(/\n##\s+\[/);
  let updated;
  if (match && typeof match.index === 'number') {
    updated = content.slice(0, match.index) + '\n\n' + notes + '\n' + content.slice(match.index);
  } else {
    updated = content.trimEnd() + '\n\n' + notes + '\n';
  }
  fs.writeFileSync(changelogPath, updated);
"

log_success "File CHANGELOG.md aggiornato."

# ------------------------------------------------------------------------------
# 5. Version Bump in package.json & app.json
# ------------------------------------------------------------------------------
log_info "Aggiornamento versione in package.json, package-lock.json e app.json..."

# package.json
node -e "
  const fs = require('fs');
  const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
  pkg.version = '${NEW_VERSION}';
  fs.writeFileSync('./package.json', JSON.stringify(pkg, null, 2) + '\n');
"

# package-lock.json (if present)
if [ -f "./package-lock.json" ]; then
  node -e "
    const fs = require('fs');
    const lock = JSON.parse(fs.readFileSync('./package-lock.json', 'utf8'));
    lock.version = '${NEW_VERSION}';
    if (lock.packages && lock.packages['']) {
      lock.packages[''].version = '${NEW_VERSION}';
    }
    fs.writeFileSync('./package-lock.json', JSON.stringify(lock, null, 2) + '\n');
  "
fi

# app.json
node -e "
  const fs = require('fs');
  const app = JSON.parse(fs.readFileSync('./app.json', 'utf8'));
  app.expo.version = '${NEW_VERSION}';
  if (!app.expo.android) app.expo.android = {};
  app.expo.android.versionCode = ${NEW_VERSION_CODE};
  fs.writeFileSync('./app.json', JSON.stringify(app, null, 2) + '\n');
"

log_success "Version bump completato (v${NEW_VERSION}, build ${NEW_VERSION_CODE})."

# ------------------------------------------------------------------------------
# 6. Android Release APK Compilation
# ------------------------------------------------------------------------------
echo ""
log_info "Inizio compilazione Android Release APK..."

if [ ! -d "${ROOT_DIR}/android" ]; then
  log_info "Directory android non presente. Esecuzione 'npx expo prebuild --platform android --no-install'..."
  npx expo prebuild --platform android --no-install
fi

# Ensure permanent release keystore is copied into android/app
if [ -f "${ROOT_DIR}/credentials/kurotv-release.keystore" ]; then
  mkdir -p "${ROOT_DIR}/android/app"
  cp -f "${ROOT_DIR}/credentials/kurotv-release.keystore" "${ROOT_DIR}/android/app/release.keystore"
  log_info "Release keystore permanente sincronizzata in android/app/release.keystore."
fi

cd "${ROOT_DIR}/android"
chmod +x ./gradlew 2>/dev/null || true
log_info "Esecuzione Gradle assembleRelease..."
./gradlew assembleRelease --no-daemon
cd "${ROOT_DIR}"

APK_OUTPUT_DIR="${ROOT_DIR}/android/app/build/outputs/apk/release"
APK_PATH="${APK_OUTPUT_DIR}/app-release.apk"

if [ ! -f "${APK_PATH}" ]; then
  # Try finding any release APK in the directory
  FOUND_APK=$(find "${APK_OUTPUT_DIR}" -name "*.apk" 2>/dev/null | head -n 1 || echo "")
  if [ -n "${FOUND_APK}" ]; then
    APK_PATH="${FOUND_APK}"
  else
    log_error "Nessun file APK di release trovato in ${APK_OUTPUT_DIR}!"
    exit 1
  fi
fi

log_success "APK compilato con successo: ${APK_PATH}"
APK_SIZE=$(du -h "${APK_PATH}" | awk '{print $1}')
log_info "Dimensione APK: ${APK_SIZE}"

# Compute SHA256
APK_SHA256=$(sha256sum "${APK_PATH}" | awk '{print $1}')
log_info "SHA256 Checksum: ${APK_SHA256}"

# ------------------------------------------------------------------------------
# 7. Generate Cloudflare R2 manifest.json
# ------------------------------------------------------------------------------
log_info "Generazione manifest.json per Cloudflare R2..."

MANIFEST_FILE="${ROOT_DIR}/dist/manifest.json"
mkdir -p "${ROOT_DIR}/dist"

node -e "
  const fs = require('fs');
  const notes = fs.readFileSync('${TMP_NOTES}', 'utf8').trim();
  const manifest = {
    version: '${NEW_VERSION}',
    versionCode: ${NEW_VERSION_CODE},
    apkUrl: '${R2_PUBLIC_URL}/latest.apk',
    releaseNotes: notes,
    sha256: '${APK_SHA256}',
    mandatory: false,
    publishedAt: '${ISO_DATE}'
  };
  fs.writeFileSync('${MANIFEST_FILE}', JSON.stringify(manifest, null, 2) + '\n');
"

log_success "Manifest generato in: ${MANIFEST_FILE}"
cat "${MANIFEST_FILE}"

# ------------------------------------------------------------------------------
# 8. Upload to Cloudflare R2 (Always and Only latest.apk & manifest.json)
# ------------------------------------------------------------------------------
echo ""
log_info "Caricamento su Cloudflare R2 (sovrascrittura 'latest.apk' e 'manifest.json')..."

if [ -f "${ROOT_DIR}/scripts/upload-r2.mjs" ] && [ -n "${R2_ACCESS_KEY_ID:-}" ] && [ -n "${R2_SECRET_ACCESS_KEY:-}" ]; then
  log_info "Caricamento diretto tramite Node.js S3 Client..."
  node "${ROOT_DIR}/scripts/upload-r2.mjs" "${R2_BUCKET_NAME}" "latest.apk" "${APK_PATH}" "application/vnd.android.package-archive"
  node "${ROOT_DIR}/scripts/upload-r2.mjs" "${R2_BUCKET_NAME}" "manifest.json" "${MANIFEST_FILE}" "application/json"
  log_success "File caricati su R2 con successo!"
elif [ "${R2_TOOL}" = "wrangler" ] || [ "${R2_TOOL}" = "npx wrangler" ]; then
  log_info "Caricamento tramite Cloudflare Wrangler (${R2_TOOL})..."
  npx wrangler r2 object put "${R2_BUCKET_NAME}/latest.apk" --file="${APK_PATH}" --content-type="application/vnd.android.package-archive"
  npx wrangler r2 object put "${R2_BUCKET_NAME}/manifest.json" --file="${MANIFEST_FILE}" --content-type="application/json"
  log_success "File caricati su R2 con Wrangler!"
elif [ "${R2_TOOL}" = "aws" ] && command -v aws >/dev/null 2>&1 && [ -n "${R2_ENDPOINT_URL:-}" ]; then
  log_info "Caricamento tramite AWS CLI S3 endpoint..."
  AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}" \
  AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID:-}" \
  AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY:-}" \
  aws s3 cp "${APK_PATH}" "s3://${R2_BUCKET_NAME}/latest.apk" \
    --endpoint-url "${R2_ENDPOINT_URL}" \
    --content-type "application/vnd.android.package-archive"

  AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}" \
  AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID:-}" \
  AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY:-}" \
  aws s3 cp "${MANIFEST_FILE}" "s3://${R2_BUCKET_NAME}/manifest.json" \
    --endpoint-url "${R2_ENDPOINT_URL}" \
    --content-type "application/json"
  log_success "File caricati su R2 con AWS CLI!"
else
  log_warn "Caricamento R2 automatico ignorato (tool non configurato o credenziali assenti)."
  log_warn "Puoi caricare manualmente i seguenti file sul bucket '${R2_BUCKET_NAME}':"
  log_warn "  1. ${APK_PATH}  ==>  latest.apk"
  log_warn "  2. ${MANIFEST_FILE} ==>  manifest.json"
fi

# ------------------------------------------------------------------------------
# 9. Git Commit, Tag & Push
# ------------------------------------------------------------------------------
echo ""
log_info "Creazione commit e tag Git..."

git add package.json app.json CHANGELOG.md
if [ -f "./package-lock.json" ]; then
  git add package-lock.json
fi

git commit -m "chore(release): v${NEW_VERSION} [build ${NEW_VERSION_CODE}]"
git tag -a "v${NEW_VERSION}" -m "Release v${NEW_VERSION}"

log_success "Commit e tag v${NEW_VERSION} creati."

PUSH_CONFIRM="n"
read -rp "Desideri effettuare il push del commit e del tag su GitHub? [y/N]: " PUSH_CONFIRM || true
if [[ "${PUSH_CONFIRM}" =~ ^[Yy]$ ]]; then
  git push origin HEAD --follow-tags
  log_success "Push completato con successo."
else
  log_info "Push ignorato. Ricorda di eseguire 'git push origin HEAD --follow-tags'."
fi

# ------------------------------------------------------------------------------
# 10. Create GitHub Release
# ------------------------------------------------------------------------------
GH_CONFIRM="n"
read -rp "Desideri creare la GitHub Release con l'APK allegato? [y/N]: " GH_CONFIRM || true
if [[ "${GH_CONFIRM}" =~ ^[Yy]$ ]]; then
  log_info "Creazione GitHub Release tramite 'gh'..."
  gh release create "v${NEW_VERSION}" "${APK_PATH}" \
    --title "KuroTV v${NEW_VERSION}" \
    --notes-file "${TMP_NOTES}"
  log_success "GitHub Release pubblicata con successo!"
else
  log_info "Creazione GitHub Release ignorata."
fi

echo ""
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}${BOLD} Release v${NEW_VERSION} (Build ${NEW_VERSION_CODE}) completata con successo! ${NC}"
echo -e "${GREEN}${BOLD}═══════════════════════════════════════════════════════════════════${NC}"
echo ""
echo "Riepilogo:"
echo " - APK: ${APK_PATH} (${APK_SIZE})"
echo " - SHA256: ${APK_SHA256}"
echo " - R2 Manifest: ${R2_PUBLIC_URL}/manifest.json"
echo " - R2 APK: ${R2_PUBLIC_URL}/latest.apk"
echo ""
