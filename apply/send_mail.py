#!/usr/bin/env python3
"""批量发送投递邮件，只用 Python 标准库。

配合投递工作台使用：在工作台勾选岗位，点“导出邮件发件箱”得到 outbox-YYYYMMDD.json，然后：

    python3 send_mail.py outbox.json            # 预览，不发送
    python3 send_mail.py outbox.json --test     # 把第一封发给自己，检查格式和附件
    python3 send_mail.py outbox.json --send     # 正式发送

SMTP 授权码不写进任何文件，按顺序读取：
  1. 环境变量 SMTP_AUTH_CODE
  2. macOS 钥匙串。先存一次（回车后输入授权码）：
       security add-generic-password -s jobhunt-smtp -a 你的邮箱 -w
     QQ 邮箱的授权码在网页版“设置”里开启 SMTP 服务后生成，不是登录密码。

简历附件：发件箱里记录了简历仓库和分支（工作台“设置 → 简历”里选的，单个岗位也可以指定），
脚本用本机的 gh 命令从 GitHub 拉取对应分支的 resume.pdf。也可以用 --resume 指定本地文件。

发送结果写到 outbox 同目录的 sent-log.json。已发送的邮件重跑时会跳过；
在工作台“跟进 → 导入发送结果”里导入这个文件，岗位状态会更新为“已投”。
"""

import argparse
import json
import os
import random
import re
import smtplib
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.parse
from datetime import datetime
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path

KEYCHAIN_SERVICE = 'jobhunt-smtp'
SMTP_HOSTS = {
    'qq.com': ('smtp.qq.com', 465),
    'foxmail.com': ('smtp.qq.com', 465),
    '163.com': ('smtp.163.com', 465),
    '126.com': ('smtp.126.com', 465),
    'gmail.com': ('smtp.gmail.com', 465),
    'outlook.com': ('smtp.office365.com', 587),
}
REQUIRED = ('id', 'to', 'subject', 'body')


class Abort(Exception):
    """需要立即停止整批发送的错误。"""


def load_outbox(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    items = data.get('items') or []
    errors, warnings, seen = [], [], {}
    for i, it in enumerate(items, 1):
        missing = [k for k in REQUIRED if not str(it.get(k, '')).strip()]
        if missing:
            errors.append('第 %d 封缺少 %s' % (i, '、'.join(missing)))
        to = str(it.get('to', '')).strip().lower()
        if to and '@' not in to:
            errors.append('第 %d 封收件人不像邮箱：%s' % (i, to))
        if to in seen:
            warnings.append('第 %d 封和第 %d 封发给同一个人：%s' % (seen[to], i, to))
        seen.setdefault(to, i)
    return data, items, errors, warnings


def find_resume(outbox_path):
    here = Path(__file__).resolve().parent
    for p in (here.parent / 'resume.pdf', here / 'resume.pdf', Path(outbox_path).resolve().parent / 'resume.pdf'):
        if p.is_file():
            return p
    return None


def fetch_resume(repo, path, branch, dest_dir, run=subprocess.run):
    """用本机已登录的 gh 从 GitHub 拉取某个分支的简历 PDF。"""
    api = 'repos/%s/contents/%s?ref=%s' % (repo, urllib.parse.quote(path), urllib.parse.quote(branch, safe=''))
    try:
        r = run(['gh', 'api', '-H', 'Accept: application/vnd.github.raw', api], capture_output=True)
    except FileNotFoundError:
        raise Abort('没有找到 gh 命令，拉不了 GitHub 上的简历。安装 GitHub CLI 并登录，或者用 --resume 指定本地 PDF。')
    if r.returncode != 0:
        msg = (r.stderr or b'').decode('utf-8', 'replace').strip()[:200]
        raise Abort('从 GitHub 拉取 %s@%s 的 %s 失败：%s\n可以用 --resume 指定本地 PDF。' % (repo, branch, path, msg))
    if not r.stdout.startswith(b'%PDF'):
        raise Abort('%s@%s 的 %s 不是 PDF 文件。' % (repo, branch, path))
    p = Path(dest_dir) / ('resume-%s.pdf' % re.sub(r'[^\w.-]+', '_', branch))
    p.write_bytes(r.stdout)
    return p


def resolve_attachments(data, items, outbox_path, resume=None, no_attachment=False):
    """返回 (每封邮件对应附件的函数, 附件说明)。"""
    if no_attachment:
        return (lambda it: None), '无'
    if resume:
        p = Path(resume)
        if not p.is_file():
            raise Abort('找不到简历文件：%s' % p)
        return (lambda it: p), '%s（%.0f KB）' % (p, p.stat().st_size / 1024)
    res = data.get('resume') or {}
    if res.get('repo'):
        default = res.get('branch') or 'main'
        branch_of = lambda it: it.get('resume_branch') or default
        tmp = tempfile.mkdtemp(prefix='jobhunt-')
        files = {b: fetch_resume(res['repo'], res.get('path') or 'resume.pdf', b, tmp) for b in sorted({branch_of(it) for it in items})}
        desc = '；'.join('%s@%s（%.0f KB）' % (res['repo'], b, f.stat().st_size / 1024) for b, f in files.items())
        return (lambda it: files[branch_of(it)]), desc
    p = find_resume(outbox_path)
    if not p:
        raise Abort('找不到简历 PDF。用 --resume 指定路径，或者加 --no-attachment 不带附件。')
    return (lambda it: p), '%s（%.0f KB）' % (p, p.stat().st_size / 1024)


def build_message(item, sender_name, sender_email, attachment=None, attachment_name=None):
    msg = EmailMessage()
    msg['From'] = formataddr((sender_name, sender_email))
    msg['To'] = item['to']
    if item.get('cc'):
        msg['Cc'] = item['cc']
    msg['Subject'] = item['subject']
    msg['Date'] = formatdate(localtime=True)
    msg['Message-ID'] = make_msgid(domain=sender_email.rsplit('@', 1)[-1])
    msg.set_content(item['body'])
    if attachment:
        msg.add_attachment(Path(attachment).read_bytes(), maintype='application', subtype='pdf',
                           filename=attachment_name or Path(attachment).name)
    return msg


def get_auth_code(email):
    code = os.environ.get('SMTP_AUTH_CODE', '').strip()
    if code:
        return code
    if sys.platform == 'darwin':
        r = subprocess.run(['security', 'find-generic-password', '-s', KEYCHAIN_SERVICE, '-a', email, '-w'],
                           capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout.strip()
    raise Abort('没有找到 SMTP 授权码。设置环境变量 SMTP_AUTH_CODE，或者执行：\n'
                '  security add-generic-password -s %s -a %s -w' % (KEYCHAIN_SERVICE, email))


def smtp_connector(host, port, email, code, timeout=30):
    def connect():
        ctx = ssl.create_default_context()
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=timeout, context=ctx)
        else:
            server = smtplib.SMTP(host, port, timeout=timeout)
            server.starttls(context=ctx)
        try:
            server.login(email, code)
        except smtplib.SMTPAuthenticationError as e:
            server.close()
            raise Abort('SMTP 登录失败（%s）：授权码不对，或者邮箱没有开启 SMTP 服务。' % e.smtp_code)
        return server
    return connect


def load_log(path):
    p = Path(path)
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else []


def save_log(path, log):
    tmp = Path(str(path) + '.tmp')
    tmp.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding='utf-8')
    tmp.replace(path)


