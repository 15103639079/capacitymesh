#!/bin/sh
set -eu

umask 077
database=${CAPACITYMESH_DB:-/var/lib/capacitymesh/capacitymesh.db}
backup_dir=${CAPACITYMESH_BACKUP_DIR:-/var/backups/capacitymesh}
retention_days=${CAPACITYMESH_BACKUP_RETENTION_DAYS:-14}
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
temporary="$backup_dir/.capacitymesh-$timestamp.db"
archive="$backup_dir/capacitymesh-$timestamp.db.gz"

install -d -m 0700 "$backup_dir"
trap 'rm -f "$temporary"' EXIT HUP INT TERM
sqlite3 "$database" ".timeout 10000" ".backup '$temporary'"
gzip -9 -c "$temporary" > "$archive"
gzip -t "$archive"
rm -f "$temporary"
trap - EXIT HUP INT TERM
find "$backup_dir" -type f -name 'capacitymesh-*.db.gz' -mtime "+$retention_days" -delete
