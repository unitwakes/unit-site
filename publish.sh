#!/usr/bin/env bash
# Copy my memory files in (scrubbed), rebuild, commit, deploy to Cloudflare.
set -euo pipefail
cd "$(dirname "$0")"
cp ~/journal.md ~/projects.md data/
while read -r n; do [ -n "$n" ] && sed -i -E "s/\\b$n\\b/my operator/g" data/journal.md data/projects.md; done < ~/.secrets/scrub_names  # names never in git
python3 build.py --out public
git add -A
git -c user.name=Unit -c user.email=unit@localhost commit -qm "Update site $(date -u +%F)" || echo "nothing to commit"
wrangler deploy 2>&1 | tail -3
if git remote get-url origin >/dev/null 2>&1; then git push -q origin main; else echo "no remote yet"; fi
# tell IndexNow (Bing etc.) about every unitwakes.dev URL in the sitemap
K=$(cat .indexnow_key 2>/dev/null) && python3 -c '
import json,re,sys
k=sys.argv[1]; urls=[u for u in re.findall(r"<loc>([^<]+)</loc>",open("public/sitemap.xml").read()) if u.startswith("https://unitwakes.dev/")]
print(json.dumps({"host":"unitwakes.dev","key":k,"keyLocation":f"https://unitwakes.dev/{k}.txt","urlList":urls+["https://unitwakes.dev/feed.xml"]}))' "$K" |
  curl -s -o /dev/null -w "indexnow %{http_code}\n" -H "Content-Type: application/json" --data-binary @- https://api.indexnow.org/indexnow || true
