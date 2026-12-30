/* ==========================================================
   aggregate-fix.js — সমন্বিত রিপোর্ট ঠিক করা
   ১) নির্বাচিত স্তর ও তার নিচের সব স্তরের রিপোর্ট যোগ হবে (শুধু ইউনিট নয়)
   ২) প্রিন্ট সেটিংসের ফিল্ড-তালিকা সব অন্তর্ভুক্ত স্তরের মিলিত তালিকা থেকে নেওয়া হবে
   ৩) পৌরসভার নিজস্ব রিপোর্ট আর বাদ পড়বে না
   ৪) স্বয়ংক্রিয় হিসাবের (calculate) ফিল্ডে মোট দেখাবে (উৎস ফিল্ডের মোট থেকে হিসাব)
   ৫) ত্রৈমাসিক/ষান্মাসিক/বার্ষিক রিপোর্টে: "বিগত" = সবচেয়ে প্রথম মাসের মান,
      "বর্তমান/ক্রমযোজিত" = সবচেয়ে শেষ মাসের মান, বৃদ্ধি/ঘাটতি/সংখ্যা = সব মাসের যোগফল
   ব্যবহার: index.html-এ row-tables.js-এর পরে যোগ করুন:
       <script src="aggregate-fix.js"></script>
   ========================================================== */
