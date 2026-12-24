#!/usr/bin/env bash
# Respaldo diario de la base y de los documentos subidos (cron, ver docs/despliegue-oracle.md).
# Conexión: /etc/gestion-educativa/respaldo.env con PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE,
# PGSSLMODE=verify-full y PGSSLROOTCERT. Requiere postgresql-client-17.
#
# Nota: la base y los archivos no se copian en el mismo instante exacto. Para un respaldo
# completo y verificable (con manifiesto SHA-256) en mantenimiento, usar
# `npm run backup:create` del backend (docs/operacion-produccion.md, sección 5).
set -euo pipefail
umask 077

DESTINO="${DESTINO:-/srv/gestion/backups}"
UPLOADS="${UPLOADS:-/srv/gestion/uploads}"
CONEXION="${CONEXION:-/etc/gestion-educativa/respaldo.env}"
RETENCION_DIAS="${RETENCION_DIAS:-14}"
FECHA="$(date +%Y%m%d_%H%M)"

mkdir -p "$DESTINO"

set -a; . "$CONEXION"; set +a
pg_dump --schema=public --no-owner --no-privileges \
  | gzip -9 > "$DESTINO/bd_$FECHA.sql.gz.tmp"
mv "$DESTINO/bd_$FECHA.sql.gz.tmp" "$DESTINO/bd_$FECHA.sql.gz"

tar -czf "$DESTINO/uploads_$FECHA.tar.gz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"

( cd "$DESTINO" && sha256sum "bd_$FECHA.sql.gz" "uploads_$FECHA.tar.gz" > "SHA256SUMS_$FECHA" )

# Comprobación mínima: el gzip debe estar íntegro y terminar con la marca de pg_dump.
gzip -t "$DESTINO/bd_$FECHA.sql.gz"
zcat "$DESTINO/bd_$FECHA.sql.gz" | tail -5 | grep -q "PostgreSQL database dump complete"

find "$DESTINO" -maxdepth 1 -type f \( -name 'bd_*' -o -name 'uploads_*' -o -name 'SHA256SUMS_*' \) \
  -mtime +"$RETENCION_DIAS" -delete

echo "$(date -Is) respaldo OK: bd_$FECHA.sql.gz uploads_$FECHA.tar.gz"