def pending(items, log):
    done = {r.get('id') for r in log if r.get('status') == 'sent'}
    return [it for it in items if it['id'] not in done]


def _text(err):
    return err.decode('utf-8', 'replace') if isinstance(err, bytes) else str(err)


def send_all(items, make_msg, connect, log_path, interval=40.0, jitter=15.0, daily_limit=30,
             sleep=time.sleep, out=print):
    """逐封发送。每封的结果立即写入日志，中途失败可以直接重跑。返回 (成功数, 失败数)。"""
    log = load_log(log_path)
    todo = pending(items, log)
    if len(todo) < len(items):
        out('跳过 %d 封已经发送过的邮件' % (len(items) - len(todo)))
    day = datetime.now().strftime('%Y-%m-%d')
    sent_today = sum(1 for r in log if r.get('status') == 'sent' and str(r.get('time', '')).startswith(day))
    room = max(0, daily_limit - sent_today)
    if len(todo) > room:
        out('今天已发 %d 封，每日上限 %d，本次只发 %d 封，剩下的明天再跑一次。' % (sent_today, daily_limit, room))
        todo = todo[:room]

    server, sent, failed = None, 0, 0
    try:
        for n, it in enumerate(todo, 1):
            if n > 1:
                wait = max(5.0, interval + random.uniform(-jitter, jitter))
                out('  等待 %.0f 秒' % wait)
                sleep(wait)
            msg = make_msg(it)
            rec = {'id': it['id'], 'to': it['to'], 'company': it.get('company', ''), 'subject': it['subject'],
                   'time': datetime.now().isoformat(timespec='seconds')}
            for attempt in (1, 2):
                try:
                    if server is None:
                        server = connect()
                    server.send_message(msg)
                    rec['status'] = 'sent'
                    sent += 1
                    break
                except smtplib.SMTPServerDisconnected:
                    server = None
                    if attempt == 2:
                        raise Abort('和邮件服务器的连接断开了，已停止。已发出的邮件记在 sent-log.json 里，重跑会自动跳过。')
                except smtplib.SMTPRecipientsRefused as e:
                    rec['status'] = 'failed'
                    rec['error'] = '收件人被拒：' + '、'.join(e.recipients)
                    failed += 1
                    break
                except (smtplib.SMTPDataError, smtplib.SMTPSenderRefused) as e:
                    rec['status'] = 'failed'
                    rec['error'] = '%s %s' % (e.smtp_code, _text(e.smtp_error))
                    log.append(rec)
                    save_log(log_path, log)
                    raise Abort('服务器拒收（%s），可能被判为垃圾邮件或触发了频率限制。已停止，过几个小时再试，或者调大 --interval。' % e.smtp_code)
            log.append(rec)
            save_log(log_path, log)
            out('[%d/%d] %s  %s  %s%s' % (n, len(todo), '已发送' if rec['status'] == 'sent' else '失败',
                                          it.get('company', ''), it['to'], '（%s）' % rec['error'] if rec.get('error') else ''))
    finally:
        if server is not None:
            try:
                server.quit()
            except (OSError, smtplib.SMTPException):
                pass
    return sent, failed


