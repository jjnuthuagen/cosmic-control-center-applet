#!/usr/bin/env bash
set -euo pipefail

PKG_NAME="cosmic-control-center-web"
PKG_VER="0.2.2"
ARCH="all"
OUT_DIR="public/downloads"
OUT_DEB="${OUT_DIR}/${PKG_NAME}_${PKG_VER}_${ARCH}.deb"
STAGE="$(mktemp -d)"
chmod 0755 "${STAGE}"
trap 'rm -rf "${STAGE}"' EXIT

if [ ! -d "dist" ]; then
  echo "Error: dist/ not found. Run 'npm run build' first." >&2
  exit 1
fi

mkdir -p \
  "${STAGE}/DEBIAN" \
  "${STAGE}/usr/bin" \
  "${STAGE}/usr/share/${PKG_NAME}" \
  "${STAGE}/usr/share/applications" \
  "${STAGE}/usr/share/icons/hicolor/scalable/apps"

# Copy compiled static web bundle (excluding any previously generated downloads/)
cp -r dist/. "${STAGE}/usr/share/${PKG_NAME}/"
rm -rf "${STAGE}/usr/share/${PKG_NAME}/downloads"

# Copy app icon if present
if [ -f "data/icons/io.github.jjnuthuagen.ControlCenter.svg" ]; then
  cp "data/icons/io.github.jjnuthuagen.ControlCenter.svg" \
    "${STAGE}/usr/share/icons/hicolor/scalable/apps/${PKG_NAME}.svg"
fi

# Launcher script
cat <<'EOF' > "${STAGE}/usr/bin/cosmic-control-center-web"
#!/usr/bin/env bash
set -euo pipefail
APP_DIR="/usr/share/cosmic-control-center-web"
PORT="${COSMIC_CC_PORT:-4173}"
URL="http://127.0.0.1:${PORT}/"

if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "${PORT}" --bind 127.0.0.1 --directory "${APP_DIR}" >/dev/null 2>&1 &
  SERVER_PID=$!
else
  echo "python3 is required to serve COSMIC Control Center Web Edition." >&2
  exit 1
fi

trap 'kill "${SERVER_PID}" 2>/dev/null || true' EXIT
sleep 0.4
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "${URL}" >/dev/null 2>&1 || true
fi
echo "COSMIC Control Center (Web Edition) running at ${URL} — press Ctrl+C to stop."
wait "${SERVER_PID}"
EOF
chmod 0755 "${STAGE}/usr/bin/cosmic-control-center-web"

# Desktop entry
cat <<'EOF' > "${STAGE}/usr/share/applications/${PKG_NAME}.desktop"
[Desktop Entry]
Name=COSMIC Control Center (Web Edition)
Comment=Quick settings panel with Night Light, Wi-Fi, Bluetooth, DNS, power profiles, and tile editor
Exec=cosmic-control-center-web
Icon=cosmic-control-center-web
Terminal=false
Type=Application
Categories=Settings;System;Utility;
EOF

# Debian control metadata
INSTALLED_SIZE="$(du -sk "${STAGE}/usr" | awk '{print $1}')"
cat <<EOF > "${STAGE}/DEBIAN/control"
Package: ${PKG_NAME}
Version: ${PKG_VER}
Section: utils
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_SIZE}
Depends: python3
Maintainer: COSMIC Control Center Web Edition <noreply@example.com>
Description: COSMIC Control Center (Web Edition) with Night Light
 Interactive web edition of the COSMIC desktop Control Center featuring
 free-placement tile layout customization, Night Light color temperature
 and scheduling, Wi-Fi/Bluetooth/VPN/Battery/DNS controls, and live
 config.toml export.
EOF

chmod 0755 "${STAGE}/DEBIAN"
chmod 0644 "${STAGE}/DEBIAN/control"

mkdir -p "${OUT_DIR}"
dpkg-deb --build --root-owner-group "${STAGE}" "${OUT_DEB}"
echo "Built ${OUT_DEB} ($(du -h "${OUT_DEB}" | awk '{print $1}'))"
