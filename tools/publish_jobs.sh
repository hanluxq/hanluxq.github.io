#!/bin/sh
# 在本机抓取岗位并发布到 jobs-data 分支。
# GitHub Actions 的服务器在海外，如果某些公司官网拦截了海外访问，可以用这个脚本在本机跑。
set -eu
cd "$(dirname "$0")/.."
REPO=hanluxq/hanluxq.github.io
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
curl -fsSL "https://raw.githubusercontent.com/$REPO/jobs-data/jobs.json" -o "$TMP/prev.json" 2>/dev/null || echo '{}' > "$TMP/prev.json"
mkdir -p "$TMP/out"
python3 tools/fetch_jobs.py --previous "$TMP/prev.json" --out "$TMP/out/jobs.json"
cp "$TMP/out/jobs.json" apply/jobs.json
cd "$TMP/out"
git init -q -b jobs-data
git add jobs.json
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" commit -qm "岗位数据 $(date +%F)（本机）"
git push -qf "https://github.com/$REPO.git" jobs-data
echo "已发布到 jobs-data 分支"
