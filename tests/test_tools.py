"""工具脚本的单元测试：python3 -m unittest discover -s tests"""
import importlib.util
import json
import smtplib
import subprocess
import tempfile
import unittest
from email import policy
from email.parser import BytesParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


sm = load('send_mail', 'apply/send_mail.py')
fj = load('fetch_jobs', 'tools/fetch_jobs.py')
rs = load('resume_sync', 'tools/resume_sync.py')


class FakeSMTP:
    def __init__(self, refuse=(), disconnect_once=(), data_error=()):
        self.sent, self.refuse, self.disc, self.data_error = [], set(refuse), set(disconnect_once), set(data_error)
        self.connects = 0

    def connect(self):
        self.connects += 1
        return self

    def send_message(self, msg):
        to = msg['To']
        if to in self.disc:
            self.disc.discard(to)
            raise smtplib.SMTPServerDisconnected('bye')
        if to in self.refuse:
            raise smtplib.SMTPRecipientsRefused({to: (550, b'no such user')})
        if to in self.data_error:
            raise smtplib.SMTPDataError(554, b'spam suspected')
        self.sent.append(msg)

    def quit(self):
        pass


def items(*tos):
    return [{'id': 'j%d' % i, 'to': t, 'subject': '应聘 %d' % i, 'body': '正文 %d' % i, 'company': '公司%d' % i} for i, t in enumerate(tos)]


