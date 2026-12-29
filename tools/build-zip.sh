#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="$ROOT_DIR/dist"
OUTPUT_FILE="$OUTPUT_DIR/melipayamak-otp.zip"
TEMP_DIR="$(mktemp -d)"
PACKAGE_DIR="$TEMP_DIR/melipayamak-otp"

cleanup() {
  rm -rf -- "$TEMP_DIR"
}
trap cleanup EXIT

for command_name in composer zip; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    printf 'Error: required command "%s" is not installed.\n' "$command_name" >&2
    exit 1
  fi
done

if [[ ! -d "$ROOT_DIR/build" ]]; then
  printf 'Error: build assets are missing. Run "npm run build" first.\n' >&2
  exit 1
fi

mkdir -p "$PACKAGE_DIR" "$OUTPUT_DIR"

# Copy only files required by the installed plugin. Development tooling,
# tests, documentation, local configuration, and repository metadata stay out.
for path in otp-plugin.php includes assets blocks templates languages build; do
  if [[ ! -e "$ROOT_DIR/$path" ]]; then
    printf 'Error: required plugin path "%s" is missing.\n' "$path" >&2
    exit 1
  fi
  cp -R -- "$ROOT_DIR/$path" "$PACKAGE_DIR/"
done

cp -- "$ROOT_DIR/composer.json" "$ROOT_DIR/composer.lock" "$PACKAGE_DIR/"

composer install \
  --working-dir="$PACKAGE_DIR" \
  --no-dev \
  --no-interaction \
  --prefer-dist \
  --optimize-autoloader \
  --no-progress

rm -f -- "$OUTPUT_FILE"
(
  cd -- "$TEMP_DIR"
  zip -qr -X "$OUTPUT_FILE" melipayamak-otp
)

printf 'Created production plugin archive: %s\n' "$OUTPUT_FILE"
