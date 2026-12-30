#!/usr/bin/env python3
"""从各公司招聘官网抓取社招岗位，输出给投递工作台用的 jobs.json。只用 Python 标准库。

    python3 tools/fetch_jobs.py                          # 按 apply/jobs.config.json 抓取，写到 apply/jobs.json
    python3 tools/fetch_jobs.py --previous old.json      # 抓取失败的公司沿用上次的数据，并保留岗位的首次发现日期
    python3 tools/fetch_jobs.py --only bytedance,baidu   # 只抓部分公司，调试用

GitHub Actions 每天跑一次（.github/workflows/jobs.yml），结果放在 jobs-data 分支。
"""

import argparse
import concurrent.futures
import html
import http.cookiejar
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CST = timezone(timedelta(hours=8))
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
JD_LIMIT = 1200


class Session:
    def __init__(self, base=''):
        self.base = base
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, url, data=None, headers=None, form=False, retries=2):
        if url.startswith('/'):
            url = self.base + url
        h = {'User-Agent': UA, 'Accept': 'application/json, text/plain, */*', 'Accept-Language': 'zh-CN,zh;q=0.9'}
        h.update(headers or {})
        body = None
        if data is not None:
            if form:
                body = urllib.parse.urlencode(data).encode()
                h.setdefault('Content-Type', 'application/x-www-form-urlencoded')
            else:
                body = json.dumps(data, ensure_ascii=False).encode()
                h.setdefault('Content-Type', 'application/json')
        for attempt in range(retries + 1):
            try:
                with self.opener.open(urllib.request.Request(url, body, h), timeout=25) as r:
                    text = r.read().decode('utf-8', 'replace')
                break
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                if attempt == retries or (isinstance(e, urllib.error.HTTPError) and e.code < 500 and e.code != 429):
                    raise
                time.sleep(2 * (attempt + 1))
        if 'html' in h['Accept'] and 'json' not in h['Accept']:
            return text
        try:
            return json.loads(text)
        except ValueError:
            raise RuntimeError('返回的不是 JSON：' + text[:120])

    def page(self, url):
        return self.call(url, headers={'Accept': 'text/html'})

    def cookie(self, name):
        for c in self.jar:
            if c.name == name:
                return urllib.parse.unquote(c.value)
        return ''


# ---------------- 工具 ----------------
def clean(s):
    s = html.unescape(str(s or ''))
    s = re.sub(r'<br\s*/?>|</p>|</li>', '\n', s, flags=re.I)
    s = re.sub(r'<[^>]+>', '', s)
    s = s.replace('\r', '').replace('\u00a0', ' ')
    s = re.sub(r'[ \t]+', ' ', s)
    s = '\n'.join(line.strip() for line in s.split('\n'))
    return re.sub(r'\n{2,}', '\n', s).strip()


def day(v):
    """把各家五花八门的时间格式统一成 YYYY-MM-DD。"""
    if v in (None, ''):
        return ''
    if isinstance(v, (int, float)) or (isinstance(v, str) and v.isdigit()):
        n = float(v)
        if n > 1e11:
            n /= 1000
        return datetime.fromtimestamp(n, CST).strftime('%Y-%m-%d')
    m = re.search(r'(\d{4})\D(\d{1,2})\D(\d{1,2})', str(v))
    if not m:
        return ''
    if 'T' in str(v) and str(v).endswith(('Z', '+00:00')):
        try:
            return datetime.fromisoformat(str(v).replace('Z', '+00:00')).astimezone(CST).strftime('%Y-%m-%d')
        except ValueError:
            pass
    return '%s-%02d-%02d' % (m.group(1), int(m.group(2)), int(m.group(3)))


def city(names):
    out = []
    for n in names or []:
        n = re.sub(r'(市|特别行政区)$', '', str(n or '').strip())
        if n and n not in out:
            out.append(n)
    return out


def job(company, jid, title, url, cities, desc='', req='', updated='', dept='', kind=''):
    jd = clean(desc)
    r = clean(req)
    if r:
        jd = (jd + '\n' if jd else '') + r
    return {
        'id': '%s:%s' % (company, jid), 'title': clean(title), 'url': url, 'cities': city(cities),
        'jd': jd[:JD_LIMIT], 'updated': day(updated), 'dept': clean(dept)[:60], 'kind': kind,
    }


# ---------------- 各家适配器 ----------------
# 每个适配器：search(session, keyword) -> 岗位列表；可选 setup(session)、detail(session, 岗位)。

