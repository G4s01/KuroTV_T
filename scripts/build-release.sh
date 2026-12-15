#!/usr/bin/env bash
# ==============================================================================
# KuroTV - Automated Release & Cloudflare R2 OTA Pipeline
# ==============================================================================
set -euo pipefail

# ANSI Colors & Styles
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
PURPLE='\033[0;35m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

log_info()    { echo -e "  ${CYAN}▸${NC} $1"; }
log_success() { echo -e "  ${GREEN}✓${NC} $1"; }
log_warn()    { echo -e "  ${YELLOW}!${NC} $1"; }
log_error()   { echo -e "  ${RED}✗${NC} $1" >&2; }

step() {
  echo ""
  echo -e "${PURPLE}${BOLD}[$1]${NC} ${BOLD}$2${NC}"
  echo -e "${DIM}────────────────────────────────────────────────────────────────────${NC}"
}

banner() {
  echo -e "${PURPLE}${BOLD}"
  echo "  ╔═══════════════════════════════════════════════════════════════╗"
  echo "  ║              KuroTV Android TV — Release & OTA                ║"
  echo "  ╚═══════════════════════════════════════════════════════════════╝"
  echo -e "${NC}"
}

SKIP_BUILD=0
while [ $# -gt 0 ]; do
  case "$1" in
    --skip-build|--no-build)
      SKIP_BUILD=1
      shift
      ;;
    -h|--help)
      banner
      echo "  Uso: ./scripts/build-release.sh [--skip-build] [-h|--help]"
      echo ""
      echo "  Opzioni:"
      echo "    --skip-build, --no-build   Salta prebuild/Gradle e riutilizza gli APK esistenti"
      echo "    -h, --help                 Mostra questa guida ed esce"
      echo ""
      echo "  Variabili d'ambiente (.env.local o .env):"
      echo "    R2_PRIVATE_BUCKET_NAME      Bucket R2 privato (default: kuro-tv)"
      echo "    OTA_WORKER_URL              URL Worker OTA (default: https://kuro-tv.g4s01.workers.dev)"
      echo "    OTA_SECRET_TOKEN            Token segreto OTA"
      echo "    R2_ACCOUNT_ID               Account ID Cloudflare"
      echo "    R2_ACCESS_KEY_ID            Access Key ID R2"
      echo "    R2_SECRET_ACCESS_KEY        Secret Access Key R2"
      echo "    R2_ENDPOINT_URL             Endpoint S3 R2"
      echo "    R2_BACKUP_BUCKET_NAME       Bucket R2 per backup credenziali"
      echo "    R2_BACKUP_PREFIX            Prefisso R2 per backup segreti TV (default: tv/secure-backups)"
      echo "    BACKUP_ENCRYPTION_PASSPHRASE Passphrase AES-256 per backup"
      echo ""
      exit 0
      ;;
    *)
      log_error "Opzione non riconosciuta: $1 (usa --help)"
      exit 1
      ;;
  esac
done

banner

# ------------------------------------------------------------------------------
# 1. Prerequisiti & Ambiente
# ------------------------------------------------------------------------------
step "1/6" "Prerequisiti & Ambiente"

MISSING_PREREQS=0
REQUIRED_CMDS=(git node npm gh)
[ "${SKIP_BUILD}" -eq 0 ] && REQUIRED_CMDS+=(java)
for cmd in "${REQUIRED_CMDS[@]}"; do
  if ! command -v "${cmd}" &> /dev/null; then
    log_error "Comando mancante: ${cmd}"
    MISSING_PREREQS=1
  fi
done
[ "${MISSING_PREREQS}" -ne 0 ] && exit 1

if ! gh auth status &> /dev/null; then
  log_warn "GitHub CLI ('gh') non autenticato (esegui 'gh auth login' per pubblicare)."
fi

if [ -f "${ROOT_DIR}/.env.local" ]; then
  set -a; source "${ROOT_DIR}/.env.local"; set +a
  ENV_SOURCE=".env.local"
elif [ -f "${ROOT_DIR}/.env" ]; then
  set -a; source "${ROOT_DIR}/.env"; set +a
  ENV_SOURCE=".env"
else
  ENV_SOURCE="nessuno"
  log_warn "Nessun file .env.local o .env trovato."
fi

