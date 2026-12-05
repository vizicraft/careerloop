#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="/home/sagaranmol/cl"
DRY_RUN=false
MSG=""

for arg in "$@"; do
  if [[ "$arg" == "--dry-run" || "$arg" == "-n" ]]; then
    DRY_RUN=true
  elif [[ -z "$MSG" ]]; then
    MSG="$arg"
  else
    MSG="$MSG $arg"
  fi
done

if [[ -z "$MSG" ]]; then
  MSG="chore: sync updates ($(date '+%Y-%m-%d %H:%M'))"
fi

if [[ ! -d "$BASE_DIR/.git" ]]; then
  echo "Error: $BASE_DIR is not a git repository."
  exit 1
fi

branch="$(git -C "$BASE_DIR" symbolic-ref --short HEAD 2>/dev/null || git -C "$BASE_DIR" rev-parse --abbrev-ref HEAD)"
dirty="$(git -C "$BASE_DIR" status --porcelain)"
ahead="0"
if git -C "$BASE_DIR" rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
  ahead="$(git -C "$BASE_DIR" rev-list --count '@{u}..HEAD')"
fi

echo "=== CareerLoop Monorepo Smart Upload ==="
echo "Branch: $branch | Dry run: $DRY_RUN"
echo ""

if [[ -z "$dirty" && "$ahead" == "0" ]]; then
  echo "Nothing to upload — monorepo is clean."
  exit 0
fi

changed_files="$({
  git -C "$BASE_DIR" status --porcelain | awk '{print $NF}'
  if [[ "$ahead" != "0" ]]; then
    git -C "$BASE_DIR" diff --name-only '@{u}..HEAD'
  fi
} | sort -u)"

will_deploy=()
if echo "$changed_files" | grep -qE '^(interview/?|\.github/workflows/deploy-interview\.yml$)'; then
  will_deploy+=("interview")
fi
if echo "$changed_files" | grep -qE '^(main/?|\.github/workflows/deploy-main\.yml$)'; then
  will_deploy+=("main")
fi

echo "Detected changes (dirty=$([[ -n "$dirty" ]] && echo yes || echo no), ahead=$ahead)"
if [[ ${#will_deploy[@]} -eq 0 ]]; then
  echo "Vercel workflows triggered: none (root/shared files only)"
else
  echo "Vercel workflows triggered: ${will_deploy[*]}"
fi
echo ""

if [[ "$DRY_RUN" == true ]]; then
  git -C "$BASE_DIR" status -sb
  echo ""
  echo "Dry run complete — would commit and push to origin/$branch."
  exit 0
fi

if [[ -n "$dirty" ]]; then
  git -C "$BASE_DIR" add -A
  git -C "$BASE_DIR" commit -m "$MSG"
fi

echo "Pushing to origin/$branch..."
git -C "$BASE_DIR" push -u origin "$branch"
echo ""
if [[ ${#will_deploy[@]} -eq 0 ]]; then
  echo "Pushed! No app-specific Vercel deploy triggered."
else
  echo "Pushed! GitHub Actions will deploy: ${will_deploy[*]}"
fi