def feishu(base, website_path, channel, portal_type, url_tpl):
    def setup(s):
        s.base = base
        s.hd = {'website-path': website_path, 'portal-channel': channel, 'portal-platform': 'pc', 'env': 'undefined',
                'Origin': base, 'Referer': base + '/'}
        s.call('/api/v1/csrf/token', {'portal_entrance': 1}, s.hd)
        s.hd['x-csrf-token'] = s.cookie('atsx-csrf-token')

    def search(s, kw, company):
        out = []
        for offset in (0, 50):
            d = s.call('/api/v1/search/job/posts', {
                'keyword': kw, 'limit': 50, 'offset': offset, 'job_category_id_list': [], 'tag_id_list': [],
                'location_code_list': [], 'subject_id_list': [], 'recruitment_id_list': [], 'portal_type': portal_type,
                'job_function_id_list': [], 'storefront_id_list': [], 'portal_entrance': 1}, s.hd)
            if d.get('code') != 0:
                raise RuntimeError(d.get('message') or d.get('code'))
            items = d['data']['job_post_list'] or []
            for x in items:
                cities = [c.get('name') for c in (x.get('city_list') or [])] or [(x.get('city_info') or {}).get('name')]
                rt = (x.get('recruit_type') or {})
                kind = ' '.join(filter(None, [rt.get('name'), ((rt.get('parent') or {}).get('name'))]))
                cat = (x.get('job_category') or {})
                out.append(job(company, x['id'], x.get('title'), url_tpl.format(id=x['id']), cities,
                               x.get('description'), x.get('requirement'), x.get('publish_time'),
                               ' / '.join(filter(None, [(cat.get('parent') or {}).get('name'), cat.get('name')])), kind))
            if len(items) < 50 or offset + 50 >= (d['data'].get('count') or 0):
                break
        return out
    return {'setup': setup, 'search': search}


def alibaba_like(base, url_prefix):
    def setup(s):
        s.base = base
        s.page(base + '/off-campus/position-list?lang=zh')
        s.tok = s.cookie('XSRF-TOKEN')

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call('/position/search?_csrf=' + urllib.parse.quote(s.tok), {
                'channel': 'group_official_site', 'language': 'zh', 'batchId': '', 'categories': '', 'deptCodes': [],
                'key': kw, 'pageIndex': page, 'pageSize': 50, 'regions': '', 'subCategories': '', 'shareType': '',
                'shareId': '', 'myReferralShareCode': ''}, {'Origin': base, 'Referer': base + '/off-campus/position-list?lang=zh'})
            if not d.get('success'):
                raise RuntimeError(d.get('errorMsg') or '请求失败')
            items = (d.get('content') or {}).get('datas') or []
            for x in items:
                out.append(job(company, x['id'], x.get('name'), url_prefix + str(x['id']), x.get('workLocations'),
                               x.get('description'), x.get('requirement'), x.get('modifyTime') or x.get('publishTime'),
                               ' / '.join(x.get('categories') or []), ' '.join(x.get('tags') or [])))
            if len(items) < 50:
                break
        return out
    return {'setup': setup, 'search': search}


def ant():
    base = 'https://talent.antgroup.com'

    def setup(s):
        s.page(base + '/off-campus')
        s.tok = s.cookie('XSRF-TOKEN') or s.cookie('ctoken')

    def search(s, kw, company):
        out = []
        for page in (1, 2, 3):
            if page > 1:
                time.sleep(1)
            d = s.call('https://hrcareersweb.antgroup.com/api/social/position/search?_csrf=' + urllib.parse.quote(s.tok),
                       {'channel': 'group_official_site', 'language': 'zh', 'key': kw, 'pageIndex': page, 'pageSize': 20},
                       {'Origin': base, 'Referer': base + '/'})
            if not d.get('success'):
                raise RuntimeError(d.get('errorMsg') or '请求失败')
            items = d.get('content') or []
            for x in items:
                out.append(job(company, x['id'], x.get('name'), base + '/off-campus-position?positionId=%s' % x['id'],
                               x.get('workLocations'), x.get('description'), x.get('requirement'), x.get('publishTime'),
                               ' / '.join(x.get('categories') or []), ' '.join(x.get('tags') or [])))
            if len(items) < 20:
                break
        return out
    return {'setup': setup, 'search': search, 'pause': 1.0}


