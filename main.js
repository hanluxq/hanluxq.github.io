'use strict';
/* 1. ?focus=ai / ?focus=search：投递不同方向时，把对应经历排到最前 */
(function () {
  var focus = new URLSearchParams(location.search).get('focus');
  var leads = {
    ai: '在腾讯地图做导航后端，同时把 MCP Server、上下文工程和领域 Skill 落到日常研发里。',
    search: '在腾讯地图做搜索召回引擎，也负责承载它的高并发服务和数据管道。'
  };
  var el = document.querySelector('[data-track="' + (leads[focus] ? focus : 'none') + '"]');
  if (el) {
    el.parentNode.prepend(el);
    document.getElementById('lead').textContent = leads[focus];
  }
  var phone = document.getElementById('phone');
  phone.addEventListener('click', function () {
    var n = ['132', '7319', '9712'];
    var a = document.createElement('a');
    a.href = 'tel:+86' + n.join('');
    a.textContent = n.join(' ');
    phone.replaceWith(a);
    a.focus();
  });
})();

/* 2. 首屏路网：带道路等级的随机平面路网 + A* */
(function () {
  var cv = document.getElementById('map'), ctx = cv.getContext('2d');
  var status = document.getElementById('map-status');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W, H, nodes, edges, adj, src, dst, route, explored, anim = 0, raf = 0, small;
  var SPEED = [1, 1.6, 2.4];            // 支路 / 主路 / 快速路 的相对速度
  var WIDTH = [4, 8, 13];

  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  function build() {
    var r = rng(20240701), cols = small ? 8 : 17, rows = small ? 7 : 10, x, y, i;
    nodes = []; edges = [];
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      nodes.push({
        x: (x + (r() - 0.5) * 0.52) / (cols - 1) * W * 1.04 - W * 0.02,
        y: (y + (r() - 0.5) * 0.52) / (rows - 1) * H * 1.04 - H * 0.02
      });
    }
    var hr = small ? 3 : 4, hc = small ? 5 : 11;
    function add(a, b, c) {
      edges.push({ a: a, b: b, c: c, len: Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y), closed: false });
    }
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      i = y * cols + x;
      if (x < cols - 1 && (y === hr || y % 3 === 1 || r() > 0.2)) add(i, i + 1, y === hr ? 2 : y % 3 === 1 ? 1 : 0);
      if (y < rows - 1 && (x === hc || x % 4 === 2 || r() > 0.2)) add(i, i + cols, x === hc ? 2 : x % 4 === 2 ? 1 : 0);
    }
    adj = nodes.map(function () { return []; });
    edges.forEach(function (e, k) { adj[e.a].push([e.b, k]); adj[e.b].push([e.a, k]); });
    src = nearest(W * (small ? 0.12 : 0.53), H * (small ? 0.84 : 0.70));
    dst = nearest(W * (small ? 0.86 : 0.93), H * (small ? 0.18 : 0.16));
  }

  function nearest(x, y) {
    var best = 0, bd = Infinity;
    nodes.forEach(function (n, i) {
      var d = Math.hypot(n.x - x, n.y - y);
      if (d < bd && n.x > 12 && n.x < W - 12 && n.y > 12 && n.y < H - 12) { bd = d; best = i; }
    });
    return best;
  }

  function search(ignoreClosed) {
    var g = nodes.map(function () { return Infinity; }), prev = [], done = [], open = [src], order = [];
    function h(i) { return Math.hypot(nodes[i].x - nodes[dst].x, nodes[i].y - nodes[dst].y) / SPEED[2]; }
    g[src] = 0;
    while (open.length) {
      var k = 0;
      for (var i = 1; i < open.length; i++) if (g[open[i]] + h(open[i]) < g[open[k]] + h(open[k])) k = i;
      var u = open.splice(k, 1)[0];
      if (done[u]) continue;
      done[u] = true;
      if (prev[u]) order.push(prev[u][1]);
      if (u === dst) break;
      adj[u].forEach(function (p) {
        var e = edges[p[1]], c = g[u] + e.len / SPEED[e.c];
        if ((ignoreClosed || !e.closed) && c < g[p[0]]) { g[p[0]] = c; prev[p[0]] = [u, p[1]]; open.push(p[0]); }
      });
    }
    var path = [];
    if (g[dst] < Infinity) {
      var at = dst; path.push(at);
      while (at !== src) { at = prev[at][0]; path.unshift(at); }
    }
    return { cost: g[dst], order: order, path: path };
  }

  function plan() {
    var r = search(false);
    explored = r.order; route = r.path;
    if (route.length) {
      var more = Math.round((r.cost / search(true).cost - 1) * 100);
      status.textContent = '经过 ' + (route.length - 1) + ' 段路，搜索了 ' + (r.order.length + 1) + ' / ' + nodes.length + ' 个路口' +
        (more > 0 ? '，绕行多花 ' + more + '% 时间' : '');
    } else {
      status.textContent = '终点不可达，恢复一段路试试';
    }
    anim = still ? 1 : 0;
    cancelAnimationFrame(raf);
    still ? draw() : tick();
  }

  var last = 0;
  function tick(t) {
    if (t && last) anim = Math.min(1, anim + Math.min(50, t - last) / 1100);
    last = t || 0;
    draw();
    if (anim < 1) raf = requestAnimationFrame(tick); else last = 0;
  }

  function line(a, b, w, c) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // 河流
    ctx.strokeStyle = '#c3dae2'; ctx.lineWidth = small ? 34 : 58;
    ctx.beginPath(); ctx.moveTo(W * 0.40, -40);
    ctx.bezierCurveTo(W * 0.62, H * 0.30, W * 0.60, H * 0.62, W * 1.05, H * 0.80); ctx.stroke();
    // 路网：先描边再铺面
    [0, 1, 2].forEach(function (c) {
      edges.forEach(function (e) { if (e.c === c) line(nodes[e.a], nodes[e.b], WIDTH[c] + 2, '#c5cfc6'); });
    });
    [0, 1, 2].forEach(function (c) {
      edges.forEach(function (e) { if (e.c === c) line(nodes[e.a], nodes[e.b], WIDTH[c], c === 2 ? '#f6dd9a' : '#ffffff'); });
    });
    // 搜索过程
    var n = Math.floor(explored.length * Math.min(1, anim / 0.6));
    for (var i = 0; i < n; i++) { var e = edges[explored[i]]; line(nodes[e.a], nodes[e.b], 4, '#9dbcf3'); }
    // 路线
    if (route.length > 1 && anim > 0.6) {
      var part = (anim - 0.6) / 0.4 * (route.length - 1), full = Math.floor(part);
      ['#ffffff', '#1d5bd8'].forEach(function (color, j) {
        ctx.strokeStyle = color; ctx.lineWidth = j ? 7 : 11;
        ctx.beginPath(); ctx.moveTo(nodes[route[0]].x, nodes[route[0]].y);
        for (var k = 1; k <= full; k++) ctx.lineTo(nodes[route[k]].x, nodes[route[k]].y);
        if (full < route.length - 1) {
          var a = nodes[route[full]], b = nodes[route[full + 1]], f = part - full;
          ctx.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
        }
        ctx.stroke();
      });
    }
    // 封路标记
    edges.forEach(function (e) {
      if (!e.closed) return;
      var x = (nodes[e.a].x + nodes[e.b].x) / 2, y = (nodes[e.a].y + nodes[e.b].y) / 2;
      ctx.fillStyle = '#c43d0a'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 6.5, y - 2, 13, 4);
    });
    pin(nodes[src], '#00694b', '起'); pin(nodes[dst], '#1d5bd8', '终');
  }

  function pin(p, color, text) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, 7); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '600 14px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, p.x, p.y + 0.5);
  }

  function resize() {
    var b = cv.parentNode.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (b.width === W && b.height === H) return;
    W = b.width; H = b.height; small = W < 700;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build(); plan();
  }

  cv.addEventListener('click', function (ev) {
    var b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
    var i = nearest(x, y);
    if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < 20) { if (i !== src) { dst = i; plan(); } return; }
    var hit = null, hd = 14;
    edges.forEach(function (e) {
      var a = nodes[e.a], c = nodes[e.b], t = ((x - a.x) * (c.x - a.x) + (y - a.y) * (c.y - a.y)) / (e.len * e.len);
      t = Math.max(0, Math.min(1, t));
      var d = Math.hypot(a.x + (c.x - a.x) * t - x, a.y + (c.y - a.y) * t - y);
      if (d < hd) { hd = d; hit = e; }
    });
    if (hit) { hit.closed = !hit.closed; plan(); }
  });
  document.getElementById('m-dest').addEventListener('click', function () {
    var x0 = small ? 0.08 : 0.52, i, tries = 0;
    do { i = nearest(W * (x0 + Math.random() * (0.95 - x0)), H * (0.08 + Math.random() * (small ? 0.84 : 0.55))); }
    while ((i === src || i === dst) && ++tries < 30);
    dst = i; plan();
  });
  document.getElementById('m-close').addEventListener('click', function () {
    if (route.length < 2) return;
    var k = Math.floor((route.length - 1) / 2), a = route[k], b = route[k + 1];
    edges.forEach(function (e) { if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) e.closed = true; });
    plan();
  });
  document.getElementById('m-reset').addEventListener('click', function () { build(); plan(); });
  addEventListener('resize', resize);
  resize();
})();
