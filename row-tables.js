/* ==========================================================
   row-tables.js — সারি-টেবিল গ্রুপ (ক্রম বর্ধমান সারি, "＋ সারি যোগ করুন")
   ব্যবহার: index.html-এর মূল <script>…</script> ব্লকের ঠিক পরে, </body>-এর আগে যোগ করুন:
       <script src="row-tables.js"></script>
   কোন গ্রুপ টেবিল হবে: গ্রুপের appearance-এ "table-rows" থাকলে, অথবা গ্রুপের নামে
   নিচের ROW_TABLE_LABELS তালিকার যেকোনো লেখা থাকলে।
   ========================================================== */
(function () {
  /* ---- কনফিগ ---- */
  var ROW_TABLE_LABELS = ['প্রশিক্ষণ কোর্স', 'রুকন মানোন্নয়ন', 'রুকন আগত', 'রুকন ঘাটতি'];
  var ROW_TYPES = ['integer', 'decimal', 'text', 'date', 'select_one', 'calculate'];

  /* ---- স্ক্রিনের স্টাইল ---- */
  var st = document.createElement('style');
  st.textContent =
    '.row-table-scroll{overflow-x:auto}' +
    '.row-table{width:100%;border-collapse:collapse;margin:6px 0 10px}' +
    '.row-table th,.row-table td{border:1px solid #cbd5e1;padding:5px;vertical-align:middle}' +
    '.row-table th{background:#f1f5f9;font-size:13px;text-align:center}' +
    '.row-table td.rt-sl{width:44px;text-align:center;color:#667085}' +
    '.row-table input,.row-table select{padding:7px 8px;min-width:110px;width:100%}' +
    '.row-table td:last-child{width:46px;text-align:center}' +
    '.row-table td:last-child button{padding:5px 9px}';
  document.head.appendChild(st);

  /* ---- গ্রুপ চেনা ---- */
  var nl = function (s) { return String(s || '').normalize('NFC').replace(/[\u200c\u200d]/g, ''); };
  function isRowTableGroup(it) {
    var lab = nl(clean(it.label || ''));
    return String(it.appearance || '').indexOf('table-rows') >= 0 ||
      ROW_TABLE_LABELS.some(function (k) { return lab.indexOf(nl(k)) >= 0; });
  }
  function typeOf(it) { return String(it.type || '').split(' ')[0]; }
  function groupEndIndex(i) {
    var d = 0;
    for (var j = i; j < S.length; j++) {
      var t = typeOf(S[j]);
      if (t === 'begin_group') d++;
      else if (t === 'end_group') { d--; if (d === 0) return j; }
    }
    return S.length - 1;
  }
  function rowGroupsOf() {
    var res = {};
    S.forEach(function (it, i) {
      if (typeOf(it) !== 'begin_group' || !isRowTableGroup(it)) return;
      var e = groupEndIndex(i), f = [];
      for (var j = i + 1; j < e; j++) f.push(S[j]);
      var fields = f.filter(function (x) { return ROW_TYPES.indexOf(typeOf(x)) >= 0 && !x.hidden; });
      if (fields.length) res[it.name || ('tg' + i)] = { item: it, fields: fields };
    });
    return res;
  }

  /* ---- সারির HTML ---- */
  function cellHTML(f, v) {
    var t = typeOf(f), n = escapeHtml(f.name), val = (v === undefined || v === null) ? '' : escapeHtml(v);
    if (t === 'select_one')
      return '<select data-col="' + n + '"><option value="">-- নির্বাচন --</option>' +
        optionsFor(f).map(function (o) {
          return '<option value="' + escapeHtml(o.name) + '"' + (String(v) === String(o.name) ? ' selected' : '') + '>' + escapeHtml(o.label) + '</option>';
        }).join('') + '</select>';
    if (t === 'calculate') return '<input data-col="' + n + '" type="number" step="any" readonly value="' + val + '">';
    if (t === 'integer' || t === 'decimal')
      return '<input data-col="' + n + '" type="number" min="0" step="' + (t === 'integer' ? '1' : 'any') + '" value="' + val + '">';
    return '<input data-col="' + n + '" type="' + (t === 'date' ? 'date' : 'text') + '" value="' + val + '">';
  }
  function rowTr(fields, vals) {
    return '<tr><td class="rt-sl"></td>' +
      fields.map(function (f) { return '<td>' + cellHTML(f, (vals || {})[f.name]) + '</td>'; }).join('') +
      '<td><button type="button" class="secondary" data-delrow title="সারি মুছুন">✕</button></td></tr>';
  }
  function sectionHTML(g, rg, it) {
    return '<section class="section ' + (it.hidden ? 'hidden' : '') + '" data-config-hidden="' + (it.hidden ? '1' : '0') +
      '" data-relevant="' + encodeURIComponent(it.relevant || '') + '"><h3>' + (clean(it.label) || '') + '</h3>' +
      '<div class="row-table-wrap" data-rowgroup="' + escapeHtml(g) + '"><div class="row-table-scroll"><table class="row-table"><thead><tr><th>ক্রম</th>' +
      rg.fields.map(function (f) { return '<th>' + escapeHtml(clean(f.label) || f.name) + '</th>'; }).join('') +
      '<th></th></tr></thead><tbody></tbody></table></div><button type="button" class="secondary" data-addrow>＋ সারি যোগ করুন</button></div></section>';
  }
  function renumber(w) {
    w.querySelectorAll('tbody tr').forEach(function (tr, i) { tr.querySelector('.rt-sl').textContent = (i + 1).toLocaleString('bn-BD'); });
  }

  /* ---- স্বয়ংক্রিয় হিসাব (প্রতি সারিতে) ---- */
  function evalCalc(it, get) {
    var sources = Array.isArray(it.calculate_sources) ? it.calculate_sources : [it.calculate_from_a, it.calculate_from_b].filter(Boolean);
    var ops = Array.isArray(it.calculate_operators) ? it.calculate_operators : [];
    if (!sources.length) return '';
    var nums = sources.map(function (k) { var v = get(k); return v === '' ? 0 : Number(v); });
    if (nums.some(function (v) { return !Number.isFinite(v); })) return '';
    var tokens = [nums[0]];
    for (var i = 0; i < ops.length && i < nums.length - 1; i++) tokens.push(ops[i], nums[i + 1]);
    var prec = function (op) { return (op === '*' || op === '/' || op === 'percent') ? 2 : 1; }, values = [], operators = [];
    var apply = function () {
      var op = operators.pop(), b = values.pop(), a = values.pop(), r;
      if (op === '+') r = a + b; else if (op === '-') r = a - b; else if (op === '*') r = a * b;
      else if (op === '/') r = b === 0 ? NaN : a / b; else if (op === 'percent') r = b === 0 ? NaN : (a / b) * 100;
      values.push(r);
    };
    tokens.forEach(function (t) {
      if (typeof t === 'number') values.push(t);
      else { while (operators.length && prec(operators[operators.length - 1]) >= prec(t)) apply(); operators.push(t); }
    });
    while (operators.length) apply();
    var res = values[0];
    return Number.isFinite(res) ? String(Number(res.toFixed(6))) : '';
  }
  function recalcRow(tr, fields) {
    fields.filter(function (f) { return typeOf(f) === 'calculate'; }).forEach(function (f) {
      var out = tr.querySelector('[data-col="' + f.name + '"]');
      if (!out) return;
      out.value = evalCalc(f, function (k) {
        var el = tr.querySelector('[data-col="' + k + '"]') || document.querySelector('#formFields [name="' + k + '"]');
        return el ? String(el.value == null ? '' : el.value).trim() : '';
      });
    });
  }
  function addRow(w, vals) {
    var rg = rowGroupsOf()[w.dataset.rowgroup];
    if (!rg) return;
    w.querySelector('tbody').insertAdjacentHTML('beforeend', rowTr(rg.fields, vals));
    recalcRow(w.querySelector('tbody tr:last-child'), rg.fields);
    renumber(w);
  }
  function onRowInput(e) {
    var tr = e.target.closest && e.target.closest('.row-table tbody tr');
    if (!tr) return;
    var w = tr.closest('.row-table-wrap'), rg = rowGroupsOf()[w.dataset.rowgroup];
    if (rg) recalcRow(tr, rg.fields);
  }
  function onRowClick(e) {
    var b = e.target.closest && e.target.closest('[data-addrow],[data-delrow]');
    if (!b) return;
    var w = b.closest('.row-table-wrap');
    if (b.hasAttribute('data-addrow')) { addRow(w); return; }
    var tr = b.closest('tr');
    if (tr.parentNode.children.length > 1) tr.remove();
    else {
      tr.querySelectorAll('input,select').forEach(function (x) { if (!x.readOnly) x.value = ''; });
      var rg = rowGroupsOf()[w.dataset.rowgroup];
      if (rg) recalcRow(tr, rg.fields);
    }
    renumber(w);
  }
  function initRows() {
    document.querySelectorAll('#formFields .row-table-wrap').forEach(function (w) {
      if (!w.querySelector('tbody tr')) addRow(w);
    });
  }
  function loadRows(data) {
    document.querySelectorAll('#formFields .row-table-wrap').forEach(function (w) {
      var rows = data[w.dataset.rowgroup + '__rows'];
      if (!Array.isArray(rows) || !rows.length) return;
      w.querySelector('tbody').innerHTML = '';
      rows.forEach(function (r) { addRow(w, r); });
    });
  }

  /* ---- ১) ফর্ম রেন্ডার (আপনার renderForm + টেবিল গ্রুপ) ---- */
  window.renderForm = function renderForm() {
    var out = '', stack = [], RG = rowGroupsOf(), skipTo = -1;
    S.forEach(function (it, ix) {
      if (ix <= skipTo) return;
      var t = it.type.split(' ')[0];
      if (t === 'begin_group' && RG[it.name || ('tg' + ix)]) {
        var g = it.name || ('tg' + ix);
        out += sectionHTML(g, RG[g], it);
        skipTo = groupEndIndex(ix);
        return;
      }
      if (t === 'begin_group') { out += '<section class="section ' + (it.hidden ? 'hidden' : '') + '" data-config-hidden="' + (it.hidden ? '1' : '0') + '" data-relevant="' + encodeURIComponent(it.relevant) + '"><h3>' + (clean(it.label) || '') + '</h3><div class="grid">'; stack.push(it.name); return; }
      if (t === 'end_group') { out += '</div></section>'; stack.pop(); return; }
      if (t === 'note') { out += '<div class="note ' + (it.hidden ? 'hidden' : '') + '" data-config-hidden="' + (it.hidden ? '1' : '0') + '" data-relevant="' + encodeURIComponent(it.relevant || '') + '">' + clean(it.label) + '</div>'; return; }
      if (['today', 'text', 'integer', 'decimal', 'date', 'time', 'select_one', 'select_multiple', 'calculate', 'previous_total', 'running_total'].indexOf(t) >= 0) {
        out += fieldHTML(it);
      }
    });
    $('formFields').innerHTML = out;
    $('formFields').onchange = function (e) {
      if (['report_level', 'bibhag_name', 'upozila', 'union', 'word'].indexOf(e.target.name) >= 0) {
        if (e.target.name === 'report_level') {
          ['upozila', 'union', 'word', 'unit'].forEach(function (k) { var x = document.querySelector('#formFields [name="' + k + '"]'); if (x && !x.disabled) x.value = ''; });
          ['upozila', 'union', 'word', 'unit'].forEach(function (k) {
            var it = S.find(function (x) { return x.name === k; }), el = document.querySelector('#formFields [name="' + k + '"]');
            if (it && el) {
              var old = el.value, opts = optionsFor(it);
              el.innerHTML = '<option value="">-- নির্বাচন করুন --</option>' + opts.map(function (o) { return '<option value="' + escapeHtml(o.name) + '">' + escapeHtml(o.label) + '</option>'; }).join('');
              el.value = old;
            }
          });
        } else refreshSelects(e.target.name);
        applyRelevance();
      }
    };
    $('formFields').oninput = function (e) {
      if (e.target.name === 'report_level' || e.target.name === 'bibhag_name') applyRelevance();
      recalculateFields(); onRowInput(e); schedulePreviousTotals();
    };
    $('formFields').onclick = onRowClick;
    initRows();
    recalculateFields(); applyRelevance(); updatePreviousMonthTotals();
  };

  /* ---- ২) সংরক্ষণের ডেটা: সারির তালিকা + প্রতিটি সংখ্যার যোগফল ---- */
  var origGetReportData = window.getReportData;
  window.getReportData = function getReportData() {
    var data = origGetReportData(), RG = rowGroupsOf();
    document.querySelectorAll('#formFields .row-table-wrap').forEach(function (w) {
      if (w.closest('.hidden')) return;
      var g = w.dataset.rowgroup, rg = RG[g];
      if (!rg) return;
      var rows = [];
      w.querySelectorAll('tbody tr').forEach(function (tr) {
        var r = {}, any = false;
        rg.fields.forEach(function (f) {
          var el = tr.querySelector('[data-col="' + f.name + '"]'), v = el ? String(el.value).trim() : '';
          r[f.name] = v;
          if (v !== '' && typeOf(f) !== 'calculate') any = true;
        });
        if (any) rows.push(r);
      });
      data[g + '__rows'] = rows;
      rg.fields.forEach(function (f) {
        if (['integer', 'decimal', 'calculate'].indexOf(typeOf(f)) >= 0)
          data[f.name] = String(Number(rows.reduce(function (a, r) { return a + (Number(r[f.name]) || 0); }, 0).toFixed(6)));
      });
    });
    return data;
  };

  /* ---- ৩) সম্পাদনা: জমা দেওয়া সারিগুলো ফিরিয়ে আনা ---- */
  var origEditReport = window.editReport;
  window.editReport = async function editReport(id) {
    await origEditReport(id);
    var r = await fetchReport(id);
    if (r && r.data) loadRows(r.data);
  };

  /* ---- ৪) প্রিন্ট: ব্যক্তিগত রিপোর্টে সারি-টেবিল ---- */
  window.hasRows = function hasRows(n) {
    if (n.rowTable) return true;
    return n.rows ? n.rows.length > 0 : n.children.some(hasRows);
  };

  window.buildGroupTree = function buildGroupTree(contexts, allowed) {
    var names = new Set(printableItems().map(function (x) { return x.name; })), root = { children: [] },
      stack = [{ node: root, ctx: contexts }], heading = '', RG = rowGroupsOf(), skipTo = -1;
    S.forEach(function (it, ix) {
      if (ix <= skipTo) return;
      var t = typeOf(it), top = stack[stack.length - 1];
      if (t === 'end_group') { if (stack.length > 1) stack.pop(); return; }
      var ctx = it.hidden ? [] : top.ctx.filter(function (d) { return relOK(it.relevant, d); });
      if (t === 'begin_group') {
        var g = it.name || ('tg' + ix), rg = RG[g];
        if (rg) {
          var rows = contexts.length === 1 ? contexts[0][g + '__rows'] : null;
          if (Array.isArray(rows) && rows.length) {
            skipTo = groupEndIndex(ix);
            if (ctx.length && (!allowed || rg.fields.some(function (f) { return allowed.has(f.name); }))) {
              top.node.children.push({ title: clean(it.label), heading: stack.length === 1 ? heading : '', children: [{ rowTable: { fields: rg.fields, rows: rows } }] });
              if (stack.length === 1) heading = '';
            }
            return;
          }
        }
        var node = { title: clean(it.label), heading: stack.length === 1 ? heading : '', children: [] };
        if (stack.length === 1) heading = '';
        top.node.children.push(node); stack.push({ node: node, ctx: ctx }); return;
      }
      if (t === 'note' && stack.length > 1) { if (ctx.length) top.node.children.push({ rows: [], sub: clean(it.label) }); return; }
      if (t === 'note') { if (ctx.length && it.name !== 'form_header' && it.name !== 'report_year') heading = clean(it.label); return; }
      if (!ctx.length || !names.has(it.name) || it.name === 'ameer_comments' || (allowed && !allowed.has(it.name) && !it.auto_total)) return;
      var last = top.node.children[top.node.children.length - 1];
      if (!last || !last.rows || (last.sub && last.rows.length === 0 && false)) {
        last = { rows: [], heading: stack.length === 1 ? heading : '' };
        if (stack.length === 1) heading = '';
        top.node.children.push(last);
      }
      last.rows.push(it);
    });
    return root.children;
  };

  function rowTableHtml(rt) {
    var e = escapeHtml, f = rt.fields;
    var cell = function (r, x) {
      var v = r[x.name];
      if (v === undefined || v === null || v === '') return '';
      return String(x.type).indexOf('select') === 0 ? String(reportLabel(x.name, v)) : String(v);
    };
    return '<table class="print-table matrix"><thead><tr>' +
      f.map(function (x) { return '<th>' + e(clean(x.label) || x.name) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rt.rows.map(function (r) {
        return '<tr>' + f.map(function (x, i) { return '<td' + (i ? ' class="print-value"' : '') + '>' + e(cell(r, x)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }

  window.groupsHtml = function groupsHtml(nodes, valueOf, depth) {
    depth = depth || 0;
    var pending = '', out = '';
    var sub = function (n) { return n.sub ? '<h4 class="print-sub">' + escapeHtml(n.sub) + '</h4>' : ''; };
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.heading) pending = n.heading;
      if (!hasRows(n)) continue;
      var head = pending ? '<h2 class="print-heading">' + escapeHtml(pending) + '</h2>' : ''; pending = '';
      if (n.rowTable) { out += head + rowTableHtml(n.rowTable); continue; }
      if (n.rows) {
        var nx = nodes[i + 1], pair = nx && nx.rows && hasRows(nx) ? incExpPair(n, nx) : null;
        if (pair) {
          out += head + '<div class="print-side">' + pair.map(function (x) { return '<div>' + sub(x) + blockHtml(x.rows, valueOf, true) + '</div>'; }).join('') + '</div>'; i++; continue;
        }
        out += head + sub(n) + blockHtml(n.rows, valueOf); continue;
      }
      out += head + '<section class="print-group depth-' + Math.min(depth, 2) + '">' + (n.title ? '<h3>' + escapeHtml(n.title) + '</h3>' : '') + groupsHtml(n.children, valueOf, depth + 1) + '</section>';
    }
    return out;
  };
})();