def fail(msg):
    print(msg, file=sys.stderr)
    return 1


def main(argv=None):
    ap = argparse.ArgumentParser(description='批量发送投递邮件（默认只预览，不发送）')
    ap.add_argument('outbox', help='投递工作台导出的 outbox-YYYYMMDD.json')
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument('--send', action='store_true', help='正式发送')
    mode.add_argument('--test', action='store_true', help='把第一封发给自己，检查格式和附件')
    ap.add_argument('--resume', help='简历 PDF 路径，默认找网站根目录的 resume.pdf')
    ap.add_argument('--no-attachment', action='store_true', help='不带附件')
    ap.add_argument('--interval', type=float, default=40, help='两封之间的平均间隔秒数，默认 40')
    ap.add_argument('--daily-limit', type=int, default=30, help='每天最多发多少封，默认 30')
    ap.add_argument('--host', help='SMTP 服务器，QQ / 163 / 126 / Gmail / Outlook 邮箱可以不填')
    ap.add_argument('--port', type=int, help='SMTP 端口，465 走 SSL，其他走 STARTTLS')
    ap.add_argument('--yes', action='store_true', help='跳过发送前的确认')
    a = ap.parse_args(argv)

    try:
        data, items, errors, warnings = load_outbox(a.outbox)
    except (OSError, ValueError) as e:
        return fail('读不了发件箱文件：%s' % e)
    if errors:
        return fail('发件箱有问题：\n  ' + '\n  '.join(errors))
    if not items:
        return fail('发件箱是空的')
    sender, name = data.get('from_email', ''), data.get('from_name', '')
    if '@' not in sender:
        return fail('发件箱里没有发件邮箱（from_email），在工作台“设置”里填好后重新导出')

    try:
        attach_for, attach_desc = resolve_attachments(data, items, a.outbox, a.resume, a.no_attachment)
    except Abort as e:
        return fail(str(e))
    attachment_name = data.get('attachment_name') or None

    log_path = Path(a.outbox).resolve().parent / 'sent-log.json'
    todo = pending(items, load_log(log_path))
    print('发件人：%s <%s>' % (name, sender))
    print('附件：%s%s' % (attach_desc, '，对方看到的文件名：%s' % attachment_name if attachment_name and attach_desc != '无' else ''))
    print('共 %d 封%s：' % (len(items), '，其中 %d 封之前发过，会跳过' % (len(items) - len(todo)) if len(todo) < len(items) else ''))
    for i, it in enumerate(items, 1):
        br = it.get('resume_branch') if (data.get('resume') or {}).get('repo') and not a.resume else None
        print('  %2d. %-30s %s%s' % (i, it['to'], it['subject'], '  [简历 %s]' % br if br else ''))
    for w in warnings:
        print('注意：' + w)
    print('\n---- 第 1 封正文 ----\n%s\n--------------------' % items[0]['body'])

    if not (a.send or a.test):
        print('\n这只是预览，什么都没发。先用 --test 发一封给自己检查，确认没问题再用 --send。')
        return 0
    if a.send and not todo:
        print('\n这些邮件都已经发过了。')
        return 0

    host, port = a.host, a.port
    if not host:
        domain = sender.rsplit('@', 1)[-1].lower()
        if domain not in SMTP_HOSTS:
            return fail('不知道 %s 的 SMTP 服务器，用 --host 和 --port 指定。' % domain)
        host, default_port = SMTP_HOSTS[domain]
        port = port or default_port
    port = port or 465

    def make(it):
        att = attach_for(it)
        return build_message(it, name, sender, att, attachment_name or (att.name if att else None))

    try:
        connect = smtp_connector(host, port, sender, get_auth_code(sender))
        if a.test:
            server = connect()
            server.send_message(make(dict(items[0], to=sender, cc='', subject='[测试] ' + items[0]['subject'])))
            server.quit()
            print('\n测试邮件已发到 %s，去收件箱看看排版和附件。' % sender)
            return 0
        if not a.yes and input('\n确认发送 %d 封邮件？输入 yes 继续：' % len(todo)).strip().lower() != 'yes':
            print('已取消，什么都没发。')
            return 1
        sent, failed = send_all(items, make, connect, log_path, interval=a.interval,
                                jitter=min(15.0, a.interval / 3), daily_limit=a.daily_limit)
    except Abort as e:
        return fail(str(e))
    except (OSError, smtplib.SMTPException) as e:
        return fail('发送出错：%s。已发出的邮件记在 sent-log.json 里，处理好后重跑会自动跳过。' % e)
    print('\n完成：成功 %d 封，失败 %d 封。记录在 %s' % (sent, failed, log_path))
    print('在工作台“跟进 → 导入发送结果”里导入这个文件，岗位状态会更新为“已投”。')
    return 2 if failed else 0


if __name__ == '__main__':
    sys.exit(main())