class SendMail(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.log = self.dir / 'sent-log.json'
        self.pdf = self.dir / 'r.pdf'
        self.pdf.write_bytes(b'%PDF-1.4 fake')
        self.sleeps = []

    def run_send(self, its, fake, **kw):
        make = lambda it: sm.build_message(it, '韩璐', 'me@qq.com', self.pdf, '韩璐-简历.pdf')
        return sm.send_all(its, make, fake.connect, self.log, sleep=self.sleeps.append, out=lambda *a: None, **kw)

    def test_message(self):
        m = sm.build_message({'to': 'hr@x.com', 'subject': '应聘C++后端｜韩璐', 'body': '您好：\n正文'}, '韩璐', 'me@qq.com', self.pdf, '韩璐-简历.pdf')
        p = BytesParser(policy=policy.default).parsebytes(m.as_bytes())
        self.assertEqual(p['From'].addresses[0].display_name, '韩璐')
        self.assertEqual(str(p['Subject']), '应聘C++后端｜韩璐')
        self.assertIn('您好', p.get_body(('plain',)).get_content())
        att = list(p.iter_attachments())
        self.assertEqual(att[0].get_filename(), '韩璐-简历.pdf')
        self.assertEqual(att[0].get_content(), b'%PDF-1.4 fake')

    def test_retry_refused_and_resume(self):
        fake = FakeSMTP(refuse={'bad@x.com'}, disconnect_once={'c@x.com'})
        its = items('a@x.com', 'bad@x.com', 'c@x.com')
        self.assertEqual(self.run_send(its, fake, interval=40, jitter=15), (2, 1))
        self.assertEqual([m['To'] for m in fake.sent], ['a@x.com', 'c@x.com'])
        self.assertEqual(fake.connects, 2)
        self.assertTrue(all(25 <= s <= 55 for s in self.sleeps))
        log = json.loads(self.log.read_text(encoding='utf-8'))
        self.assertEqual([r['status'] for r in log], ['sent', 'failed', 'sent'])
        fake2 = FakeSMTP(refuse={'bad@x.com'})
        self.assertEqual(self.run_send(its, fake2), (0, 1))
        self.assertEqual(fake2.sent, [])

    def test_daily_limit(self):
        self.assertEqual(self.run_send(items('a@x.com', 'b@x.com', 'c@x.com'), FakeSMTP(), daily_limit=2), (2, 0))
        self.assertEqual(self.run_send(items('a@x.com', 'b@x.com', 'c@x.com'), FakeSMTP(), daily_limit=2), (0, 0))

    def test_spam_rejection_stops(self):
        with self.assertRaises(sm.Abort):
            self.run_send(items('a@x.com', 'b@x.com', 'c@x.com'), FakeSMTP(data_error={'b@x.com'}))
        log = json.loads(self.log.read_text(encoding='utf-8'))
        self.assertEqual([(r['to'], r['status']) for r in log], [('a@x.com', 'sent'), ('b@x.com', 'failed')])

    def outbox(self, its, resume=None):
        p = self.dir / 'outbox.json'
        p.write_text(json.dumps({'from_name': '韩璐', 'from_email': 'me@qq.com', 'attachment_name': '简历.pdf', 'resume': resume, 'items': its}, ensure_ascii=False), encoding='utf-8')
        return str(p)

    def test_fetch_resume_from_github(self):
        calls = []

        def run(cmd, capture_output):
            calls.append(cmd)
            return subprocess.CompletedProcess(cmd, 0, stdout=b'%PDF-ok', stderr=b'')
        p = sm.fetch_resume('hanluxq/resume', 'resume.pdf', 'feat/h2', self.dir, run=run)
        self.assertEqual(calls[0][:4], ['gh', 'api', '-H', 'Accept: application/vnd.github.raw'])
        self.assertEqual(calls[0][-1], 'repos/hanluxq/resume/contents/resume.pdf?ref=feat%2Fh2')
        self.assertEqual(p.read_bytes(), b'%PDF-ok')
        self.assertEqual(p.name, 'resume-feat_h2.pdf')
        bad = lambda cmd, capture_output: subprocess.CompletedProcess(cmd, 0, stdout=b'<html>', stderr=b'')
        with self.assertRaises(sm.Abort):
            sm.fetch_resume('hanluxq/resume', 'resume.pdf', 'main', self.dir, run=bad)
        fail = lambda cmd, capture_output: subprocess.CompletedProcess(cmd, 1, stdout=b'', stderr=b'HTTP 404')
        with self.assertRaisesRegex(sm.Abort, '404'):
            sm.fetch_resume('hanluxq/resume', 'resume.pdf', 'nope', self.dir, run=fail)

    def test_per_item_branch_attachment(self):
        fetched = []

        def fake_fetch(repo, path, branch, dest):
            fetched.append(branch)
            p = Path(dest) / ('%s.pdf' % branch.replace('/', '_'))
            p.write_bytes(b'%PDF-' + branch.encode())
            return p
        orig = sm.fetch_resume
        sm.fetch_resume = fake_fetch
        try:
            its = items('a@x.com', 'b@x.com')
            its[1]['resume_branch'] = 'ai'
            data = {'resume': {'repo': 'hanluxq/resume', 'path': 'resume.pdf', 'branch': 'main'}}
            attach, desc = sm.resolve_attachments(data, its, self.dir / 'o.json')
            self.assertEqual(sorted(fetched), ['ai', 'main'])
            self.assertEqual(attach(its[0]).read_bytes(), b'%PDF-main')
            self.assertEqual(attach(its[1]).read_bytes(), b'%PDF-ai')
            self.assertIn('hanluxq/resume@ai', desc)
            local, _ = sm.resolve_attachments(data, its, self.dir / 'o.json', resume=str(self.pdf))
            self.assertEqual(local(its[1]), self.pdf)
        finally:
            sm.fetch_resume = orig

    def test_main_preview_send_and_test(self):
        self.assertEqual(sm.main([self.outbox(items('a@x.com')), '--resume', str(self.pdf)]), 0)
        self.assertFalse(self.log.exists())
        self.assertEqual(sm.main([self.outbox([{'id': 'x', 'to': '', 'subject': 's', 'body': 'b'}]), '--resume', str(self.pdf)]), 1)
        fake = FakeSMTP()
        orig = sm.smtp_connector, sm.get_auth_code
        sm.smtp_connector = lambda *a, **k: fake.connect
        sm.get_auth_code = lambda email: 'code'
        try:
            ob = self.outbox(items('a@x.com'))
            self.assertEqual(sm.main([ob, '--send', '--yes', '--resume', str(self.pdf)]), 0)
            self.assertEqual(sm.main([ob, '--send', '--yes', '--resume', str(self.pdf)]), 0)
            self.assertEqual(len(fake.sent), 1)
            self.assertEqual(sm.main([ob, '--test', '--resume', str(self.pdf)]), 0)
            self.assertEqual(fake.sent[-1]['To'], 'me@qq.com')
            self.assertTrue(str(fake.sent[-1]['Subject']).startswith('[测试]'))
        finally:
            sm.smtp_connector, sm.get_auth_code = orig


class FetchJobs(unittest.TestCase):
    def test_day(self):
        self.assertEqual(fj.day(1796971863000), '2026-12-11')
        self.assertEqual(fj.day('2026年12月30日'), '2026-12-30')
        self.assertEqual(fj.day('2026-12-29T16:00:00.000+00:00'), '2026-12-30')
        self.assertEqual(fj.day('2026-7-3'), '2026-07-03')
        self.assertEqual(fj.day(''), '')

    def test_clean_and_city(self):
        self.assertEqual(fj.clean('<p>负责&amp;优化</p><br/>  要求 '), '负责&优化\n要求')
        self.assertEqual(fj.city(['北京市', '北京', '上海市 ', '']), ['北京', '上海'])

    def test_wage(self):
        self.assertEqual(fj.wage(25000, 45833, '元/月', 12, False), '25-45.8K')
        self.assertEqual(fj.wage(20000, 30000, '元/月', 14, False), '20-30K·14薪')
        self.assertEqual(fj.wage(300000, 500000, '元/年', 12, False), '30-50万/年')
        self.assertEqual(fj.wage(0, 0, '元/月', 12, True), '面议')

    def test_moka_city(self):
        self.assertEqual(fj.moka_city({'provinceName': '北京市', 'cityName': '海淀区'}), '北京')
        self.assertEqual(fj.moka_city({'provinceName': '广东省', 'cityName': '南山区'}), '深圳')
        self.assertEqual(fj.moka_city({'provinceName': '浙江省', 'cityName': '杭州市'}), '杭州市')
        self.assertEqual(fj.moka_city({'provinceName': '四川省', 'cityName': '某某县'}), '四川省')

    def test_moka_decrypt_passthrough(self):
        self.assertEqual(fj.moka_decrypt({'data': {'jobs': []}}), {'jobs': []})
        with self.assertRaises(RuntimeError):
            fj.moka_decrypt({'data': 'abc'})

    def test_dedupe(self):
        a = {'title': '搜索架构', 'jd': 'x' * 400, 'cities': ['北京'], 'updated': '2026-01-01'}
        b = {'title': '搜索架构', 'jd': 'x' * 400, 'cities': ['上海', '北京'], 'updated': '2026-02-01'}
        c = {'title': '搜索架构', 'jd': 'y', 'cities': ['深圳'], 'updated': ''}
        got = fj.dedupe([a, b, c])
        self.assertEqual(len(got), 2)
        self.assertEqual(got[0]['cities'], ['北京', '上海'])
        self.assertEqual(got[0]['updated'], '2026-02-01')

    def test_zhiye_city(self):
        self.assertEqual(fj.zhiye_city('北京市·海淀区'), '北京')
        self.assertEqual(fj.zhiye_city('浙江省·杭州市'), '杭州市')
        self.assertEqual(fj.zhiye_city('上海市'), '上海')
        self.assertEqual(fj.zhiye_city(''), '')

    def test_city_filter(self):
        cfg = json.loads((ROOT / 'apply' / 'jobs.config.json').read_text(encoding='utf-8'))
        cfg['cities'], cfg['keep_unknown_city'] = ['北京'], True
        r = fj.Rules(cfg)
        self.assertTrue(r.in_city({'cities': ['上海', '北京']}))
        self.assertTrue(r.in_city({'cities': ['北京-海淀区']}))
        self.assertFalse(r.in_city({'cities': ['深圳', '杭州']}))
        self.assertTrue(r.in_city({'cities': []}))
        cfg['keep_unknown_city'] = False
        self.assertFalse(fj.Rules(cfg).in_city({'cities': []}))
        cfg['cities'] = []
        self.assertTrue(fj.Rules(cfg).in_city({'cities': ['深圳']}))

    def test_rules(self):
        cfg = json.loads((ROOT / 'apply' / 'jobs.config.json').read_text(encoding='utf-8'))
        r = fj.Rules(cfg)
        mk = lambda title, jd='', kind='': {'title': title, 'jd': jd, 'kind': kind}
        self.assertTrue(r.keep(mk('C++后端开发工程师-地图', '高并发')))
        self.assertTrue(r.keep(mk('搜索架构工程师', '负责搜索召回')))
        self.assertFalse(r.keep(mk('数字后端设计工程师', '芯片后端')))
        self.assertFalse(r.keep(mk('后端开发实习生', 'C++')))
        self.assertFalse(r.keep(mk('后端开发工程师', 'C++', kind='2027届校招')))
        self.assertFalse(r.keep(mk('推荐算法工程师', '召回 排序')))
        self.assertFalse(r.keep(mk('产品经理-搜索', '后端')))
        self.assertGreater(r.score(mk('C++ 后端-导航', '高并发 分布式 召回')), r.score(mk('Java 后端', '业务开发')))


class ResumeSync(unittest.TestCase):
    def test_typst_text_and_skills(self):
        src = '// 注释 Kafka\n#set text(font: "X")\n#let accent = rgb("#1f3a68")\n- *日志管道*：迁到 *tRPC* 协程，落 *HDFS*；#link("https://go.dev")[论文]\n'
        text = rs.typst_text(src)
        self.assertNotIn('Kafka', text)
        self.assertNotIn('go.dev', text)
        got = rs.skills_in(text, rs.load_skills(ROOT / 'apply' / 'skills.json'))
        self.assertIn('存储', got)
        self.assertIn('多线程 / 协程', got)
        self.assertNotIn('Go', got)
        self.assertNotIn('消息队列', got)

    def test_branch_name_check(self):
        self.assertTrue(rs.valid_branch('feat/h2-achievements-update'))
        self.assertFalse(rs.valid_branch('bad..name'))
        self.assertFalse(rs.valid_branch('x; rm -rf /'))
        self.assertFalse(rs.valid_branch(''))


if __name__ == '__main__':
    unittest.main()