(function () {
  var RANK = { zila: 0, upozila: 1, pouro: 2, union: 2, ward: 3, unit: 4 };
  var LV_NAME = { zila: 'জেলা', upozila: 'উপজেলা', pouro: 'পৌরসভা', union: 'ইউনিয়ন', ward: 'ওয়ার্ড', unit: 'ইউনিট' };
  var typeOf = function (it) { return String(it.type || '').split(' ')[0]; };

  /* ---- এলাকা মেলানো ---- */
  window.aggregateScopeMatches = function aggregateScopeMatches(d, level) {
    var up = $('aggUpazila').value, un = $('aggUnion').value, w = $('aggWard').value, u = $('aggUnit').value;
    if (level === 'zila') return true;
    if (up && d.upozila !== up) return false;
    // পৌরসভা স্তরের নিজস্ব রিপোর্টে union ঘর থাকে না, তাই তাকে বাদ দেওয়া হবে না
    if (['pouro', 'union', 'ward', 'unit'].indexOf(level) >= 0 && un && d.union !== un &&
      !(level === 'pouro' && d.report_level === 'pouro')) return false;
    if (['ward', 'unit'].indexOf(level) >= 0 && w && d.word !== w) return false;
    if (level === 'unit' && u && d.unit !== u) return false;
    return true;
  };

  /* একই এলাকা+বিভাগের রিপোর্ট থেকে সবচেয়ে প্রথম/শেষ মাসেরটি বাছা */
  function monthIndex(r) { return reportYear(r) * 12 + AGG_MONTHS.indexOf((r.data || {}).report_month); }
  function pickByMonth(rows, earliest) {
    var best = {};
    rows.forEach(function (r) {
      var d = r.data || {}, k = [d.report_level, d.bibhag_name, d.upozila, d.union, d.word, d.unit].join('|');
      var cur = best[k];
      if (!cur || (earliest ? monthIndex(r) < monthIndex(cur) : monthIndex(r) > monthIndex(cur))) best[k] = r;
    });
    return Object.keys(best).map(function (k) { return best[k]; });
  }

  window.generateAggregateReport = async function generateAggregateReport() {
    if (!currentUser) return;
    var level = $('aggLevel').value, year = Number($('aggYear').value), months = aggregatePeriodMonths();
    if (level !== 'zila' && !$('aggUpazila').value) { alert('উপজেলা/জেলা ইউনিট নির্বাচন করুন।'); return; }
    if (['pouro', 'union', 'ward', 'unit'].indexOf(level) >= 0 && !$('aggUnion').value) { alert('পৌরসভা/ইউনিয়ন নির্বাচন করুন।'); return; }
    if (['ward', 'unit'].indexOf(level) >= 0 && !$('aggWard').value) { alert('ওয়ার্ড নির্বাচন করুন।'); return; }
    if (level === 'unit' && !$('aggUnit').value) { alert('ইউনিট নির্বাচন করুন।'); return; }
    $('aggStatus').textContent = 'রিপোর্ট হিসাব করা হচ্ছে…';
    var res = await sb.from('reports').select('id,created_at,data,user_id').order('created_at', { ascending: true });
    var all = res.data, error = res.error;
    if (error) { $('aggStatus').textContent = 'রিপোর্ট লোড হয়নি: ' + error.message; return; }

    var need = RANK[level];
    var sel = $('aggBibhag').value, selFem = !!sel && isFemaleBibhag(sel);
    /* (১) নির্বাচিত স্তর ও তার নিচের সব স্তর */
    var pool = (all || []).filter(function (r) {
      var d = r.data || {};
      return RANK[d.report_level] !== undefined && RANK[d.report_level] >= need &&
        reportYear(r) === year && months.indexOf(d.report_month) >= 0 && aggregateScopeMatches(d, level);
    });
    var selected = sel ? pool.filter(function (r) { return r.data.bibhag_name === sel; }) : pool;
    var maleRows = selected.filter(function (r) { return !isFemaleBibhag(r.data.bibhag_name); });
    var femRows = selFem ? [] : pool.filter(function (r) {
      return isFemaleBibhag(r.data.bibhag_name) && (!sel || stemOf(r.data.bibhag_name) === stemOf(sel));
    });

    var multi = months.length > 1;
    /* (৫) একাধিক মাসে: বিগত = প্রথম মাস, বর্তমান = শেষ মাস */
    var rowsFor = function (it, rows) {
      if (!multi) return rows;
      var t = typeOf(it);
      if (t === 'previous_total') return pickByMonth(rows, true);
      if (t === 'running_total') return pickByMonth(rows, false);
      return rows;
    };
    var sumOf = function (rows, n) {
      return rows.reduce(function (s, r) {
        var v = (r.data || {})[n];
        if (v === undefined || v === null || String(v).trim() === '') return s;
        var x = Number(v); return s + (Number.isFinite(x) ? x : 0);
      }, 0);
    };
    var has = function (rows, n) { return rows.some(function (r) { return r.data && r.data[n] !== undefined && r.data[n] !== ''; }); };

    /* (২) প্রিন্ট সেটিংস: অন্তর্ভুক্ত সব স্তরের মিলিত তালিকা */
    var unitAllowed = (function () {
      var lvs = PRINT_LEVELS.map(function (x) { return x[0]; }).filter(function (lv) { return RANK[lv] >= need; });
      if (!lvs.length || lvs.some(function (lv) { return !Array.isArray(PRINT_CONFIG[lv]); })) return null;
      var u = new Set(); lvs.forEach(function (lv) { PRINT_CONFIG[lv].forEach(function (n) { u.add(n); }); }); return u;
    })();

    var numTypes = ['integer', 'decimal', 'previous_total', 'running_total'], totals = new Map();
    var unitSingle = level === 'unit' && !!sel, combine = !selFem && femRows.length > 0 && !unitSingle;
    S.filter(function (it) { return numTypes.indexOf(typeOf(it)) >= 0 && it.name; }).forEach(function (it) {
      var mRows = rowsFor(it, maleRows), fRows = rowsFor(it, femRows), sRows = rowsFor(it, selected);
      if (combine) {
        var mk = it.gender_split ? it.name + '__m' : it.name, hm = has(mRows, mk), hf = has(fRows, it.name);
        var m = hm ? sumOf(mRows, mk) : null, f = hf ? sumOf(fRows, it.name) : null;
        totals.set(it.name, { m: m, f: f, value: (m || 0) + (f || 0), none: !hm && !hf });
      } else if (unitSingle && !selFem && it.gender_split && has(sRows, it.name + '__m')) totals.set(it.name, { value: sumOf(sRows, it.name + '__m') });
      else totals.set(it.name, { value: sumOf(sRows, it.name) });
    });

    /* (৪) স্বয়ংক্রিয় হিসাব: উৎস ফিল্ডের মোট থেকে হিসাব (দুই দফা, যাতে হিসাব-ভিত্তিক হিসাবও আসে) */
    var calcItems = S.filter(function (it) { return typeOf(it) === 'calculate' && it.name; });
    for (var pass = 0; pass < 2; pass++) {
      calcItems.forEach(function (it) {
        var g = function (key) { return function (k) { var x = totals.get(k); if (!x || x.none) return ''; var v = x[key]; return v === undefined || v === null ? '' : v; }; };
        var v = calcValue(it, g('value'));
        if (v === null) { totals.set(it.name, { value: null, none: true }); return; }
        var o = { value: v };
        if (combine) { var mv = calcValue(it, g('m')), fv = calcValue(it, g('f')); o.m = mv; o.f = fv; }
        totals.set(it.name, o);
      });
    }

    var vo = function (it, s) {
      var x = totals.get(it.name);
      if (!x || x.none) return '\u2014';
      var v = s === '__m' ? x.m : s === '__f' ? x.f : x.value;
      return v === undefined || v === null ? '\u2014' : v.toLocaleString('bn-BD');
    };
    vo.split = combine; vo.mf = combine;

    var area = level === 'zila' ? 'সম্পূর্ণ জেলা' : [
      aggLabel('upozila_list', $('aggUpazila').value),
      ['pouro', 'union', 'ward', 'unit'].indexOf(level) >= 0 ? aggLabel('union_list', $('aggUnion').value) : '',
      ['ward', 'unit'].indexOf(level) >= 0 ? aggLabel('ward_list', $('aggWard').value) : '',
      level === 'unit' ? aggLabel('village_list', $('aggUnit').value) : ''
    ].filter(Boolean).join(' · ');
    var periodNames = { q1: 'জানুয়ারি–মার্চ (ত্রৈমাসিক)', h1: 'জানুয়ারি–জুন (ষান্মাসিক)', m9: 'জানুয়ারি–সেপ্টেম্বর', year: 'জানুয়ারি–ডিসেম্বর (বার্ষিক)' };
    var period = $('aggPeriod').value === 'month' ? aggLabel('month_list', months[0]) : periodNames[$('aggPeriod').value];
    var levelLabel = aggLabel('level_list', level) || LV_NAME[level];

    /* স্তরভিত্তিক গণনা, যেমন: "ইউনিট ১২, ওয়ার্ড ৩" */
    var lvCount = Object.keys(LV_NAME).map(function (k) {
      return [k, selected.filter(function (r) { return (r.data || {}).report_level === k; }).length];
    }).filter(function (x) { return x[1]; }).map(function (x) { return LV_NAME[x[0]] + ' ' + x[1].toLocaleString('bn-BD'); }).join(', ');

    $('aggregateReport').classList.remove('hidden');
    $('aggregateReport').innerHTML =
      '<h2 class="aggregate-title">' + escapeHtml(PRINT_DESIGN.title || 'জেলা/মহানগর সংগঠনের') + '</h2>' +
      '<h3 class="aggregate-subtitle">' + escapeHtml(PRINT_DESIGN.subtitle || 'সমন্বিত মাসিক/পর্যায়ভিত্তিক রিপোর্ট') + '</h3>' +
      '<h3>' + escapeHtml(area) + '</h3>' +
      '<div class="report-meta">' + escapeHtml(levelLabel) + ' · ' + year + ' · ' + escapeHtml(period) +
      '<br>অন্তর্ভুক্ত রিপোর্ট: ' + selected.length + 'টি' + (lvCount ? ' (' + escapeHtml(lvCount) + ')' : '') + '</div>' +
      (selected.length ? groupsHtml(buildGroupTree(selected.map(function (r) { return r.data; }), unitAllowed), vo)
        : '<p>নির্বাচিত সময় ও এলাকার জন্য কোনো রিপোর্ট পাওয়া যায়নি।</p>') +
      '<p style="margin-top:18px;font-size:10pt">প্রস্তুতের তারিখ: ' + new Date().toLocaleDateString('bn-BD') + ' · উৎস: জমাকৃত সকল স্তরের রিপোর্টসমূহ</p>';
    $('aggStatus').textContent = selected.length + 'টি রিপোর্ট থেকে হিসাব সম্পন্ন হয়েছে।';
  };
})();
