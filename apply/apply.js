'use strict';
(async () => {
  const KEY = 'hanlu.jobhunt.v1';
  const SITE = 'https://hanluxq.github.io/';
  const REPO = 'hanluxq/hanluxq.github.io';
  const JOBS_URL = 'https://raw.githubusercontent.com/' + REPO + '/jobs-data/jobs.json';
  async function getJSON(urls) {
    for (const u of urls) {
      try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch (e) { /* 试下一个地址 */ }
    }
    return null;
  }
  const onPages = location.hostname.endsWith('github.io');
  const [SKILL_DATA, RES, JOBS, BM] = await Promise.all([
    getJSON(['skills.json']),
    getJSON(['../resume/branches.json']),
    getJSON(onPages ? [JOBS_URL] : ['jobs.json', JOBS_URL]),
    fetch('bookmarklet.js').then(r => (r.ok ? r.text() : '')).catch(() => '')
  ]);
  const STATUS = { todo: '待投', sent: '已投', test: '笔试', interview: '面试', offer: 'Offer', closed: '结束' };
  const ORDER = Object.keys(STATUS);
  const CHANNEL = { email: 'HR 邮箱', referral: '内推', portal: '官网', boss: 'BOSS 直聘', liepin: '猎聘', other: '其他' };
  const MAIL = ['email', 'referral'];
  const FOCUS = { arch: '高并发后台', search: '搜索召回', ai: 'AI 工程化' };
  const FOCUS_URL = { arch: SITE, search: SITE + '?focus=search', ai: SITE + '?focus=ai' };
  const FIELDS = ['company', 'title', 'city', 'channel', 'url', 'contactName', 'contactEmail', 'focus', 'resumeBranch', 'jd', 'notes', 'nextText', 'nextAt'];
  const PHONE = ['132', '7319', '9712'].join('');
  const LIB_ALL = [{"group":"互联网","items":[{"name":"快手","url":"https://zhaopin.kuaishou.cn/"},{"name":"京东","url":"https://zhaopin.jd.com/web/job/job_info_list/3"},{"name":"滴滴","url":"https://talent.didiglobal.com/social/list/1"},{"name":"拼多多","url":"https://careers.pddglobalhr.com/jobs"},{"name":"哔哩哔哩","url":"https://jobs.bilibili.com/social/positions"},{"name":"米哈游","url":"https://jobs.mihoyo.com/"},{"name":"华为","url":"https://career.huawei.com/"},{"name":"Shopee","url":"https://careers.shopee.cn/"}]},{"group":"AI 大模型","items":[{"name":"智谱","url":"https://zhipu-ai.jobs.feishu.cn/s/iBugTMGk"}]},{"group":"具身智能","items":[{"name":"傅利叶","url":"https://www.fftai.cn/","note":"官网首页，找“加入我们”"},{"name":"优必选","url":"https://www.ubtrobot.com/cn/","note":"官网首页，找“加入我们”"},{"name":"云深处","url":"https://www.deeprobotics.cn/","note":"官网首页，找“加入我们”"},{"name":"乐聚机器人","url":"https://www.lejurobot.com/","note":"官网首页，找“加入我们”"},{"name":"大疆","url":"https://we.dji.com/zh-CN/social"}]},{"group":"国企 / 金融科技","items":[{"name":"天翼云","url":"https://ctyun.hotjob.cn/"},{"name":"招银网络科技","url":"https://cmbntjob.cmbchina.com/pages/socialRecruit/index.html"},{"name":"建信金科","url":"https://job.ccb.com/"},{"name":"工银科技","url":"https://job.icbc.com.cn/"},{"name":"中国银联","url":"https://join.unionpay.com/"},{"name":"中国电子","url":"https://neitui.cestc.cn/"}]},{"group":"自动驾驶","items":[{"name":"地平线","url":"http://horizon.hotjob.cn/"},{"name":"文远知行","url":"https://www.weride.ai/","note":"官网首页，找“加入我们”"},{"name":"毫末智行","url":"https://www.haomo.ai/","note":"官网首页，找“加入我们”"}]}];

  const LIB = LIB_ALL;  // 只放没有公开接口、推荐岗位里抓不到的公司
  // 技能词典与简历同步脚本共用（apply/skills.json）；简历会哪些技能由所选分支决定（resume/branches.json）
  const SKILLS = ((SKILL_DATA && SKILL_DATA.skills) || []).map(s => ({ label: s.label, re: new RegExp(s.pattern, 'i'), track: s.track, w: s.weight }));
  const BRANCHES = (RES && RES.branches) || [];
  const haveCache = {};
  function haveSet(branch) {
    if (!haveCache[branch]) {
      const b = BRANCHES.find(x => x.name === branch) || BRANCHES.find(x => x.name === (RES && RES.public_branch));
      haveCache[branch] = new Set(b ? b.skills : []);
    }
    return haveCache[branch];
  }

  const HIGHLIGHTS = [
    { tracks: ['arch'], keys: ['高并发', '分布式', '消息队列', '存储', '性能优化', '日志 / 数据管道', '多线程 / 协程'],
      text: '从 0 建设并维护日均 10 亿条的日志数据管道：迁到 tRPC 协程，按体量分流 Pulsar/HDFS 与 COS，机器从 2240 核降到 240 核，峰值 1.9 万 QPS 下写入成功率 99.9999%',
      short: '独立建设日均 10 亿条的日志管道，机器成本降了 89%' },
    { tracks: ['arch'], keys: ['微服务 / RPC', '高并发', '稳定性 / 可观测', '网络编程'],
      text: '负责导航接入层与核心调度服务（日均 1 亿+ 请求），主导两个耦合模块拆分为独立服务，灰度加一键回滚，零事故上线',
      short: '负责日均 1 亿+ 请求的调度服务' },
    { tracks: ['search'], keys: ['搜索', '召回 / 排序', '倒排索引', '推荐系统'],
      text: '基于用户轨迹的召回引擎 Owner：用倒排索引组织海量历史路径，在线按起终点采样反查并替换结果，提升复杂场景召回率，第一发明人专利',
      short: '做过轨迹召回引擎（第一发明人专利）' },
    { tracks: ['search'], keys: ['地图 / 导航', '图算法', '召回 / 排序'],
      text: '伴随路线一致性召回：提出“分歧点回归主线”策略，把候选压平成一次矩阵批量算路，按绕路比与回归速度加权择优',
      short: '设计过路线召回的批量算路策略' },
    { tracks: ['ai'], keys: ['大模型', 'Agent', 'MCP / 工具调用', '上下文工程 / RAG', 'AI 工程化'],
      text: '导航日志分析 MCP Server Owner：用三级字段裁剪和结构化摘要，把 118 KB 的单条日志压成 LLM 能直接用的上下文，现支撑多个 Agent',
      short: '做过日志分析 MCP Server，支撑多个 Agent' },
    { tracks: ['ai'], keys: ['Agent', '大模型', 'AI 工程化'],
      text: '沉淀 6 个领域 Skill 和日志协议知识库，把排查经验变成 AI 可执行的流程',
      short: '沉淀了 6 个领域 Skill' },
    { tracks: [], keys: ['自动驾驶', 'ROS'],
      text: '毫末智行实习：基于 ROS bag 实现端到端链路时延统计工具，被算法和感知团队用于线下回归与版本对比',
      short: '在毫末智行做过 ROS 链路时延工具' },
    { tracks: [], keys: ['机器学习'],
      text: '研究生阶段研究机器学习可解释性，发表 IEEE REW 2023（第一作者）与 COMPSAC 2023 论文',
      short: '发表过 2 篇机器学习可解释性论文' }
  ];

  const TPL_LABEL = { emailSubject: '邮件主题', emailBody: '邮件正文', referralSubject: '内推邮件主题', referralBody: '内推消息', greeting: 'BOSS / 猎聘打招呼', intro: '官网自我介绍', followup: '跟进消息' };
  const DEFAULTS = {
    profile: { name: '韩璐', phone: PHONE, email: '935088241@qq.com', attachment: '韩璐-C++后端开发-简历.pdf', followDays: 7, resumeBranch: '' },
    templates: {
      emailSubject: '应聘{岗位}｜{姓名}｜腾讯地图 C++ 后端 {年限}',
      emailBody: '{称呼}您好：\n\n我是{姓名}，2024 年 7 月起在腾讯地图导航技术中心做 C++ 后端开发，想应聘{公司}的{岗位}。和这个岗位相关的经历有：\n\n{亮点}\n\n简历在附件里，更完整的项目说明在我的主页：{链接}\n期待有机会进一步沟通。\n\n{姓名}\n{电话}｜{邮箱}',
      referralSubject: '麻烦帮忙内推{公司}{岗位}',
      referralBody: '{称呼}你好！最近在看新机会，{公司}的{岗位}和我的方向挺对口，想麻烦你帮忙内推一下。\n\n我在腾讯地图做 C++ 后端 {年限}，主要做过：\n{亮点}\n\n简历附上，更多介绍在 {链接}。谢谢！\n\n{姓名}',
      greeting: '您好，我在腾讯地图做 C++ 后端 {年限}，{短亮点}。对{岗位}很感兴趣，方便的话想发您一份简历。',
      intro: 'C++ 后端开发 {年限}，在腾讯地图导航技术中心负责高并发服务架构与搜索召回引擎。和这个岗位相关的经历：{短亮点}。项目详情：{链接}',
      followup: '{称呼}您好：\n\n我在{投递日期}投递了{公司}的{岗位}，想了解一下目前的进展。如果已经有合适人选，也麻烦告知一声，谢谢！\n\n{姓名}｜{电话}'
    },
    pack: [
      ['姓名', '韩璐'], ['手机', PHONE], ['邮箱', '935088241@qq.com'], ['个人主页', SITE], ['GitHub', 'https://github.com/hanluxq'],
      ['最高学历', '北京工业大学（211）｜硕士｜计算机技术｜2021.09 - 2024.06'],
      ['本科', '河北师范大学｜学士｜计算机科学与技术｜2016.09 - 2020.06'],
      ['当前工作', '腾讯科技｜腾讯地图导航技术中心引擎架构组｜C++ 后端开发工程师｜2024.07 至今'],
      ['自我介绍（短）', '腾讯地图 C++ 后端开发，负责高并发服务架构与搜索召回引擎。从 0 建设日均 10 亿条的日志数据管道，机器成本降低 89%；主导两个在线召回引擎，均为第一发明人专利。'],
      ['自我介绍（长）', '2024 年硕士毕业于北京工业大学，加入腾讯地图导航技术中心做 C++ 后端开发，独立负责两条主线。架构侧，Owner 核心调度网关与日志数据管道：日均 10 亿条日志、峰值 1.9 万 QPS，通过协程化改造与分级存储，把机器从 2240 核降到 240 核，写入成功率 99.9999%。引擎侧，主导基于用户轨迹的召回、伴随路线一致性召回等在线系统，两项均为第一发明人专利。同时推进 AI 工程化，开发导航日志分析 MCP Server，支撑多个 Agent。希望继续做 C++ 后台或 AI 工程化方向。'],
      ['项目：日志数据管道重构', '做法：从 TAF 手动拼 JSON 迁到 tRPC-Cpp（Fiber 协程），改为 JCE 整体反序列化；小日志以 JSON 直写 Inlong（Pulsar）落 HDFS，大日志用 JCE 二进制加 zlib 压缩落 COS 并回写路径；版本切换期双版本索引表共存、按版本路由。结果：日均落盘 115 TB 降到 23 TB，机器 2240 核降到 240 核，峰值 1.9 万 QPS 下写入成功率 99.9999%。'],
      ['项目：基于用户轨迹的召回引擎', '做法：把海量历史轨迹组织成倒排索引，在线按起终点对采样反查，命中后用高置信度的真实路径替换原结果。结果：提升复杂场景召回率；第一发明人专利（CN 202511495577.9，已受理）。'],
      ['项目：导航日志分析 MCP Server', '背景：单条导航日志达 118 KB、单日数十条，远超 LLM 上下文窗口。做法：按类型做三级递归字段裁剪，提取结构化摘要与分位统计；用并发拉取和服务发现缓存解决串行拉取过慢。结果：成为多个 Agent 的标准化数据底座。'],
      ['奖项', '研究生一等学业奖学金、励志奖学金；蓝桥杯 C++ 省一等奖、国家三等奖'],
      ['论文与专利', 'Improving Requirements Classification Models Based on Explainable Requirements Concerns（IEEE REW 2023，第一作者）；Dealing with Explainability Requirements for Machine Learning Systems（IEEE COMPSAC 2023，第二作者）；发明专利 3 项（已公开 1 项、已受理 1 项、已提交 1 项）']
    ].map(([label, value]) => ({ label, value }))
  };

  // ---------- 工具 ----------
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ymd(new Date());
  const dayDiff = (a, b) => Math.round((new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 864e5);
  const ago = d => dayDiff(d, today());
  const md = d => Number(d.slice(5, 7)) + '月' + Number(d.slice(8, 10)) + '日';
  const normUrl = u => !u ? '' : /^https?:\/\//i.test(u) ? u : 'https://' + u;
  const isMail = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s || '');
  // 填模板，并在中文与英文、数字之间补空格（“应聘AI”→“应聘 AI”）
  const fill = (t, v) => String(t || '').replace(/\{([^{}]+)\}/g, (m, k) => (k in v ? v[k] : m))
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2').replace(/([A-Za-z0-9+%])([\u4e00-\u9fff])/g, '$1 $2');

  function years() {
    const n = new Date(), m = (n.getFullYear() - 2024) * 12 + n.getMonth() + 1 - 7;
    const y = Math.floor(m / 12), r = m % 12;
    if (y < 1) return m + ' 个月';
    return y + (r >= 6 ? ' 年半' : r > 0 ? ' 年多' : ' 年');
  }

  // ---------- JD 分析 ----------
  function analyze(jd, branch) {
    const text = jd || '', have = haveSet(branch || branchOf(null)), title = text.split('\n')[0];
    const hits = [], gaps = [], tracks = { arch: 0, search: 0, ai: 0, auto: 0 };
    let hw = 0, gw = 0;
    if (text.trim()) SKILLS.forEach(s => {
      if (!s.re.test(text)) return;
      if (have.has(s.label)) { hits.push(s.label); hw += s.w; } else { gaps.push(s.label); gw += s.w; }
      // 标题里出现的技能代表岗位的主方向，加倍计权
      if (s.track in tracks) tracks[s.track] += s.w * (title && s.re.test(title) ? 3 : 1);
    });
    const wOf = l => (SKILLS.find(s => s.label === l) || { w: 0 }).w;
    hits.sort((x, y) => wOf(y) - wOf(x));
    gaps.sort((x, y) => wOf(y) - wOf(x));
    const n = hits.length + gaps.length;
    // 后台是通用底色：搜索 / AI 方向只要不弱于后台就优先突出
    const best = tracks.ai >= tracks.search ? 'ai' : 'search';
    const focus = !n ? null : tracks[best] > 0 && tracks[best] >= tracks.arch ? best : 'arch';
    return { hits, gaps, tracks, focus, hw, gw, fit: hw - 0.6 * gw, // 覆盖率 × 证据量：JD 里命中的技能权重不到 14 时按比例打折，避免信息很少的 JD 也是 100%
      score: n >= 3 ? Math.round(100 * hw / (hw + gw) * Math.min(1, hw / 14)) : null };
  }
  const branchOf = j => (j && j.resumeBranch) || S.profile.resumeBranch || (RES && RES.public_branch) || '';
  const analyzeJob = j => analyze((j.title || '') + '\n' + (j.jd || ''), branchOf(j));
  const focusOf = (j, a) => (j.focus && j.focus !== 'auto' ? j.focus : a.focus || 'arch');
  function pick(a, focus) {
    const seen = new Set(a.hits.concat(a.gaps));
    return HIGHLIGHTS.map((h, i) => ({ h, i, s: h.keys.filter(k => seen.has(k)).length * 2 + (h.tracks.includes(focus) ? 1.5 : 0) }))
      .sort((x, y) => y.s - x.s || x.i - y.i).slice(0, 3).map(x => x.h);
  }
  function vars(j) {
    const a = analyzeJob(j), f = focusOf(j, a), hs = pick(a, f), P = S.profile;
    return {
      公司: j.company || '贵司', 岗位: j.title || '相关岗位', 称呼: j.contactName || '',
      亮点: hs.map(h => '· ' + h.text).join('\n'), 短亮点: hs.slice(0, 2).map(h => h.short).join('，'),
      链接: FOCUS_URL[f], 方向: FOCUS[f], 年限: years(), 姓名: P.name, 电话: P.phone, 邮箱: P.email,
      投递日期: j.appliedAt ? md(j.appliedAt) : '前段时间'
    };
  }
  function gen(j) {
    const v = vars(j), T = S.templates, ref = j.channel === 'referral';
    return Object.assign({
      subject: fill(ref ? T.referralSubject : T.emailSubject, v),
      body: fill(ref ? T.referralBody : T.emailBody, v),
      greeting: fill(T.greeting, v),
      intro: fill(T.intro, v)
    }, j.draft || {});
  }

  // ---------- 数据 ----------
  function load() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { d = {}; }
    return {
      jobs: Array.isArray(d.jobs) ? d.jobs : [],
      profile: Object.assign({}, DEFAULTS.profile, d.profile),
      templates: Object.assign({}, DEFAULTS.templates, d.templates),
      pack: Array.isArray(d.pack) ? d.pack : DEFAULTS.pack.map(p => Object.assign({}, p)),
      backupAt: d.backupAt || 0,
      hidden: Array.isArray(d.hidden) ? d.hidden : [],
      prefs: Object.assign({ cities: [], track: 'all', group: 'all', onlyNew: false, sort: 'fit', company: '' }, d.prefs),
      visitDay: d.visitDay || '', prevVisitDay: d.prevVisitDay || '',
      selected: Array.isArray(d.selected) ? d.selected : []
    };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('保存失败：' + e.message); }
  }
  let S = load();
  const sel = new Set((S.selected || []).filter(id => S.jobs.some(j => j.id === id)));
  let lastSel = [...sel].join(',');
  let current = 'rec', filter = 'active', openIdx = 0, fileMode = '', editing = null;

  const job = id => S.jobs.find(j => j.id === id);
  const selected = () => S.jobs.filter(j => sel.has(j.id));
  function newJob(o) {
    return Object.assign({ id: uid(), company: '', title: '', city: '', channel: 'portal', url: '', contactName: '', contactEmail: '', focus: 'auto', resumeBranch: '', srcId: '', jd: '', notes: '', status: 'todo', createdAt: today(), appliedAt: '', nextAt: '', nextText: '', followedAt: '', log: [], draft: null }, o);
  }
  function setStatus(j, st, how) {
    if (!j || j.status === st) return;
    j.status = st;
    if (st === 'sent' && !j.appliedAt) j.appliedAt = today();
    j.log.push({ t: today(), text: STATUS[st] + (how ? '（' + how + '）' : '') });
  }
  const needFollow = () => S.jobs.filter(j => j.status === 'sent' && j.appliedAt && ago(j.followedAt || j.appliedAt) >= (Number(S.profile.followDays) || 7));

  // ---------- 通用 UI ----------
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3600);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toast('已复制');
  }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function show(tab) {
    current = tab;
    $$('.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.panel').forEach(p => { p.hidden = p.id !== 'tab-' + tab; });
    history.replaceState(null, '', '#' + tab);
    render();
    scrollTo(0, 0);
  }
  function render() {
    const cur = [...sel].join(',');
    if (cur !== lastSel) { lastSel = cur; S.selected = [...sel]; save(); }
    $('#n-rec').textContent = newCount() || '';
    $('#n-jobs').textContent = S.jobs.filter(j => j.status !== 'closed').length || '';
    $('#n-sel').textContent = sel.size || '';
    $('#n-follow').textContent = needFollow().length || '';
    const stale = S.jobs.length >= 5 && Date.now() - S.backupAt > 7 * 864e5;
    $('#backup-banner').hidden = !stale;
    if (stale) $('#backup-msg').textContent = '岗位数据只存在本机浏览器，清缓存就会丢。' + (S.backupAt ? '上次备份是 ' + ago(ymd(new Date(S.backupAt))) + ' 天前。' : '还没有备份过。');
    ({ rec: renderRec, jobs: renderJobs, batch: renderBatch, follow: renderFollow, settings: renderSettings })[current]();
  }

  // ---------- 岗位池 ----------
  function inFilter(j) { return filter === 'all' || (filter === 'active' ? j.status !== 'closed' : j.status === filter); }
  function renderJobs() {
    const q = $('#q').value.trim().toLowerCase();
    const count = f => S.jobs.filter(j => f === 'all' || (f === 'active' ? j.status !== 'closed' : j.status === f)).length;
    $('#filters').innerHTML = [['active', '进行中'], ['all', '全部']].concat(ORDER.map(k => [k, STATUS[k]]))
      .map(([k, name]) => '<button class="chip" data-f="' + k + '" aria-pressed="' + (filter === k) + '">' + name + '<span>' + count(k) + '</span></button>').join('');
    const list = S.jobs.filter(j => inFilter(j) && (!q || [j.company, j.title, j.city, j.notes].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || String(b.createdAt).localeCompare(String(a.createdAt)));
    $('#rows').innerHTML = list.map(j => {
      const a = analyzeJob(j), f = focusOf(j, a);
      return '<tr data-id="' + j.id + '">' +
        '<td><input type="checkbox" class="pick" aria-label="选择 ' + esc(j.company + ' ' + j.title) + '"' + (sel.has(j.id) ? ' checked' : '') + '></td>' +
        '<td><b>' + esc(j.company) + '</b><span class="sub">' + (j.title ? esc(j.title) : '<em>岗位待填</em>') + (j.city ? '，' + esc(j.city) : '') + '</span></td>' +
        '<td><span class="ch ch-' + j.channel + '">' + CHANNEL[j.channel] + '</span></td>' +
        '<td>' + (a.score == null ? '<span class="muted">' + (j.jd ? '信息少' : '未贴 JD') + '</span>' : '<b class="num">' + a.score + '%</b>') + '<span class="sub">突出' + FOCUS[f] + '</span></td>' +
        '<td><select class="st" aria-label="状态">' + ORDER.map(k => '<option value="' + k + '"' + (j.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>').join('') + '</select></td>' +
        '<td class="num">' + (j.appliedAt || '<span class="muted">—</span>') + '</td>' +
        '<td><button class="b small edit" type="button">编辑</button></td></tr>';
    }).join('');
    $('#empty').hidden = S.jobs.length > 0;
    $('#jobs-table').hidden = S.jobs.length === 0;
    $('#none').hidden = !(S.jobs.length && !list.length);
    $('#sel-all').checked = list.length > 0 && list.every(j => sel.has(j.id));
    $('#selbar').hidden = sel.size === 0;
    $('#sel-n').textContent = sel.size;
  }

  // ---------- 岗位对话框 ----------
  function openJob(id) {
    editing = id || null;
    const j = id ? job(id) : newJob({}), f = $('#f-job');
    FIELDS.forEach(k => { f.elements[k].value = j[k] || ''; });
    if (!f.elements.focus.value) f.elements.focus.value = 'auto';
    if (!f.elements.channel.value) f.elements.channel.value = 'portal';
    f.elements.resumeBranch.innerHTML = branchOptions(true);
    f.elements.resumeBranch.value = j.resumeBranch || '';
    $('#d-job-title').textContent = id ? '编辑岗位' : '添加岗位';
    $('#b-del').hidden = !id;
    showAnalysis();
    $('#d-job').showModal();
  }
  function showAnalysis() {
    const f = $('#f-job'), br = f.elements.resumeBranch.value || branchOf(null), a = analyze(f.elements.title.value + '\n' + f.elements.jd.value, br), box = $('#analysis');
    if (!a.hits.length && !a.gaps.length) {
      box.innerHTML = '<p class="muted">贴入 JD 后，这里会列出简历命中的技能、JD 要求但简历没有的技能，以及投递时该突出哪条主线。</p>';
      return;
    }
    const fo = f.elements.focus.value !== 'auto' ? f.elements.focus.value : a.focus;
    box.innerHTML = '<p class="muted">按简历分支 ' + esc(br) + ' 分析</p><p><b>匹配度 ' + (a.score == null ? '：信息较少' : a.score + '%') + '</b>，建议突出<b>' + FOCUS[fo] + '</b>。</p>' +
      '<p>简历命中：' + (a.hits.length ? a.hits.map(t => '<span class="tag ok">' + esc(t) + '</span>').join('') : '无') + '</p>' +
      (a.gaps.length ? '<p>JD 要求、简历没写：' + a.gaps.map(t => '<span class="tag gap">' + esc(t) + '</span>').join('') + '面试前值得准备。</p>' : '');
  }
  function delJob() {
    if (!editing || !confirm('删除这个岗位？')) return;
    S.jobs = S.jobs.filter(j => j.id !== editing);
    sel.delete(editing); save(); $('#d-job').close(); render();
  }

  // ---------- 公司库 / 批量导入 ----------
  function openLib() {
    const have = new Set(S.jobs.map(j => j.company));
    $('#lib-list').innerHTML = LIB.map(g => '<fieldset><legend>' + esc(g.group) + '</legend>' + g.items.map(c =>
      '<label class="check"><input type="checkbox" value="' + esc(c.name) + '"' + (have.has(c.name) ? ' disabled' : '') + '>' + esc(c.name) +
      (have.has(c.name) ? '<small>已添加</small>' : c.note ? '<small>首页</small>' : '') + '</label>').join('') + '</fieldset>').join('');
    $('#d-lib').showModal();
  }
  function libAdd() {
    const all = LIB.flatMap(g => g.items);
    const names = $$('#lib-list input:checked').map(i => i.value);
    if (!names.length) { toast('先勾选公司'); return; }
    names.forEach(n => { const c = all.find(x => x.name === n); S.jobs.push(newJob({ company: c.name, url: c.url, channel: 'portal', notes: c.note || '' })); });
    save(); $('#d-lib').close(); filter = 'active'; render();
    toast('已添加 ' + names.length + ' 家公司。点“编辑”补上具体岗位和 JD，匹配会更准');
  }
  const CH_ALIAS = { 'hr邮箱': 'email', '邮箱': 'email', '邮件': 'email', 'email': 'email', '内推': 'referral', '官网': 'portal', 'boss': 'boss', 'boss直聘': 'boss', '猎聘': 'liepin', '其他': 'other' };
  function parseImport(text) {
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
      .map(l => l.split(/\t|,|，/).map(s => s.trim()))
      .filter(c => c[0] && c[0] !== '公司')
      .map(([company, title, ch, link, contactName]) => {
        link = link || '';
        const mail = link.includes('@') && !/^https?:/i.test(link);
        const channel = CH_ALIAS[String(ch || '').toLowerCase().replace(/\s/g, '')] || (mail ? 'email' : 'portal');
        return { company, title: title || '', channel, url: mail ? '' : normUrl(link), contactEmail: mail ? link : '', contactName: contactName || '' };
      });
  }
  function previewImport() {
    const list = parseImport($('#imp-text').value);
    $('#imp-preview').textContent = list.length ? '识别到 ' + list.length + ' 个岗位：' + list.slice(0, 4).map(x => x.company + (x.title ? ' · ' + x.title : '') + '（' + CHANNEL[x.channel] + '）').join('、') + (list.length > 4 ? ' 等' : '') : '';
    $('#b-imp').disabled = !list.length;
  }
  function doImport() {
    const list = parseImport($('#imp-text').value);
    list.forEach(o => S.jobs.push(newJob(o)));
    save(); $('#d-import').close(); render(); toast('已导入 ' + list.length + ' 个岗位');
  }

  // ---------- 批量投递 ----------
  const queue = () => selected().filter(j => j.url);
  function renderBatch() {
    const list = selected();
    $('#batch-empty').hidden = list.length > 0;
    $('#batch-body').hidden = !list.length;
    if (!list.length) return;
    const q = queue(), mails = list.filter(j => MAIL.includes(j.channel));
    const ob = $('#b-open-next');
    ob.disabled = !q.length || openIdx >= q.length;
    ob.textContent = !q.length ? '选中的岗位都没有链接' : openIdx >= q.length ? '投递页已全部打开' : '打开下一个投递页（' + (openIdx + 1) + ' / ' + q.length + '）';
    $('#b-outbox').disabled = !mails.length;
    const byCh = Object.keys(CHANNEL).map(k => [k, list.filter(j => j.channel === k).length]).filter(x => x[1]);
    $('#batch-hint').textContent = '已选 ' + list.length + ' 个岗位：' + byCh.map(x => CHANNEL[x[0]] + ' ' + x[1]).join('，') + '。文字都可以直接改，改动会自动保存。';
    $('#how-mail').hidden = !mails.length;
    $('#kc-email').textContent = S.profile.email;
    $('#pack').hidden = !list.some(j => j.channel === 'portal' || j.channel === 'other');
    $('#pack-list').innerHTML = S.pack.map((p, i) => '<div class="pack-row"><span class="pack-label">' + esc(p.label) + '</span><span class="pack-val" title="' + esc(p.value) + '">' + esc(p.value) + '</span><button class="b small" type="button" data-pack="' + i + '">复制</button></div>').join('');
    $('#cards').innerHTML = list.map(card).join('');
  }
  function openLink(j, label) {
    return j.url ? '<a class="b" href="' + esc(j.url) + '" target="_blank" rel="noopener">' + label + '</a>' : '';
  }
  function card(j) {
    const a = analyzeJob(j), f = focusOf(j, a), d = gen(j), done = j.status !== 'todo';
    let body;
    if (MAIL.includes(j.channel)) {
      body = '<label>收件人<input data-k="contactEmail" type="email" value="' + esc(j.contactEmail) + '" placeholder="' + (j.channel === 'referral' ? '内推人邮箱（可选，不填就复制后用微信发）' : 'HR 邮箱') + '"></label>' +
        '<label>主题<input data-d="subject" value="' + esc(d.subject) + '"></label>' +
        '<label>正文<textarea data-d="body" rows="12">' + esc(d.body) + '</textarea></label>' +
        '<div class="row"><button class="b copy" type="button" data-c="body">复制正文</button><button class="b mailto" type="button">用邮件客户端打开</button>' + openLink(j, '打开岗位页') + '</div>';
    } else if (j.channel === 'boss' || j.channel === 'liepin') {
      const n = d.greeting.length;
      body = '<label>打招呼 <span class="count' + (n > 120 ? ' over' : '') + '">' + n + ' 字</span><textarea data-d="greeting" rows="3">' + esc(d.greeting) + '</textarea></label>' +
        '<div class="row"><button class="b copy" type="button" data-c="greeting">复制</button>' + openLink(j, '打开岗位页') + '<span class="muted">平台不允许自动群发，复制后在 App 里手动发送。</span></div>';
    } else {
      body = '<label>这个岗位用的自我介绍（贴到“自我评价 / 附加信息”）<textarea data-d="intro" rows="4">' + esc(d.intro) + '</textarea></label>' +
        '<div class="row"><button class="b copy" type="button" data-c="intro">复制</button>' + (openLink(j, '打开投递页') || '<span class="muted">还没有投递链接，点“编辑”补上。</span>') + '</div>';
    }
    return '<article class="card' + (done ? ' done' : '') + '" data-id="' + j.id + '">' +
      '<header><div><h3>' + esc(j.company) + (j.title ? ' · ' + esc(j.title) : '') + '</h3>' +
      '<p class="muted">' + CHANNEL[j.channel] + ' · ' + STATUS[j.status] + (a.score != null ? ' · 匹配 ' + a.score + '%' : '') + ' · 主页突出' + FOCUS[f] + (MAIL.includes(j.channel) ? ' · 附件用简历分支 ' + esc(branchOf(j)) : '') + '</p>' +
      (a.gaps.length ? '<p class="gapline">JD 要求、简历没写：' + esc(a.gaps.join('、')) + '</p>' : '') + '</div>' +
      '<div class="row"><button class="b small edit" type="button">编辑</button><button class="b small regen" type="button"' + (j.draft ? '' : ' hidden') + '>恢复自动生成</button>' +
      '<button class="b small primary done-btn" type="button"' + (done ? ' disabled' : '') + '>' + (done ? '已投递' : '标记已投') + '</button></div></header>' + body + '</article>';
  }
  function openNext() {
    const q = queue();
    if (openIdx >= q.length) return;
    window.open(q[openIdx].url, '_blank', 'noopener');
    openIdx++; renderBatch();
  }
  function outbox() {
    const ok = [], skipped = [];
    selected().filter(j => MAIL.includes(j.channel)).forEach(j => {
      if (j.status !== 'todo') skipped.push(j.company + '（已投）');
      else if (!isMail(j.contactEmail)) skipped.push(j.company + '（缺邮箱）');
      else { const d = gen(j); ok.push({ id: j.id, to: j.contactEmail, subject: d.subject, body: d.body, company: j.company, title: j.title, resume_branch: branchOf(j) }); }
    });
    if (!ok.length) { toast('没有可导出的邮件：' + skipped.join('、')); return; }
    download('outbox-' + today().replace(/-/g, '') + '.json', JSON.stringify({ version: 1, created: new Date().toISOString(), from_name: S.profile.name, from_email: S.profile.email, attachment_name: S.profile.attachment, resume: RES ? { repo: RES.repo, path: RES.pdf || 'resume.pdf', branch: branchOf(null) } : null, items: ok }, null, 2));
    toast('已导出 ' + ok.length + ' 封' + (skipped.length ? '，跳过 ' + skipped.join('、') : '') + '。下一步用 send_mail.py 发送');
  }
  function markAll() {
    const list = selected().filter(j => j.status === 'todo');
    if (!list.length) { toast('选中的岗位都已经投过了'); return; }
    if (!confirm('把 ' + list.length + ' 个岗位标记为已投？')) return;
    list.forEach(j => setStatus(j, 'sent', CHANNEL[j.channel]));
    save(); render();
  }

  // ---------- 推荐岗位 ----------
  const REC = JOBS && Array.isArray(JOBS.jobs) ? JOBS.jobs : [];
  const CITY_LOCK = (JOBS && JOBS.cities) || [];  // 抓取时已按城市过滤（apply/jobs.config.json 的 cities）
  const recSel = new Set();
  let recLimit = 30, recCache = null, recCacheBranch = null;
  const baseline = REC.reduce((m, r) => (!m || r.first_seen < m ? r.first_seen : m), '');
  (function visit() {
    if (S.visitDay !== today()) {
      S.prevVisitDay = S.visitDay || '';
      S.visitDay = today();
      save();
    }
  })();
  const isNew = r => r.first_seen > baseline && r.first_seen > S.prevVisitDay;
  const poolIds = () => new Set(S.jobs.map(j => j.srcId).filter(Boolean));
  function scored() {
    const br = branchOf(null);
    if (!recCache || recCacheBranch !== br) {
      recCacheBranch = br;
      recCache = REC.map(r => ({ r, a: analyze(r.title + '\n' + r.jd, br) }));
    }
    return recCache;
  }
  function newCount() {
    const hidden = new Set(S.hidden);
    return REC.filter(r => isNew(r) && !hidden.has(r.id)).length;
  }
  function recList() {
    const P = S.prefs, q = $('#rq').value.trim().toLowerCase(), hidden = new Set(S.hidden);
    const list = scored().filter(({ r, a }) => !hidden.has(r.id) &&
      (P.group === 'all' || r.group === P.group) &&
      (!P.company || r.company === P.company) &&
      (CITY_LOCK.length || !P.cities.length || !r.cities.length || r.cities.some(c => P.cities.includes(c))) &&
      (P.track === 'all' || a.focus === P.track) &&
      (!P.onlyNew || isNew(r)) &&
      (!q || (r.title + ' ' + r.company + ' ' + r.cities.join(' ') + ' ' + r.dept + ' ' + r.jd).toLowerCase().includes(q)));
    if (P.sort === 'new') list.sort((x, y) => (y.r.first_seen + y.r.updated).localeCompare(x.r.first_seen + x.r.updated));
    else list.sort((x, y) => (y.a.score == null ? -1 : y.a.score) - (x.a.score == null ? -1 : x.a.score) || y.a.hw - x.a.hw || y.r.updated.localeCompare(x.r.updated));
    return list;
  }
  function when2(iso) {
    const d = iso.slice(0, 10), t = iso.slice(11, 16), n = ago(d);
    return (n === 0 ? '今天' : n === 1 ? '昨天' : n + ' 天前') + ' ' + t;
  }
  function renderRec() {
    const has = REC.length > 0;
    $('#rec-empty').hidden = has;
    $('#rec-body').hidden = !has;
    if (!has) {
      $('#rec-empty-why').textContent = JOBS ? '数据文件里还没有岗位。' : '还没读到岗位数据。推送到 GitHub 后，每天的定时任务会抓取并生成；也可以在本地运行 python3 tools/fetch_jobs.py。';
      return;
    }
    const P = S.prefs, src = JOBS.sources || [], ok = src.filter(s => s.ok);
    const failed = src.filter(s => !s.ok);
    $('#rec-status').innerHTML = '每天自动从 <b>' + ok.length + '</b> 个招聘渠道抓取社招岗位（覆盖 <b>' + new Set(REC.map(r => r.company)).size + '</b> 家公司），上次更新 ' + esc(when2(JOBS.generated)) +
      '。' + (CITY_LOCK.length ? '只收录<b>' + esc(CITY_LOCK.join('、')) + '</b>的岗位（有 ' + REC.filter(r => !r.cities.length).length + ' 个招聘页没写城市，也保留了）。' : '') + '按简历分支 <b>' + esc(branchOf(null)) + '</b> 计算匹配度。' + (failed.length ? ' <span class="warn-text">' + failed.map(s => esc(s.name)).join('、') + ' 这次没抓到' + (failed.some(s => s.stale) ? '，沿用上次的数据' : '') + '。</span>' : '');
    $('#rec-sources').innerHTML = src.map(s => '<li>' + esc(s.name) + '：' + (s.ok ? s.count + ' 个' + (s.fetched ? '（抓到 ' + s.fetched + ' 个，过滤后保留）' : '') : '失败' + (s.stale ? '，沿用上次 ' + s.count + ' 个' : '') + '，' + esc(s.error || '')) + '</li>').join('') +
      '<li>关键词：' + esc((JOBS.keywords || []).join('、')) + '。改 apply/jobs.config.json 可以调整关键词、公司和过滤规则。</li>';
    const companies = {}, cities = {};
    REC.forEach(r => { companies[r.company] = (companies[r.company] || 0) + 1; r.cities.forEach(c => { cities[c] = (cities[c] || 0) + 1; }); });
    $('#rc').innerHTML = '<option value="">全部公司（' + REC.length + '）</option>' + Object.keys(companies).filter(c => P.group === 'all' || REC.some(r => r.company === c && r.group === P.group)).sort((a, b) => companies[b] - companies[a]).map(c => '<option value="' + esc(c) + '"' + (P.company === c ? ' selected' : '') + '>' + esc(c) + '（' + companies[c] + '）</option>').join('');
    const topCities = Object.keys(cities).sort((a, b) => cities[b] - cities[a]).slice(0, 8);
    P.cities.forEach(c => { if (!topCities.includes(c)) topCities.push(c); });
    $('#rec-cities').hidden = CITY_LOCK.length > 0;
    $('#rec-cities').innerHTML = '<button class="chip" data-city="" aria-pressed="' + !P.cities.length + '">不限城市</button>' + topCities.map(c => '<button class="chip" data-city="' + esc(c) + '" aria-pressed="' + P.cities.includes(c) + '">' + esc(c) + '</button>').join('');
    const groups = {};
    REC.forEach(r => { if (r.group) groups[r.group] = (groups[r.group] || 0) + 1; });
    const gOrder = ['具身智能', 'AI 大模型', '自动驾驶', '大厂', '国企'].filter(g => groups[g]);
    $('#rec-groups').innerHTML = '<button class="chip" data-group="all" aria-pressed="' + (P.group === 'all') + '">全部公司</button>' +
      gOrder.map(g => '<button class="chip" data-group="' + esc(g) + '" aria-pressed="' + (P.group === g) + '">' + esc(g) + '<span>' + groups[g] + '</span></button>').join('');
    $('#rec-tracks').innerHTML = [['all', '全部方向']].concat(Object.keys(FOCUS).map(k => [k, FOCUS[k]])).map(([k, n]) => '<button class="chip" data-track="' + k + '" aria-pressed="' + (P.track === k) + '">' + n + '</button>').join('');
    $('#r-new').checked = P.onlyNew;
    $('#r-sort').value = P.sort;
    const list = recList(), pool = poolIds(), shown = list.slice(0, recLimit);
    $('#rec-count').textContent = '符合条件 ' + list.length + ' 个' + (S.hidden.length ? '，已隐藏 ' + S.hidden.length + ' 个' : '');
    $('#rec-unhide').hidden = !S.hidden.length;
    $('#rec-list').innerHTML = shown.map(({ r, a }) => {
      const inPool = pool.has(r.id);
      return '<li class="rec' + (inPool ? ' in' : '') + '" data-id="' + esc(r.id) + '">' +
        '<input type="checkbox" class="pick-rec" aria-label="选择 ' + esc(r.company + ' ' + r.title) + '"' + (recSel.has(r.id) ? ' checked' : '') + (inPool ? ' disabled' : '') + '>' +
        '<div class="rec-main"><a class="rec-title" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' + (isNew(r) ? '<span class="new">新</span>' : '') +
        '<p class="rec-meta">' + esc(r.company) + (r.group && r.group !== '大厂' ? '<span class="grp">' + esc(r.group) + '</span>' : '') + ' · ' + (r.cities.length ? esc(r.cities.slice(0, 3).join('、')) + (r.cities.length > 3 ? ' 等' : '') : '城市未注明') + (r.salary ? ' · ' + esc(r.salary) : '') + (r.updated ? ' · 更新于 ' + esc(r.updated) : '') + (r.dept ? ' · ' + esc(r.dept) : '') + '</p>' +
        '<p class="rec-tags">' + a.hits.slice(0, 6).map(t => '<span class="tag ok">' + esc(t) + '</span>').join('') + a.gaps.slice(0, 3).map(t => '<span class="tag gap">缺 ' + esc(t) + '</span>').join('') + '</p>' +
        '<details class="rec-jd"><summary>岗位描述</summary><p>' + esc(r.jd) + '</p></details></div>' +
        '<div class="rec-side"><b class="num">' + (a.score == null ? '—' : a.score + '%') + '</b><span>' + (a.focus ? '突出' + FOCUS[a.focus] : '') + '</span>' +
        (inPool ? '<span class="in-pool">已在岗位池</span>' : '<button class="b small rec-hide" type="button">不感兴趣</button>') + '</div></li>';
    }).join('');
    $('#rec-more').hidden = list.length <= recLimit;
    $('#rec-more').textContent = '再显示 ' + Math.min(30, list.length - recLimit) + ' 个（还有 ' + (list.length - recLimit) + ' 个）';
    $('#rec-none').hidden = list.length > 0;
    $('#recbar').hidden = recSel.size === 0;
    $('#rec-sel-n').textContent = recSel.size;
  }
  function addRecs(goBatch) {
    const pool = poolIds(), added = [], ids = [];
    REC.filter(r => recSel.has(r.id)).forEach(r => {
      let j = pool.has(r.id) ? S.jobs.find(x => x.srcId === r.id) : null;
      if (!j) {
        j = newJob({ company: r.company, title: r.title, city: r.cities.join('、'), channel: 'portal', url: r.url, jd: r.jd, srcId: r.id });
        S.jobs.push(j); added.push(j);
      }
      ids.push(j.id);
    });
    recSel.clear(); save();
    if (goBatch) { sel.clear(); ids.forEach(id => sel.add(id)); openIdx = 0; show('batch'); }
    else render();
    toast('已加入岗位池 ' + added.length + ' 个' + (goBatch ? '，投递材料已生成' : ''));
  }

  // ---------- 简历分支 ----------
  function branchOptions(withDefault) {
    const pub = RES && RES.public_branch;
    return (withDefault ? '<option value="">跟随默认（' + esc(branchOf(null)) + '）</option>' : '') +
      BRANCHES.map(b => '<option value="' + esc(b.name) + '">' + esc(b.name) + '（' + esc(b.date) + (b.name === pub ? '，主页公开' : '') + '）</option>').join('');
  }
  function renderResume() {
    const box = $('#set-resume');
    if (!RES) { box.innerHTML = '<p class="warn-text">没读到 resume/branches.json。推送到 GitHub 后，“同步简历”定时任务会生成它。</p>'; return; }
    const cur = branchOf(null), pub = RES.public_branch;
    box.innerHTML = '<p class="help">来自私有仓库 <b>' + esc(RES.repo) + '</b>，GitHub Actions 每 6 小时同步一次' + (RES.checked ? '（上次 ' + esc(RES.checked.slice(0, 16).replace('T', ' ')) + '）' : '') + '。所选分支决定两件事：按它写的技能计算岗位匹配度；导出的发件箱让 send_mail.py 附上这个分支的 PDF。</p>' +
      '<label>工作台使用的分支<select id="res-branch">' + branchOptions(false) + '</select></label>' +
      '<table class="res-table"><thead><tr><th>分支</th><th>最后提交</th><th>识别到的技能</th></tr></thead><tbody>' +
      BRANCHES.map(b => '<tr' + (b.name === cur ? ' class="cur"' : '') + '><td><b>' + esc(b.name) + '</b>' + (b.name === pub ? ' <span class="badge">主页</span>' : '') + '</td><td>' + esc(b.date) + '<span class="sub">' + esc(b.subject) + '</span></td><td title="' + esc(b.skills.join('、')) + '">' + b.skills.length + ' 项</td></tr>').join('') +
      '</tbody></table>' +
      '<p class="help">主页上的简历 PDF 用的是 <b>' + esc(pub) + '</b>@' + esc(RES.public_sha || '') + '。</p>' +
      (cur !== pub ? '<div class="row"><button class="b small" type="button" data-act="res-publish">把主页简历也换成 ' + esc(cur) + '</button></div>' : '');
    $('#res-branch').value = cur;
  }
  function publishBranch() {
    const cur = branchOf(null);
    copy('gh workflow run resume.yml -R ' + REPO + ' -f branch=' + cur);
    window.open('https://github.com/' + REPO + '/actions/workflows/resume.yml', '_blank', 'noopener');
    toast('已复制命令，在终端运行即可；也可以在刚打开的页面点 Run workflow，填分支名 ' + cur);
  }

  // ---------- 跟进 ----------
  function when(dt) {
    const d = dayDiff(today(), dt), t = dt.length > 10 ? ' ' + dt.slice(11, 16) : '';
    return (d === 0 ? '今天' : d === 1 ? '明天' : d > 0 ? d + ' 天后' : '已过去 ' + (-d) + ' 天') + t;
  }
  function item(j, info, actions) {
    return '<div class="f-item" data-id="' + j.id + '"><div><b>' + esc(j.company) + '</b> ' + esc(j.title) + '<span class="sub">' + info + '</span></div><div class="row">' + actions + '</div></div>';
  }
  function renderFollow() {
    const total = S.jobs.length, out = S.jobs.filter(j => j.status !== 'todo').length;
    const reply = S.jobs.filter(j => ['test', 'interview', 'offer'].includes(j.status)).length;
    $('#summary').textContent = total ? '共 ' + total + ' 个岗位，投出 ' + out + ' 个，进入笔试 / 面试 / Offer ' + reply + ' 个' + (out ? '（' + Math.round(reply / out * 100) + '%）' : '') + '。' : '还没有岗位。';
    $('#funnel').innerHTML = ORDER.map(k => {
      const n = S.jobs.filter(j => j.status === k).length;
      return '<div class="f-row"><span>' + STATUS[k] + '</span><span class="f-bar"><i style="width:' + (total ? n / total * 100 : 0) + '%"></i></span><b class="num">' + n + '</b></div>';
    }).join('');
    const days = Number(S.profile.followDays) || 7, nf = needFollow();
    $('#follow-list').innerHTML = nf.length ? nf.map(j => item(j, '投递 ' + ago(j.appliedAt) + ' 天' + (j.followedAt ? '，上次跟进是 ' + ago(j.followedAt) + ' 天前' : '，还没跟进过') + '，' + CHANNEL[j.channel],
      '<button class="b small fu-copy" type="button">复制跟进消息</button><button class="b small fu-done" type="button">已跟进</button><button class="b small edit" type="button">编辑</button>')).join('')
      : '<p class="muted">暂时没有。投出满 ' + days + ' 天还没进展的岗位会出现在这里。</p>';
    const up = S.jobs.filter(j => j.nextAt && j.status !== 'closed').sort((a, b) => a.nextAt.localeCompare(b.nextAt));
    $('#upcoming').innerHTML = up.length ? up.map(j => item(j, esc(j.nextText || '下一步') + '：' + when(j.nextAt), '<button class="b small edit" type="button">编辑</button>')).join('')
      : '<p class="muted">在岗位里填上“下一步”和时间（比如二面），会按时间排在这里。</p>';
  }
  function importLog(data) {
    const arr = Array.isArray(data) ? data : (data && data.items) || [];
    let n = 0;
    arr.forEach(r => {
      const j = job(r.id);
      if (j && r.status === 'sent' && j.status === 'todo') { setStatus(j, 'sent', '邮件'); j.appliedAt = String(r.time || today()).slice(0, 10); n++; }
    });
    save(); render();
    toast(n ? '已把 ' + n + ' 个岗位更新为“已投”' : '没有需要更新的岗位（可能已经导入过）');
  }
  function csv() {
    const cols = [['公司', 'company'], ['岗位', 'title'], ['城市', 'city'], ['渠道', j => CHANNEL[j.channel]], ['状态', j => STATUS[j.status]], ['投递日期', 'appliedAt'], ['联系人', 'contactName'], ['邮箱', 'contactEmail'], ['链接', 'url'],
      ['JD 匹配', j => { const s = analyzeJob(j).score; return s == null ? '' : s + '%'; }], ['下一步', 'nextText'], ['下一步时间', 'nextAt'], ['备注', 'notes']];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [cols.map(c => q(c[0])).join(',')].concat(S.jobs.map(j => cols.map(c => q(typeof c[1] === 'function' ? c[1](j) : j[c[1]])).join(',')));
    download('投递记录-' + today() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  // ---------- 设置 ----------
  function renderSettings() {
    const P = S.profile;
    $('#set-profile').innerHTML = [['name', '姓名'], ['phone', '电话'], ['email', '发件邮箱'], ['attachment', '附件显示的文件名'], ['followDays', '投出几天没进展就提醒跟进']].map(([k, l]) =>
      '<label>' + l + '<input data-p="' + k + '" value="' + esc(P[k]) + '"' + (k === 'followDays' ? ' type="number" min="1" max="60"' : '') + '></label>').join('');
    $('#set-tpl').innerHTML = Object.keys(TPL_LABEL).map(k => {
      const long = !/Subject/.test(k);
      return '<div class="tpl"><label>' + TPL_LABEL[k] + (long ? '<textarea data-t="' + k + '" rows="' + (/Body|followup/.test(k) ? 9 : 3) + '">' + esc(S.templates[k]) + '</textarea>' : '<input data-t="' + k + '" value="' + esc(S.templates[k]) + '">') +
        '</label><button class="b small reset-t" type="button" data-t="' + k + '"' + (S.templates[k] === DEFAULTS.templates[k] ? ' hidden' : '') + '>恢复默认</button></div>';
    }).join('');
    $('#set-pack').innerHTML = S.pack.map((p, i) => '<div class="pack-edit" data-i="' + i + '"><input data-pk="label" value="' + esc(p.label) + '" aria-label="字段名">' +
      '<textarea data-pk="value" rows="' + (p.value.length > 60 ? 4 : 1) + '" aria-label="' + esc(p.label) + '">' + esc(p.value) + '</textarea><button class="b small del-pack" type="button">删除</button></div>').join('');
    renderResume();
    $('#backup-info').textContent = (S.backupAt ? '上次备份：' + ymd(new Date(S.backupAt)) + '。' : '还没有备份过。') + '数据只存在这个浏览器，换电脑或清缓存前记得导出。';
  }
  function backup() {
    S.backupAt = Date.now(); save();
    download('投递工作台备份-' + today() + '.json', JSON.stringify(S, null, 2));
    render();
  }
  function resetAll() {
    if (!confirm('清空全部岗位、模板和设置？')) return;
    if (!confirm('真的清空吗？没有备份就找不回来了。')) return;
    localStorage.removeItem(KEY); S = load(); sel.clear(); openIdx = 0; render(); toast('已清空');
  }

  // ---------- 事件 ----------
  const ACT = {
    add: () => openJob(), lib: openLib, backup, csv, 'lib-add': libAdd, 'imp-go': doImport, 'del-job': delJob,
    import: () => { $('#imp-text').value = ''; previewImport(); $('#d-import').showModal(); },
    restore: () => { fileMode = 'backup'; $('#file').click(); },
    'import-log': () => { fileMode = 'log'; $('#file').click(); },
    gen: () => { openIdx = 0; show('batch'); }, 'to-jobs': () => show('jobs'),
    'clear-sel': () => { sel.clear(); openIdx = 0; render(); },
    'open-next': openNext, outbox, 'mark-all': markAll,
    'add-pack': () => { S.pack.push({ label: '新字段', value: '' }); save(); renderSettings(); },
    'reset-all': resetAll,
    'rec-add': () => addRecs(false), 'rec-gen': () => addRecs(true), 'rec-clear': () => { recSel.clear(); renderRec(); },
    'rec-more': () => { recLimit += 30; renderRec(); }, 'rec-unhide': () => { S.hidden = []; save(); render(); toast('已恢复全部隐藏的岗位'); },
    'res-publish': publishBranch, bm: openBm, 'to-rec': () => show('rec')
  };
  document.addEventListener('click', e => {
    const close = e.target.closest('[data-close]');
    if (close) { close.closest('dialog').close(); return; }
    const b = e.target.closest('[data-act]');
    if (b && ACT[b.dataset.act]) ACT[b.dataset.act]();
  });
  $('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
  $('#filters').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; renderJobs(); } });
  $('#q').addEventListener('input', renderJobs);
  $('#rows').addEventListener('change', e => {
    const id = e.target.closest('tr').dataset.id;
    if (e.target.classList.contains('pick')) {
      if (e.target.checked) sel.add(id); else sel.delete(id);
      openIdx = 0; render();
    } else if (e.target.classList.contains('st')) {
      setStatus(job(id), e.target.value); save(); render();
    }
  });
  $('#rows').addEventListener('click', e => { if (e.target.closest('.edit')) openJob(e.target.closest('tr').dataset.id); });
  $('#sel-all').addEventListener('change', e => {
    $$('#rows tr').forEach(tr => { if (e.target.checked) sel.add(tr.dataset.id); else sel.delete(tr.dataset.id); });
    openIdx = 0; render();
  });

  const rp = $('#tab-rec');
  rp.addEventListener('click', e => {
    const c = e.target.closest('[data-city]'), t = e.target.closest('[data-track]'), gp = e.target.closest('[data-group]'), h = e.target.closest('.rec-hide');
    if (c) {
      const v = c.dataset.city, P = S.prefs;
      P.cities = !v ? [] : P.cities.includes(v) ? P.cities.filter(x => x !== v) : P.cities.concat(v);
    } else if (t) S.prefs.track = t.dataset.track;
    else if (gp) { S.prefs.group = gp.dataset.group; S.prefs.company = ''; }
    else if (h) { const id = h.closest('.rec').dataset.id; S.hidden.push(id); recSel.delete(id); }
    else return;
    recLimit = 30; save(); render();
  });
  rp.addEventListener('change', e => {
    const t = e.target;
    if (t.classList.contains('pick-rec')) { const id = t.closest('.rec').dataset.id; if (t.checked) recSel.add(id); else recSel.delete(id); $('#recbar').hidden = !recSel.size; $('#rec-sel-n').textContent = recSel.size; return; }
    if (t.id === 'rc') S.prefs.company = t.value;
    else if (t.id === 'r-new') S.prefs.onlyNew = t.checked;
    else if (t.id === 'r-sort') S.prefs.sort = t.value;
    else return;
    recLimit = 30; save(); renderRec();
  });
  $('#rq').addEventListener('input', () => { recLimit = 30; renderRec(); });
  $('#r-all').addEventListener('click', () => { const pool = poolIds(); recList().slice(0, recLimit).forEach(({ r }) => { if (!pool.has(r.id)) recSel.add(r.id); }); renderRec(); });
  $('#tab-settings').addEventListener('change', e => {
    if (e.target.id !== 'res-branch') return;
    S.profile.resumeBranch = e.target.value === (RES && RES.public_branch) ? '' : e.target.value;
    save(); renderSettings(); toast('匹配度会按 ' + e.target.value + ' 分支重新计算');
  });

  const fj = $('#f-job');
  fj.elements.channel.innerHTML = Object.keys(CHANNEL).map(k => '<option value="' + k + '">' + CHANNEL[k] + '</option>').join('');
  fj.elements.focus.innerHTML = '<option value="auto">按 JD 自动判断</option>' + Object.keys(FOCUS).map(k => '<option value="' + k + '">' + FOCUS[k] + '</option>').join('');
  fj.elements.jd.addEventListener('input', showAnalysis);
  fj.elements.title.addEventListener('input', showAnalysis);
  fj.elements.focus.addEventListener('change', showAnalysis);
  fj.elements.resumeBranch.addEventListener('change', showAnalysis);
  fj.addEventListener('submit', e => {
    if (!e.submitter || e.submitter.value !== 'save') return;
    const o = {};
    FIELDS.forEach(k => { o[k] = fj.elements[k].value.trim(); });
    o.url = normUrl(o.url);
    const old = editing && job(editing);
    if (old) {
      if (['jd', 'title', 'company', 'channel', 'focus', 'contactName'].some(k => old[k] !== o[k])) old.draft = null;
      Object.assign(old, o);
    } else S.jobs.push(newJob(o));
    save(); render(); toast(old ? '已保存' : '已添加 ' + o.company);
  });
  $('#imp-text').addEventListener('input', previewImport);

  const cards = $('#cards');
  cards.addEventListener('input', e => {
    const c = e.target.closest('.card'); if (!c) return;
    const j = job(c.dataset.id), t = e.target;
    if (t.dataset.d) {
      j.draft = j.draft || {}; j.draft[t.dataset.d] = t.value;
      $('.regen', c).hidden = false;
      const cnt = $('.count', c);
      if (cnt && t.dataset.d === 'greeting') { cnt.textContent = t.value.length + ' 字'; cnt.classList.toggle('over', t.value.length > 120); }
    } else if (t.dataset.k) j[t.dataset.k] = t.value.trim();
    save();
  });
  cards.addEventListener('click', e => {
    const c = e.target.closest('.card'), b = e.target.closest('button');
    if (!c || !b) return;
    const j = job(c.dataset.id), val = k => { const el = $('[data-d="' + k + '"]', c); return el ? el.value : ''; };
    if (b.classList.contains('copy')) copy(val(b.dataset.c));
    else if (b.classList.contains('mailto')) {
      location.href = 'mailto:' + (isMail(j.contactEmail) ? j.contactEmail : '') + '?subject=' + encodeURIComponent(val('subject')) + '&body=' + encodeURIComponent(val('body'));
      toast('mailto 带不了附件，记得在邮件里手动附上简历');
    }
    else if (b.classList.contains('regen')) { j.draft = null; save(); renderBatch(); }
    else if (b.classList.contains('done-btn')) { setStatus(j, 'sent', CHANNEL[j.channel]); save(); render(); }
    else if (b.classList.contains('edit')) openJob(j.id);
  });
  $('#pack-list').addEventListener('click', e => { const b = e.target.closest('[data-pack]'); if (b) copy(S.pack[b.dataset.pack].value); });

  $('#tab-follow').addEventListener('click', e => {
    const it = e.target.closest('[data-id]'), b = e.target.closest('button');
    if (!it || !b) return;
    const j = job(it.dataset.id);
    if (b.classList.contains('fu-copy')) copy(fill(S.templates.followup, vars(j)));
    else if (b.classList.contains('fu-done')) { j.followedAt = today(); j.log.push({ t: today(), text: '跟进' }); save(); render(); toast('已记录，' + (Number(S.profile.followDays) || 7) + ' 天后没进展会再提醒'); }
    else if (b.classList.contains('edit')) openJob(j.id);
  });

  const setp = $('#tab-settings');
  setp.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.p) S.profile[t.dataset.p] = t.dataset.p === 'followDays' ? Math.max(1, Number(t.value) || 7) : t.value;
    else if (t.dataset.t) { S.templates[t.dataset.t] = t.value; t.closest('.tpl').querySelector('.reset-t').hidden = t.value === DEFAULTS.templates[t.dataset.t]; }
    else if (t.dataset.pk) S.pack[t.closest('.pack-edit').dataset.i][t.dataset.pk] = t.value;
    else return;
    save();
  });
  setp.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('reset-t')) { S.templates[b.dataset.t] = DEFAULTS.templates[b.dataset.t]; save(); renderSettings(); }
    else if (b.classList.contains('del-pack')) { S.pack.splice(Number(b.closest('.pack-edit').dataset.i), 1); save(); renderSettings(); }
  });

  $('#file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (err) { toast('文件不是有效的 JSON'); return; }
    if (fileMode === 'log') importLog(data);
    else if (fileMode === 'backup') {
      if (!data || !Array.isArray(data.jobs)) { toast('这不是工作台的备份文件'); return; }
      if (S.jobs.length && !confirm('用备份覆盖当前数据？当前有 ' + S.jobs.length + ' 个岗位。')) return;
      localStorage.setItem(KEY, JSON.stringify(data)); S = load(); sel.clear(); openIdx = 0; render();
      toast('已恢复 ' + S.jobs.length + ' 个岗位');
    }
  });

  // ---------- 从 BOSS / 猎聘收藏（书签工具） ----------
  function bookmarkletHref() {
    const home = location.origin + location.pathname;
    const code = BM.replace(/^\/\/.*\n/, '').replace('__HOME__', home).replace(/\n\s*/g, '');
    return 'javascript:' + encodeURIComponent(code);
  }
  function openBm() {
    $('#bm-link').href = bookmarkletHref();
    $('#d-bm').showModal();
  }
  function importFromHash() {
    const m = location.hash.match(/^#add=(.+)$/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    let list;
    try { list = JSON.parse(decodeURIComponent(m[1])); } catch (e) { toast('收藏的数据解析失败'); return false; }
    if (!Array.isArray(list) || !list.length) return false;
    const known = new Set(S.jobs.map(j => j.url).filter(Boolean));
    const fresh = list.filter(x => x && x.title && !(x.url && known.has(x.url)));
    const toJob = x => newJob({ company: x.company || '', title: x.title, city: x.city || '', channel: CHANNEL[x.channel] ? x.channel : 'other', url: x.url || '', jd: x.jd || '', notes: x.salary ? '薪资：' + x.salary : '' });
    if (list.length === 1 && fresh.length === 1) {
      show('jobs');
      openJob();
      const f = $('#f-job'), j = toJob(fresh[0]);
      FIELDS.forEach(k => { if (j[k]) f.elements[k].value = j[k]; });
      showAnalysis();
      toast('确认信息后点“保存”');
      return true;
    }
    fresh.forEach(x => S.jobs.push(toJob(x)));
    save(); filter = 'active'; show('jobs');
    toast(fresh.length ? '已收进岗位池 ' + fresh.length + ' 个' + (list.length > fresh.length ? '，跳过 ' + (list.length - fresh.length) + ' 个已收藏的' : '') + '。列表页没有 JD，匹配度按标题估算' : '这些岗位之前都收藏过了');
    return true;
  }

  const start = location.hash.slice(1);
  if (!importFromHash()) show(['rec', 'jobs', 'batch', 'follow', 'settings'].includes(start) ? start : 'rec');
})();