R2_PRIVATE_BUCKET_NAME="${R2_PRIVATE_BUCKET_NAME:-kuro-tv}"
OTA_WORKER_URL="${OTA_WORKER_URL:-https://kuro-tv.g4s01.workers.dev}"
OTA_SECRET_TOKEN="${OTA_SECRET_TOKEN:-${KURO_TV_SECRET_TOKEN:-}}"
OTA_WORKER_BASE="${OTA_WORKER_URL%/}"

log_success "Ambiente pronto ${DIM}(env: ${ENV_SOURCE} · bucket: ${R2_PRIVATE_BUCKET_NAME} · worker: ${OTA_WORKER_BASE})${NC}"

# ------------------------------------------------------------------------------
# 2. Versione & Changelog
# ------------------------------------------------------------------------------
step "2/6" "Versione & Changelog"

CURRENT_VERSION=$(node -p "try { require('./app.json').expo.version || require('./package.json').version || '1.0.0' } catch { '1.0.0' }")
CURRENT_VERSION_CODE=$(node -p "try { require('./app.json').expo.android.versionCode || 1 } catch { 1 }")

SEMVER_PARTS=$(node -e "
  const v = '${CURRENT_VERSION}'.replace(/^[vV]/, '');
  const [main] = v.split('-');
  const [maj, min, pat] = (main || '1.0.0').split('.').map(n => parseInt(n, 10) || 0);
  console.log([maj, min, pat].join(' '));
")
read -r MAJOR MINOR PATCH <<< "${SEMVER_PARTS}"

NEXT_BUILD=$((CURRENT_VERSION_CODE + 1))
NEXT_PATCH="${MAJOR}.${MINOR}.$((PATCH + 1))"
NEXT_MINOR="${MAJOR}.$((MINOR + 1)).0"

echo -e "  Corrente: ${BOLD}v${CURRENT_VERSION}${NC} ${DIM}(build ${CURRENT_VERSION_CODE})${NC}"
echo ""
if [ "${SKIP_BUILD}" -eq 1 ]; then
  echo -e "  ${CYAN}${BOLD}0)${NC} ${BOLD}Mantieni versione e build${NC}  →  v${CURRENT_VERSION} (build ${CURRENT_VERSION_CODE}) ${CYAN}[Default --skip-build]${NC}"
  echo -e "  ${DIM}1)${NC} Mantieni versione, +1 build  →  v${CURRENT_VERSION} ${DIM}(build ${NEXT_BUILD})${NC}"
else
  echo -e "  ${DIM}0)${NC} Mantieni versione e build  →  v${CURRENT_VERSION} ${DIM}(build ${CURRENT_VERSION_CODE})${NC}"
  echo -e "  ${CYAN}${BOLD}1)${NC} ${BOLD}Mantieni versione, +1 build${NC}  →  v${CURRENT_VERSION} (build ${NEXT_BUILD}) ${CYAN}[Default]${NC}"
fi
echo -e "  ${DIM}2)${NC} Patch (+0.0.1)             →  v${NEXT_PATCH} ${DIM}(build ${NEXT_BUILD})${NC}"
echo -e "  ${DIM}3)${NC} Minor (+0.1.0)             →  v${NEXT_MINOR} ${DIM}(build ${NEXT_BUILD})${NC}"
echo -e "  ${DIM}Oppure digita una versione manuale (es. 1.2.0)${NC}"
echo ""

NEW_VERSION=""
NEW_VERSION_CODE=""
while true; do
  if [ "${SKIP_BUILD}" -eq 1 ]; then
    read -rp "  Scelta [INVIO=0 / 1 / 2 / 3 / versione]: " VERSION_INPUT || true
  else
    read -rp "  Scelta [INVIO=1 / 0 / 2 / 3 / versione]: " VERSION_INPUT || true
  fi
  VERSION_INPUT="$(echo -e "${VERSION_INPUT:-}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

  if [ -z "${VERSION_INPUT}" ]; then
    if [ "${SKIP_BUILD}" -eq 1 ]; then
      NEW_VERSION="${CURRENT_VERSION}"
      NEW_VERSION_CODE="${CURRENT_VERSION_CODE}"
    else
      NEW_VERSION="${CURRENT_VERSION}"
      NEW_VERSION_CODE="${NEXT_BUILD}"
    fi
    break
  elif [ "${VERSION_INPUT}" = "0" ]; then
    NEW_VERSION="${CURRENT_VERSION}"
    NEW_VERSION_CODE="${CURRENT_VERSION_CODE}"
    break
  elif [ "${VERSION_INPUT}" = "1" ]; then
    NEW_VERSION="${CURRENT_VERSION}"
    NEW_VERSION_CODE="${NEXT_BUILD}"
    break
  elif [ "${VERSION_INPUT}" = "2" ]; then
    NEW_VERSION="${NEXT_PATCH}"
    NEW_VERSION_CODE="${NEXT_BUILD}"
    break
  elif [ "${VERSION_INPUT}" = "3" ]; then
    NEW_VERSION="${NEXT_MINOR}"
    NEW_VERSION_CODE="${NEXT_BUILD}"
    break
  else
    CLEAN_VERSION="${VERSION_INPUT#v}"
    if [[ "${CLEAN_VERSION}" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
      NEW_VERSION="${CLEAN_VERSION}"
      NEW_VERSION_CODE="${NEXT_BUILD}"
      break
    else
      log_error "Versione '${VERSION_INPUT}' non valida. Usa SemVer X.Y.Z o scegli 0-3."
    fi
  fi
done

log_success "Target: ${BOLD}v${NEW_VERSION}${NC} (build ${NEW_VERSION_CODE})"

# Release notes
LAST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
if [ -n "${LAST_TAG}" ]; then
  RECENT_COMMITS=$(git log "${LAST_TAG}"..HEAD --pretty=format:"- %s" 2>/dev/null || echo "")
else
  RECENT_COMMITS=$(git log -n 10 --pretty=format:"- %s" 2>/dev/null || echo "")
fi
[ -z "${RECENT_COMMITS}" ] && RECENT_COMMITS="- Aggiornamento e miglioramenti prestazionali per KuroTV Android TV."

RELEASE_DATE=$(date "+%Y-%m-%d")
ISO_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
TMP_NOTES=$(mktemp)
trap 'rm -f "${TMP_NOTES}"' EXIT

echo ""
echo -e "  Note di rilascio: ${DIM}[INVIO] solo data · [n] editor · [<testo>] inline${NC}"
read -rp "  Note: " NOTES_INPUT || true
NOTES_TRIMMED="$(echo -e "${NOTES_INPUT:-}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

if [ -z "${NOTES_TRIMMED}" ]; then
  echo "## [${NEW_VERSION}] - ${RELEASE_DATE}" > "${TMP_NOTES}"
elif [[ "${NOTES_TRIMMED}" =~ ^[nN]$ ]]; then
  cat <<EOF > "${TMP_NOTES}"
## [${NEW_VERSION}] - ${RELEASE_DATE}

${RECENT_COMMITS}
EOF
  EDITOR_TO_USE="${EDITOR:-nano}"
  command -v "${EDITOR_TO_USE}" &> /dev/null || EDITOR_TO_USE="vi"
  "${EDITOR_TO_USE}" "${TMP_NOTES}"
else
  cat <<EOF > "${TMP_NOTES}"
## [${NEW_VERSION}] - ${RELEASE_DATE}

${NOTES_INPUT}
EOF
fi

RELEASE_NOTES=$(cat "${TMP_NOTES}")
[ -z "${RELEASE_NOTES// /}" ] && echo "## [${NEW_VERSION}] - ${RELEASE_DATE}" > "${TMP_NOTES}"

CHANGELOG_FILE="${ROOT_DIR}/CHANGELOG.md"
if [ ! -f "${CHANGELOG_FILE}" ]; then
  cat <<EOF > "${CHANGELOG_FILE}"
# Changelog

Tutte le modifiche degne di nota a questo progetto saranno documentate in questo file.
EOF
fi

node -e '
  const fs = require("fs");
  const changelogPath = process.argv[1];
  const notes = fs.readFileSync(process.argv[2], "utf8").trim();
  const newVersion = process.argv[3];
  let content = fs.readFileSync(changelogPath, "utf8");

  const versionEscaped = newVersion.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const versionRegex = new RegExp("(?:^|\\n)##\\s+\\[" + versionEscaped + "\\](?:[\\s\\S]*?)(?=\\n##\\s+\\[|$)");

  if (versionRegex.test(content)) {
    content = content.replace(versionRegex, "\n\n" + notes + "\n");
  } else {
    const match = content.match(/\n##\s+\[/);
    if (match && typeof match.index === "number") {
      content = content.slice(0, match.index) + "\n\n" + notes + "\n\n" + content.slice(match.index + 1);
    } else {
      content = content.trimEnd() + "\n\n" + notes + "\n";
    }
  }
  content = content.replace(/\n{3,}/g, "\n\n").trim() + "\n";
  fs.writeFileSync(changelogPath, content);
' "${CHANGELOG_FILE}" "${TMP_NOTES}" "${NEW_VERSION}"

# Bump package.json, package-lock.json, app.json
node -e "
  const fs = require('fs');
  const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
  pkg.version = '${NEW_VERSION}';
  fs.writeFileSync('./package.json', JSON.stringify(pkg, null, 2) + '\n');

  if (fs.existsSync('./package-lock.json')) {
    const lock = JSON.parse(fs.readFileSync('./package-lock.json', 'utf8'));
    lock.version = '${NEW_VERSION}';
    if (lock.packages && lock.packages['']) lock.packages[''].version = '${NEW_VERSION}';
    fs.writeFileSync('./package-lock.json', JSON.stringify(lock, null, 2) + '\n');
  }

  const app = JSON.parse(fs.readFileSync('./app.json', 'utf8'));
  app.expo.version = '${NEW_VERSION}';
  if (!app.expo.android) app.expo.android = {};
  app.expo.android.versionCode = ${NEW_VERSION_CODE};
  fs.writeFileSync('./app.json', JSON.stringify(app, null, 2) + '\n');
"

log_success "Aggiornati app.json, package.json e CHANGELOG.md"

# ------------------------------------------------------------------------------
# 3. Build Android Release (solo APK per architettura)
# ------------------------------------------------------------------------------
step "3/6" "Build Android Release"

APP_JSON_VERSION=$(node -p "try { require('./app.json').expo.version } catch { '' }")
APP_JSON_VERSION_CODE=$(node -p "try { require('./app.json').expo.android.versionCode } catch { '' }")
if [ -z "${APP_JSON_VERSION}" ] || [ -z "${APP_JSON_VERSION_CODE}" ]; then
  log_error "Impossibile leggere version / versionCode da app.json"
  exit 1
fi

APK_OUTPUT_DIR="${ROOT_DIR}/android/app/build/outputs/apk/release"

if [ "${SKIP_BUILD}" -eq 1 ]; then
  log_info "Compilazione saltata (--skip-build), riutilizzo APK esistenti..."
else
  if [ ! -d "${ROOT_DIR}/android" ]; then
    log_info "Esecuzione expo prebuild..."
    npx expo prebuild --platform android --no-install
  else
    AUTOLINKING_JSON="${ROOT_DIR}/android/build/generated/autolinking/autolinking.json"
    if [ -f "${AUTOLINKING_JSON}" ]; then
      CACHED_ROOT=$(node -p "try { JSON.parse(require('fs').readFileSync('${AUTOLINKING_JSON}', 'utf8')).root || '' } catch { '' }")
      if [ -n "${CACHED_ROOT}" ] && [ "${CACHED_ROOT}" != "${ROOT_DIR}" ]; then
        log_warn "Cache Gradle obsoleta rilevata, pulizia in corso..."
        rm -rf "${ROOT_DIR}/android/build" "${ROOT_DIR}/android/app/build" "${ROOT_DIR}/android/app/.cxx" "${ROOT_DIR}/android/.gradle"
      fi
    fi
    log_info "Sincronizzazione progetto Android (prebuild --no-clean)..."
    npx expo prebuild --platform android --no-clean --no-install
  fi

  # Align build.gradle versionCode/versionName
  node -e "
    const fs = require('fs');
    const gradlePath = '${ROOT_DIR}/android/app/build.gradle';
    if (fs.existsSync(gradlePath)) {
      let content = fs.readFileSync(gradlePath, 'utf8');
      content = content.replace(/versionCode\s+\d+/, 'versionCode ${APP_JSON_VERSION_CODE}');
      content = content.replace(/versionName\s+[\"'][^\"']+[\"']/, 'versionName \"${APP_JSON_VERSION}\"');
      fs.writeFileSync(gradlePath, content);
    }
  "

  if [ -f "${ROOT_DIR}/credentials/kurotv-release.keystore" ]; then
    mkdir -p "${ROOT_DIR}/android/app"
    cp -f "${ROOT_DIR}/credentials/kurotv-release.keystore" "${ROOT_DIR}/android/app/release.keystore"
  fi

  rm -f "${APK_OUTPUT_DIR}"/*.apk "${APK_OUTPUT_DIR}/output-metadata.json"

  log_info "Compilazione Gradle assembleRelease..."
  cd "${ROOT_DIR}/android"
  chmod +x ./gradlew 2>/dev/null || true
  ./gradlew assembleRelease \
    -PversionCode="${APP_JSON_VERSION_CODE}" \
    -PversionName="${APP_JSON_VERSION}" \
    --no-daemon
  cd "${ROOT_DIR}"
fi

# Collect architecture split APKs (no universal APK)
SUPPORTED_ABIS=("arm64-v8a" "armeabi-v7a" "x86_64")
FOUND_ABIS=()
declare -A APK_PATHS APK_SIZES_HUMAN APK_SIZES_BYTES APK_SHA256S

for abi in "${SUPPORTED_ABIS[@]}"; do
  candidate="${APK_OUTPUT_DIR}/app-${abi}-release.apk"
  if [ -f "${candidate}" ]; then
    FOUND_ABIS+=("${abi}")
    APK_PATHS["${abi}"]="${candidate}"
    APK_SIZES_HUMAN["${abi}"]="$(du -h "${candidate}" | awk '{print $1}')"
    APK_SIZES_BYTES["${abi}"]="$(node -e "console.log(require('fs').statSync('${candidate}').size)")"
    APK_SHA256S["${abi}"]="$(sha256sum "${candidate}" | awk '{print $1}')"
    log_success "${abi}: ${APK_SIZES_HUMAN[${abi}]} ${DIM}(sha256: ${APK_SHA256S[${abi}]:0:12}…)${NC}"
  fi
done

if [ "${#FOUND_ABIS[@]}" -eq 0 ]; then
  log_error "Nessun APK per architettura trovato in ${APK_OUTPUT_DIR}!"
  log_error "Attesi: app-arm64-v8a-release.apk / app-armeabi-v7a-release.apk / app-x86_64-release.apk"
  exit 1
fi

# Verify output-metadata.json & aapt badging
METADATA_JSON="${APK_OUTPUT_DIR}/output-metadata.json"
if [ -f "${METADATA_JSON}" ]; then
  if ! node -e "
    const fs = require('fs');
    const meta = JSON.parse(fs.readFileSync('${METADATA_JSON}', 'utf8'));
    const elements = meta.elements || [];
    if (elements.length === 0) process.exit(1);
    for (const el of elements) {
      if (String(el.versionCode) !== '${APP_JSON_VERSION_CODE}' || el.versionName !== '${APP_JSON_VERSION}') process.exit(1);
    }
  " 2>/dev/null; then
    log_error "Discrepanza metadati in output-metadata.json (atteso v${APP_JSON_VERSION}, build ${APP_JSON_VERSION_CODE})."
    exit 1
  fi
fi

AAPT_CMD=""
if command -v aapt &>/dev/null; then
  AAPT_CMD="aapt"
elif [ -n "${ANDROID_HOME:-}" ] && [ -d "${ANDROID_HOME}/build-tools" ]; then
  AAPT_CMD=$(find "${ANDROID_HOME}/build-tools" -name "aapt" -type f 2>/dev/null | sort -V | tail -n 1 || echo "")
elif [ -n "${ANDROID_SDK_ROOT:-}" ] && [ -d "${ANDROID_SDK_ROOT}/build-tools" ]; then
  AAPT_CMD=$(find "${ANDROID_SDK_ROOT}/build-tools" -name "aapt" -type f 2>/dev/null | sort -V | tail -n 1 || echo "")
fi

PRIMARY_ABI="${FOUND_ABIS[0]}"
if [ -n "${AAPT_CMD}" ] && [ -x "${AAPT_CMD}" ]; then
  AAPT_BADGING=$("${AAPT_CMD}" dump badging "${APK_PATHS[${PRIMARY_ABI}]}" 2>/dev/null | grep -E "^package:" || echo "")
  if [ -n "${AAPT_BADGING}" ]; then
    AAPT_VNAME=$(echo "${AAPT_BADGING}" | sed -n "s/.*versionName='\([^']*\)'.*/\1/p")
    AAPT_VCODE=$(echo "${AAPT_BADGING}" | sed -n "s/.*versionCode='\([^']*\)'.*/\1/p")
    if [ "${AAPT_VNAME}" != "${APP_JSON_VERSION}" ] || [ "${AAPT_VCODE}" != "${APP_JSON_VERSION_CODE}" ]; then
      log_error "Discrepanza aapt: atteso v${APP_JSON_VERSION} (${APP_JSON_VERSION_CODE}), trovato v${AAPT_VNAME} (${AAPT_VCODE})"
      exit 1
    fi
  fi
fi

log_success "Metadati APK verificati (${#FOUND_ABIS[@]} architetture)"

# ------------------------------------------------------------------------------
# 4. Generazione Manifest OTA (Worker kuro-tv)
# ------------------------------------------------------------------------------
step "4/6" "Generazione Manifest OTA"

MANIFEST_WORKER_FILE="${ROOT_DIR}/dist/manifest-worker.json"
mkdir -p "${ROOT_DIR}/dist"

# Pass architecture entries as JSON via node
APKS_JSON_ARGS=()
for abi in "${FOUND_ABIS[@]}"; do
  APKS_JSON_ARGS+=("${abi}" "${OTA_WORKER_BASE}/tv/latest-${abi}.apk" "${APK_SHA256S[${abi}]}" "${APK_SIZES_BYTES[${abi}]}")
done

node -e '
  const fs = require("fs");
  const [outPath, notesPath, version, versionCodeRaw, isoDate, primaryUrl, primarySha, ...rest] = process.argv.slice(1);
  const notes = fs.readFileSync(notesPath, "utf8").trim();
  const apks = {};
  for (let i = 0; i < rest.length; i += 4) {
    const [abi, url, sha256, size] = rest.slice(i, i + 4);
    apks[abi] = { url, sha256, size: parseInt(size, 10) };
  }
  const manifest = {
    version,
    versionCode: parseInt(versionCodeRaw, 10),
    apkUrl: primaryUrl,
    apks,
    releaseNotes: notes,
    sha256: primarySha,
    mandatory: false,
    publishedAt: isoDate,
  };
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n");
' "${MANIFEST_WORKER_FILE}" "${TMP_NOTES}" "${APP_JSON_VERSION}" "${APP_JSON_VERSION_CODE}" "${ISO_DATE}" \
  "${OTA_WORKER_BASE}/tv/latest-${PRIMARY_ABI}.apk" "${APK_SHA256S[${PRIMARY_ABI}]}" "${APKS_JSON_ARGS[@]}"

log_success "Manifest generato: ${DIM}dist/manifest-worker.json${NC}"

# ------------------------------------------------------------------------------
# 5. Git Commit, Tag & GitHub Release
# ------------------------------------------------------------------------------
step "5/6" "Git & GitHub Release"

TAG_NAME="v${APP_JSON_VERSION}"

read -rp "  Creare commit locale delle modifiche sorgente? [Y/n]: " COMMIT_CONFIRM || true
COMMIT_CONFIRM="${COMMIT_CONFIRM:-y}"

if [[ "${COMMIT_CONFIRM}" =~ ^[Yy]$ ]]; then
  git add -A

  if ! git diff --staged --quiet; then
    git commit -q -m "chore(release): v${APP_JSON_VERSION} [build ${APP_JSON_VERSION_CODE}]"
    log_success "Commit creato: chore(release): v${APP_JSON_VERSION} [build ${APP_JSON_VERSION_CODE}]"
  else
    log_info "Nessuna modifica locale da committare."
  fi

  if git rev-parse "${TAG_NAME}" >/dev/null 2>&1; then
    git tag -f -a "${TAG_NAME}" -m "Release ${TAG_NAME}"
    log_success "Tag '${TAG_NAME}' aggiornato a HEAD (data corrente)."
  else
    git tag -a "${TAG_NAME}" -m "Release ${TAG_NAME}"
    log_success "Tag '${TAG_NAME}' creato."
  fi
else
  log_info "Commit locale saltato su richiesta."
fi

echo ""
read -rp "  Pubblicare sorgente (commit/tag) e APK su GitHub? [Y/n]: " GH_CONFIRM || true
GH_CONFIRM="${GH_CONFIRM:-y}"

GH_PUBLISHED=0
if [[ "${GH_CONFIRM}" =~ ^[Yy]$ ]]; then
  if [[ "${COMMIT_CONFIRM}" =~ ^[Yy]$ ]] && [ -n "$(git status --porcelain)" ]; then
    log_info "Modifiche residue rilevate, creazione commit..."
    git add -A
    if ! git diff --staged --quiet; then
      git commit -q -m "chore(release): v${APP_JSON_VERSION} [build ${APP_JSON_VERSION_CODE}]"
      git tag -f -a "${TAG_NAME}" -m "Release ${TAG_NAME}"
    fi
  fi

  CURRENT_BRANCH=$(git branch --show-current 2>/dev/null || git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
  if [ -z "${CURRENT_BRANCH}" ] || [ "${CURRENT_BRANCH}" = "HEAD" ]; then
    CURRENT_BRANCH="main"
  fi

  log_info "Push branch '${CURRENT_BRANCH}' e tag '${TAG_NAME}' su GitHub..."
  if ! git push origin "${CURRENT_BRANCH}" --progress; then
    if ! git push origin "HEAD:${CURRENT_BRANCH}" --progress; then
      log_error "Push del branch '${CURRENT_BRANCH}' su origin fallito!"
      exit 1
    fi
  fi

  if ! git push origin "refs/tags/${TAG_NAME}:refs/tags/${TAG_NAME}" --force --progress; then
    log_error "Push del tag '${TAG_NAME}' su origin fallito!"
    exit 1
  fi

  if gh release view "${TAG_NAME}" &>/dev/null; then
    # GitHub non consente di modificare published_at su una release esistente:
    # ricreiamo la release (senza toccare il tag Git) per aggiornare la data di pubblicazione.
    if gh release delete "${TAG_NAME}" --yes &>/dev/null; then
      gh release create "${TAG_NAME}" --title "KuroTV ${TAG_NAME}" --notes-file "${TMP_NOTES}" --latest
      log_success "Release '${TAG_NAME}' ricreata con data aggiornata."
    else
      gh release edit "${TAG_NAME}" --title "KuroTV ${TAG_NAME}" --notes-file "${TMP_NOTES}" --latest
    fi
  else
    gh release create "${TAG_NAME}" --title "KuroTV ${TAG_NAME}" --notes-file "${TMP_NOTES}" --latest
  fi

  for abi in "${FOUND_ABIS[@]}"; do
    asset_name="kurotv-v${APP_JSON_VERSION}-${APP_JSON_VERSION_CODE}-${abi}.apk"
    apk_file="${APK_PATHS[${abi}]}"
    if [ -f "${ROOT_DIR}/scripts/upload-github-release.mjs" ]; then
      node "${ROOT_DIR}/scripts/upload-github-release.mjs" "${TAG_NAME}" "${apk_file}" "${asset_name}" "application/vnd.android.package-archive"
    else
      gh release upload "${TAG_NAME}" "${apk_file}#${asset_name}" --clobber
    fi
  done

  # Rimozione post-upload di eventuali vecchie build / APK obsoleti sulla release
  EXPECTED_GH_ASSETS=()
  for abi in "${FOUND_ABIS[@]}"; do
    EXPECTED_GH_ASSETS+=("kurotv-v${APP_JSON_VERSION}-${APP_JSON_VERSION_CODE}-${abi}.apk")
  done

  EXISTING_GH_ASSETS=$(gh release view "${TAG_NAME}" --json assets -q '.assets[].name' 2>/dev/null || echo "")
  while IFS= read -r old_asset; do
    [ -z "${old_asset}" ] && continue
    if [[ "${old_asset}" =~ \.apk(\.sha256)?$ ]]; then
      keep_asset=0
      for expected in "${EXPECTED_GH_ASSETS[@]}"; do
        if [ "${old_asset}" = "${expected}" ]; then
          keep_asset=1
          break
        fi
      done
      if [ "${keep_asset}" -eq 0 ]; then
        log_warn "Rimozione vecchia build dalla release '${TAG_NAME}': ${old_asset}"
        gh release delete-asset "${TAG_NAME}" "${old_asset}" --yes 2>/dev/null || log_warn "Impossibile rimuovere ${old_asset}"
      fi
    fi
  done <<< "${EXISTING_GH_ASSETS}"

  GH_PUBLISHED=1
  log_success "Sorgente (${CURRENT_BRANCH}) e GitHub Release ${TAG_NAME} pubblicati (${#FOUND_ABIS[@]} APK)"
else
  log_info "Pubblicazione GitHub saltata."
fi

# ------------------------------------------------------------------------------
# 6. Upload OTA Cloudflare R2 & Backup
# ------------------------------------------------------------------------------
step "6/6" "Upload Cloudflare R2 & Backup"

upload_r2() {
  local key="$1"
  local file="$2"
  local ctype="$3"
  if [ -f "${ROOT_DIR}/scripts/upload-r2.mjs" ]; then
    node "${ROOT_DIR}/scripts/upload-r2.mjs" "${R2_PRIVATE_BUCKET_NAME}" "${key}" "${file}" "${ctype}" && return 0
    log_warn "Fallback su Wrangler per ${key}..."
  fi
  npm --prefix "${ROOT_DIR}/workers/kuro-tv" exec -- wrangler r2 object put "${R2_PRIVATE_BUCKET_NAME}/${key}" --file="${file}" --content-type="${ctype}" --remote
}

read -rp "  Caricare gli APK OTA su Cloudflare R2 (${R2_PRIVATE_BUCKET_NAME})? [Y/n]: " R2_CONFIRM || true
R2_CONFIRM="${R2_CONFIRM:-y}"

R2_PUBLISHED=0
if [[ "${R2_CONFIRM}" =~ ^[Yy]$ ]]; then
  for abi in "${FOUND_ABIS[@]}"; do
    upload_r2 "tv/latest-${abi}.apk" "${APK_PATHS[${abi}]}" "application/vnd.android.package-archive"
  done
  upload_r2 "tv/manifest.json" "${MANIFEST_WORKER_FILE}" "application/json"

  if [ -f "${ROOT_DIR}/scripts/clean-r2-old-versions.mjs" ]; then
    node "${ROOT_DIR}/scripts/clean-r2-old-versions.mjs" --yes "${R2_PRIVATE_BUCKET_NAME}" || true
  fi

  R2_PUBLISHED=1
  log_success "Bucket R2 '${R2_PRIVATE_BUCKET_NAME}' aggiornato (${#FOUND_ABIS[@]} APK + manifest.json)"
else
  log_info "Upload Cloudflare R2 saltato."
fi

echo ""
read -rp "  Creare backup cifrato di keystore, password e .env su R2 (tv/secure-backups/)? [y/N]: " BACKUP_CONFIRM || true
if [[ "${BACKUP_CONFIRM:-n}" =~ ^[Yy]$ ]]; then
  if [ -f "${ROOT_DIR}/scripts/backup-secrets-r2.sh" ]; then
    BACKUP_TARGET_PREFIX="${R2_BACKUP_PREFIX:-tv/secure-backups}"
    R2_BACKUP_PREFIX="${BACKUP_TARGET_PREFIX}" bash "${ROOT_DIR}/scripts/backup-secrets-r2.sh" --prefix "${BACKUP_TARGET_PREFIX}"
  else
    log_warn "Script backup-secrets-r2.sh non trovato."
  fi
fi

# ------------------------------------------------------------------------------
# Riepilogo Finale
# ------------------------------------------------------------------------------
echo ""
echo -e "${GREEN}${BOLD}  ╔═══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}${BOLD}  ║  Release v${APP_JSON_VERSION} (Build ${APP_JSON_VERSION_CODE}) completata!${NC}"
echo -e "${GREEN}${BOLD}  ╚═══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${BOLD}APK compilati:${NC}"
for abi in "${FOUND_ABIS[@]}"; do
  echo -e "    • ${CYAN}${abi}${NC}  ${APK_SIZES_HUMAN[${abi}]}  ${DIM}${APK_SHA256S[${abi}]:0:16}…${NC}"
done
echo ""
echo -e "  ${BOLD}Destinazioni:${NC}"
[ "${GH_PUBLISHED}" -eq 1 ] && echo -e "    • GitHub Release : ${GREEN}${TAG_NAME}${NC}" || echo -e "    • GitHub Release : ${DIM}saltata${NC}"
if [ "${R2_PUBLISHED}" -eq 1 ]; then
  echo -e "    • OTA Manifest   : ${GREEN}${OTA_WORKER_BASE}/tv/manifest.json${NC}"
else
  echo -e "    • OTA Manifest   : ${DIM}non caricato${NC}"
fi
echo ""