def meituan():
    base = 'https://zhaopin.meituan.com'

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call(base + '/api/official/job/getJobList', {
                'page': {'pageNo': page, 'pageSize': 50}, 'jobShareType': '1', 'keywords': kw, 'cityList': [],
                'department': [], 'jfJgList': [], 'jobType': [{'code': '3', 'subCode': []}], 'typeCode': [], 'specialCode': []},
                {'Origin': base, 'Referer': base + '/web/social'})
            data = d.get('data') or {}
            items = data.get('list') or []
            for x in items:
                out.append(job(company, x['jobUnionId'], x.get('name'),
                               base + '/web/position/detail?jobUnionId=%s&highlightType=social' % x['jobUnionId'],
                               [c.get('name') for c in (x.get('cityList') or [])], x.get('jobDuty'), x.get('jobRequirement'),
                               x.get('refreshTime') or x.get('firstPostTime') or '',
                               ' / '.join(filter(None, [x.get('jobFamily'), x.get('jobFamilyGroup')] + [dp.get('name') for dp in (x.get('department') or [])][:1]))))
            if page >= ((data.get('page') or {}).get('totalPage') or 1):
                break
        return out
    return {'search': search}


def baidu():
    base = 'https://talent.baidu.com'

    def search(s, kw, company):
        out = []
        for page in (1, 2, 3):
            d = s.call(base + '/httservice/getPostListNew', {'recruitType': 'SOCIAL', 'pageSize': 20, 'keyWord': kw,
                                                            'curPage': page, 'projectType': ''},
                       {'Origin': base, 'Referer': base + '/jobs/social-list'}, form=True)
            if d.get('status') != 'ok':
                raise RuntimeError(d.get('message') or '请求失败')
            items = (d.get('data') or {}).get('list') or []
            for x in items:
                out.append(job(company, x['postId'], x.get('name'), base + '/jobs/detail/SOCIAL/' + x['postId'],
                               re.split(r'[,，、/]', x.get('workPlace') or ''), x.get('workContent'), x.get('serviceCondition'),
                               x.get('updateDate') or x.get('publishDate'), x.get('orgName') or x.get('postType')))
            if len(items) < 20:
                break
        return out
    return {'search': search}


def netease():
    base = 'https://hr.163.com'

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call(base + '/api/hr163/position/queryPage', {'currentPage': page, 'pageSize': 50, 'keyword': kw},
                       {'Origin': base, 'Referer': base + '/job-list.html'})
            if d.get('code') != 200:
                raise RuntimeError(d.get('msg') or '请求失败')
            data = d.get('data') or {}
            for x in data.get('list') or []:
                out.append(job(company, x['id'], x.get('name'), base + '/job-detail.html?id=%s&lang=zh' % x['id'],
                               x.get('workPlaceNameList'), x.get('description'), x.get('requirement'),
                               x.get('updateTime') or x.get('publishTime'), x.get('firstDepName') or x.get('firstPostTypeName'),
                               x.get('reqWorkYearsName') or ''))
            if page >= (data.get('pages') or 1):
                break
        return out
    return {'search': search}


def xiaohongshu():
    base = 'https://job.xiaohongshu.com'

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call(base + '/websiterecruit/position/pageQueryPosition',
                       {'recruitType': 'social', 'positionName': kw, 'pageNum': page, 'pageSize': 50},
                       {'Origin': base, 'Referer': base + '/social/position'})
            data = d.get('data') or {}
            for x in data.get('list') or []:
                out.append(job(company, x['positionId'], x.get('positionName'), base + '/social/position/%s' % x['positionId'],
                               re.split(r'[,，、]', x.get('workplace') or ''), x.get('duty'), x.get('qualification'),
                               x.get('publishTime')))
            if page >= (data.get('totalPage') or 1):
                break
        return out
    return {'search': search}


