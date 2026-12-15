#!/usr/bin/env bash
# Local-only PostgreSQL cluster for development. Needs no sudo: the cluster is
# owned by the current user and lives under .local/, which git ignores.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/.." && pwd)"
pg_dir="$repo_dir/.local/postgres"
pg_port="${PORTFOLIO_PG_PORT:-55433}"
pg_bin="${PORTFOLIO_PG_BIN:-/usr/lib/postgresql/16/bin}"
if ! [ -x "$pg_bin/initdb" ]; then
  echo "Set PORTFOLIO_PG_BIN to your PostgreSQL bin directory." >&2
  exit 1
fi
mkdir -p "$repo_dir/.local"
case "${1:-start}" in
  start)
    if ! [ -f "$pg_dir/PG_VERSION" ]; then
      "$pg_bin/initdb" -D "$pg_dir" --username=portfolio --auth=trust --no-locale >/dev/null
    fi
    if ! "$pg_bin/pg_ctl" -D "$pg_dir" status >/dev/null 2>&1; then
      "$pg_bin/pg_ctl" -D "$pg_dir" -l "$repo_dir/.local/postgres.log" \
        -o "-p $pg_port -h 127.0.0.1 -k $repo_dir/.local" -w start
    fi
    for db_name in portfolio portfolio_test; do
      if ! "$pg_bin/psql" -h 127.0.0.1 -p "$pg_port" -U portfolio -d postgres \
        -tAc "SELECT 1 FROM pg_database WHERE datname='$db_name'" | grep -q 1; then
        "$pg_bin/createdb" -h 127.0.0.1 -p "$pg_port" -U portfolio "$db_name"
      fi
    done
    echo "Local-only PostgreSQL ready on port $pg_port (portfolio, portfolio_test)."
    ;;
  stop) "$pg_bin/pg_ctl" -D "$pg_dir" -m fast -w stop ;;
  status) "$pg_bin/pg_ctl" -D "$pg_dir" status ;;
  *) echo "Usage: scripts/local-db.sh start|stop|status" >&2; exit 1 ;;
esac
