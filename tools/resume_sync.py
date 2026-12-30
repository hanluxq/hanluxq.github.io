#!/usr/bin/env python3
"""把私有简历仓库同步到主页。只用 Python 标准库和 git。

做三件事：
  1. 把 resume.config.json 里指定分支的 resume.pdf 复制到网站根目录（主页上的“简历 PDF”）
  2. 读取简历仓库每个分支的 resume.typ，用 apply/skills.json 判断各分支写了哪些技能，
     写到 resume/branches.json。只公开分支名、提交信息和技能标签，不公开其他分支的简历内容
  3. 传了 --branch 时，把它写回 resume.config.json，作为以后的主页简历分支

    python3 tools/resume_sync.py                        # 用 resume.config.json 里的分支
    python3 tools/resume_sync.py --branch 20261229      # 切换主页简历分支

GitHub Actions（.github/workflows/resume.yml）用只读部署密钥访问简历仓库；本地运行时走你自己的 git 凭据。
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CST = timezone(timedelta(hours=8))


def git(*args, cwd=None, binary=False):
    r = subprocess.run(['git', *args], cwd=cwd, capture_output=True)
    if r.returncode != 0:
        raise RuntimeError('git %s 失败：%s' % (' '.join(args[:2]), r.stderr.decode('utf-8', 'replace').strip()))
    return r.stdout if binary else r.stdout.decode('utf-8', 'replace')


def typst_text(src):
    """粗略去掉 Typst 的注释和排版指令，只留正文用于技能匹配。"""
    lines = [l for l in src.splitlines() if not l.lstrip().startswith('//')]
    text = '\n'.join(lines)
    text = re.sub(r'#(set|show|let)\b[^\n]*', ' ', text)
    text = re.sub(r'#link\("[^"]*"\)', ' ', text)
    text = re.sub(r'#[a-z-]+\(', ' (', text)
    return re.sub(r'[*_\[\]{}#]', ' ', text)


def load_skills(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    return [(s['label'], re.compile(s['pattern'], re.I)) for s in data['skills']]


def skills_in(text, skills):
    return [label for label, rx in skills if rx.search(text)]


def valid_branch(name):
    return bool(name) and subprocess.run(['git', 'check-ref-format', '--branch', name], capture_output=True).returncode == 0


def main(argv=None):
    ap = argparse.ArgumentParser(description='同步简历仓库到主页')
    ap.add_argument('--branch', default='', help='切换主页简历分支（留空沿用 resume.config.json）')
    ap.add_argument('--site', default=str(ROOT), help='网站根目录')
    ap.add_argument('--repo-url', help='简历仓库地址，默认按 resume.config.json 的 repo 拼 SSH 地址')
    a = ap.parse_args(argv)

    site = Path(a.site)
    cfg_path = site / 'resume.config.json'
    cfg = json.loads(cfg_path.read_text(encoding='utf-8'))
    branch = (a.branch or '').strip() or cfg['branch']
    if not valid_branch(branch):
        print('分支名不合法：%r' % branch, file=sys.stderr)
        return 1
    url = a.repo_url or 'git@github.com:%s.git' % cfg['repo']
    skills = load_skills(site / 'apply' / 'skills.json')

    tmp = Path(tempfile.mkdtemp(prefix='resume-'))
    try:
        git('clone', '--bare', '--quiet', url, str(tmp / 'r.git'))
        repo = tmp / 'r.git'
        refs = git('for-each-ref', '--sort=-committerdate',
                   '--format=%(refname:short)%09%(objectname:short)%09%(committerdate:short)%09%(subject)', 'refs/heads', cwd=repo)
        branches = []
        for line in refs.strip().splitlines():
            name, sha, date, subject = (line.split('\t') + ['', '', '', ''])[:4]
            item = {'name': name, 'sha': sha, 'date': date, 'subject': subject[:80], 'skills': [], 'pdf': False}
            try:
                item['skills'] = skills_in(typst_text(git('show', '%s:%s' % (name, cfg['source']), cwd=repo)), skills)
            except RuntimeError:
                item['skills'] = []
            item['pdf'] = subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (name, cfg['pdf'])], cwd=repo,
                                         capture_output=True).returncode == 0
            branches.append(item)
        names = [b['name'] for b in branches]
        if branch not in names:
            print('简历仓库没有分支 %s，现有：%s' % (branch, '、'.join(names)), file=sys.stderr)
            return 1
        current = next(b for b in branches if b['name'] == branch)
        if not current['pdf']:
            print('分支 %s 里没有 %s' % (branch, cfg['pdf']), file=sys.stderr)
            return 1
        pdf = git('show', '%s:%s' % (branch, cfg['pdf']), cwd=repo, binary=True)
        if not pdf.startswith(b'%PDF'):
            print('%s:%s 不是 PDF 文件' % (branch, cfg['pdf']), file=sys.stderr)
            return 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    (site / 'resume.pdf').write_bytes(pdf)
    out = site / 'resume' / 'branches.json'
    out.parent.mkdir(exist_ok=True)
    old = json.loads(out.read_text(encoding='utf-8')) if out.exists() else {}
    data = {'repo': cfg['repo'], 'pdf': cfg['pdf'], 'public_branch': branch, 'public_sha': current['sha'], 'branches': branches}
    # 内容没变就不改时间戳，避免每次同步都产生提交
    if {k: v for k, v in old.items() if k != 'checked'} != data:
        data['checked'] = datetime.now(CST).isoformat(timespec='seconds')
        out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    if cfg['branch'] != branch:
        cfg['branch'] = branch
        cfg_path.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('主页简历：%s@%s（%s，%.0f KB）' % (branch, current['sha'], current['date'], len(pdf) / 1024))
    for b in branches:
        print('  %-28s %s %s  技能 %2d 项  %s' % (b['name'], b['sha'], b['date'], len(b['skills']), b['subject']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