def mihoyo():  # 公开接口只返回校招 / 实习岗，暂不启用，保留以备接口变化
    api = 'https://ats.openout.mihoyo.com/ats-portal/v1/job'
    hd = {'Origin': 'https://jobs.mihoyo.com', 'Referer': 'https://jobs.mihoyo.com/'}

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call(api + '/list', {'pageNo': page, 'pageSize': 50, 'channelDetailIds': [1], 'hireType': 1, 'jobName': kw}, hd)
            data = d.get('data') or {}
            items = data.get('list') or []
            for x in items:
                kind = ' '.join(filter(None, [x.get('jobNature'), x.get('projectName'), x.get('objectName')]))
                j = job(company, x['id'], x.get('title'), 'https://jobs.mihoyo.com/#/position/%s' % x['id'],
                        [a.get('addressDetail') for a in (x.get('addressDetailList') or [])], kind=kind,
                        dept=x.get('competencyType'))
                j['_raw_id'] = x['id']
                out.append(j)
            if len(items) < 50:
                break
        return out

    def detail(s, j):
        d = s.call(api + '/info', {'id': j.pop('_raw_id'), 'channelDetailIds': [1], 'hireType': 1}, hd)
        x = d.get('data') or {}
        jd = clean(x.get('description'))
        if x.get('jobRequire'):
            jd += '\n' + clean(x.get('jobRequire'))
        j['jd'] = jd[:JD_LIMIT]
        j['updated'] = day(x.get('updateTime') or x.get('publishTime') or '')
    return {'search': search, 'detail': detail}


def tencent():
    base = 'https://careers.tencent.com'

    def search(s, kw, company):
        out = []
        for page in (1, 2):
            d = s.call(base + '/tencentcareer/api/post/Query?' + urllib.parse.urlencode({
                'timestamp': int(time.time() * 1000), 'keyword': kw, 'pageIndex': page, 'pageSize': 50,
                'language': 'zh-cn', 'area': 'cn'}))
            items = (d.get('Data') or {}).get('Posts') or []
            for x in items:
                out.append(job(company, x['PostId'], x.get('RecruitPostName'),
                               base + '/jobdesc.html?postId=' + x['PostId'], [x.get('LocationName')],
                               x.get('Responsibility'), '', x.get('LastUpdateTime'),
                               ' / '.join(filter(None, [x.get('BGName'), x.get('ProductName')])), x.get('RequireWorkYearsName') or ''))
            if len(items) < 50:
                break
        return out
    return {'search': search}


SOURCES = {
    'bytedance': ('字节跳动', feishu('https://jobs.bytedance.com', 'society', 'office', 2,
                                    'https://jobs.bytedance.com/experienced/position/{id}/detail')),
    'alibaba': ('阿里巴巴', alibaba_like('https://talent.alibaba.com', 'https://talent.alibaba.com/off-campus/position-detail?lang=zh&positionId=')),
    'amap': ('高德地图', alibaba_like('https://talent.amap.com', 'https://talent.amap.com/off-campus/position-detail?lang=zh&positionId=')),
    'ant': ('蚂蚁集团', ant()),
    'meituan': ('美团', meituan()),
    'baidu': ('百度', baidu()),
    'netease': ('网易', netease()),
    'xiaohongshu': ('小红书', xiaohongshu()),
    'xiaomi': ('小米', feishu('https://xiaomi.jobs.f.mioffice.cn', 'index', 'saas-career', 6,
                             'https://xiaomi.jobs.f.mioffice.cn/index/position/{id}/detail')),
    'nio': ('蔚来', feishu('https://nio.jobs.feishu.cn', 'index', 'saas-career', 6, 'https://nio.jobs.feishu.cn/index/position/{id}/detail')),
    'xpeng': ('小鹏汽车', feishu('https://xiaopeng.jobs.feishu.cn', 'index', 'saas-career', 6,
                             'https://xiaopeng.jobs.feishu.cn/index/position/{id}/detail')),
    'lixiang': ('理想汽车', feishu('https://li.jobs.feishu.cn', 'index', 'saas-career', 6, 'https://li.jobs.feishu.cn/index/position/{id}/detail')),
    'tencent': ('腾讯', tencent()),
}


# ---------------- 过滤与排序 ----------------
class Rules:
    def __init__(self, cfg):
        self.exclude_title = re.compile(cfg['exclude_title'], re.I)
        self.exclude_kind = re.compile(cfg['exclude_kind'], re.I)
        self.require_title = re.compile(cfg['require_title'], re.I)
        self.require_text = re.compile(cfg['require_text'], re.I)
        self.rank = [(re.compile(p, re.I), w) for p, w in cfg['rank_terms']]

    def keep(self, j):
        if self.exclude_title.search(j['title']) or (j['kind'] and self.exclude_kind.search(j['kind'])):
            return False
        return bool(self.require_title.search(j['title'])) and bool(self.require_text.search(j['title'] + '\n' + j['jd']))

    def score(self, j):
        text = j['title'] * 3 + '\n' + j['jd']
        return sum(w for p, w in self.rank if p.search(text))


def dedupe(jobs):
    """同一个岗位挂在多个编号或城市下时合并成一条，城市取并集。"""
    out = {}
    for j in jobs:
        k = (j['title'], j['jd'][:300])
        if k in out:
            for c in j['cities']:
                if c not in out[k]['cities']:
                    out[k]['cities'].append(c)
            out[k]['updated'] = max(out[k]['updated'], j['updated'])
        else:
            out[k] = j
    return list(out.values())


def crawl(key, keywords, rules, cap, log):
    company, ad = SOURCES[key]
    s = Session()
    t0 = time.time()
    try:
        if 'setup' in ad:
            ad['setup'](s)
        seen, errors = {}, []
        for kw in keywords:
            try:
                for j in ad['search'](s, kw, company):
                    seen.setdefault(j['id'], j)
            except Exception as e:  # 单个关键词失败不影响其他关键词
                errors.append('%s：%s' % (kw, e))
            time.sleep(ad.get('pause', 0.3))
        if not seen and errors:
            raise RuntimeError(errors[0])
        kept = dedupe(j for j in seen.values() if rules.keep(j))
        if 'detail' in ad:  # 列表里没有 JD 的，只对标题过关的补详情
            for j in kept:
                try:
                    ad['detail'](s, j)
                except Exception as e:
                    errors.append('详情 %s：%s' % (j['id'], e))
                time.sleep(0.2)
            kept = [j for j in kept if rules.keep(j)]
        for j in kept:
            j.pop('_raw_id', None)
            j['_rank'] = rules.score(j)
        kept.sort(key=lambda j: (j['_rank'], j['updated']), reverse=True)
        kept = kept[:cap]
        for j in kept:
            j.pop('_rank', None)
            j['company'] = company
            j['source'] = key
        log('%-12s %-6s 抓到 %4d 个，保留 %3d 个，%.0f 秒%s' % (key, company, len(seen), len(kept), time.time() - t0,
                                                     '（%d 个关键词出错）' % len(errors) if errors else ''))
        return {'id': key, 'name': company, 'ok': True, 'fetched': len(seen), 'count': len(kept),
                'errors': errors[:3]}, kept
    except Exception as e:
        log('%-12s %-6s 失败：%s' % (key, company, e))
        return {'id': key, 'name': company, 'ok': False, 'count': 0, 'error': str(e)[:200]}, []


def main(argv=None):
    ap = argparse.ArgumentParser(description='抓取社招岗位')
    ap.add_argument('--config', default=str(ROOT / 'apply' / 'jobs.config.json'))
    ap.add_argument('--out', default=str(ROOT / 'apply' / 'jobs.json'))
    ap.add_argument('--previous', help='上一次的 jobs.json：失败的公司沿用旧数据，并保留首次发现日期')
    ap.add_argument('--only', help='只抓这些公司，逗号分隔，如 bytedance,baidu')
    a = ap.parse_args(argv)

    cfg = json.loads(Path(a.config).read_text(encoding='utf-8'))
    rules = Rules(cfg)
    keys = [k for k, on in cfg['sources'].items() if on and k in SOURCES]
    if a.only:
        keys = [k for k in a.only.split(',') if k in SOURCES]
    prev = {}
    if a.previous and Path(a.previous).is_file():
        try:
            prev = json.loads(Path(a.previous).read_text(encoding='utf-8'))
        except ValueError:
            prev = {}
    prev_jobs = {j['id']: j for j in prev.get('jobs', [])}

    today = datetime.now(CST).strftime('%Y-%m-%d')
    sources, jobs = [], []
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        futs = [ex.submit(crawl, k, cfg['keywords'], rules, cfg['max_per_source'], lambda m: print(m, flush=True)) for k in keys]
        for f in futs:
            src, got = f.result()
            if not src['ok']:
                old = [j for j in prev_jobs.values() if j.get('source') == src['id']]
                if old:
                    src['stale'] = True
                    src['count'] = len(old)
                    got = old
            sources.append(src)
            jobs.extend(got)
    for j in jobs:
        j['first_seen'] = prev_jobs.get(j['id'], {}).get('first_seen') or today

    out = {'version': 1, 'generated': datetime.now(CST).isoformat(timespec='seconds'), 'keywords': cfg['keywords'],
           'sources': sources, 'jobs': jobs}
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    ok = sum(1 for s in sources if s['ok'])
    print('\n共 %d 个岗位，%d / %d 家成功，写入 %s（%.0f KB）' % (len(jobs), ok, len(sources), a.out, Path(a.out).stat().st_size / 1024))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())