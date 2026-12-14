// 소득 기준 판별 계산기 (_includes/income-check.html). 숫자는 _data/income.yml 에서만 가져옴.
// 공식 금액표(amounts)가 있으면 그 금액과 비교하고, 없으면 기준 중위소득 × 비율(반올림)을 "계산값"으로 씀.
(function () {
  var el = document.getElementById("income-check-data");
  if (!el) return;
  var D = JSON.parse(el.textContent);

  var won = function (v) {
    var m = Math.floor(v / 10000), r = v % 10000;
    return m ? m.toLocaleString("ko-KR") + "만" + (r ? " " + r.toLocaleString("ko-KR") + "원" : " 원") : r.toLocaleString("ko-KR") + "원";
  };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); };

  // 제도의 그 해 n인 기준 금액. 반환 {v: 금액|null, calc: 계산값 여부} 또는 null(그 해 기준 없음)
  function limitOf(p, year, n) {
    if (p.years.indexOf(year) < 0) return null;
    var list = p.amounts && p.amounts[year];
    if (list) return { v: list[n - 1], calc: false };
    return { v: Math.round(D.median[year][n - 1] * p.pct / 100), calc: true };
  }

  // 근로·사업소득 공제(한부모): (소득 - flat) × (1 - rate%), 0 아래로 내려가지 않음. deduct_ages 는 부모 나이 선택값(ageIdx)으로 고름
  function deductOf(p, ageIdx) { return p.deduct_ages ? p.deduct_ages[ageIdx] : p.deduct; }
  function counted(p, income, ageIdx) {
    var d = deductOf(p, ageIdx);
    if (!d) return income;
    return Math.round(Math.max(0, income - (d.flat || 0)) * (100 - d.rate) / 100);
  }

  function setup(box) {
    var keys = box.getAttribute("data-keys").split(",").map(function (s) { return s.trim(); });
    var progs = keys.map(function (k) { return D.programs.filter(function (p) { return p.name === k; })[0]; }).filter(Boolean);
    if (!progs.length) { box.hidden = true; return; }

    var years = [];
    progs.forEach(function (p) { p.years.forEach(function (y) { if (years.indexOf(y) < 0) years.push(y); }); });
    years.sort();
    var now = new Date(), cur = now.getFullYear();
    var year = years.indexOf(cur) >= 0 ? cur : years[years.length - 1] < cur ? years[years.length - 1] : years[0];

    var sizeEl = box.querySelector(".calc-size"), incEl = box.querySelector(".calc-income");
    var out = box.querySelector(".calc-out"), seg = box.querySelector(".calc-years");
    var ageP = progs.filter(function (p) { return p.deduct_ages; })[0], ageEl = box.querySelector(".calc-agesel"), ageIdx = 0;
    if (ageP) {
      ageEl.innerHTML = ageP.deduct_ages.map(function (a, i) { return '<option value="' + i + '">' + esc(a.label) + "</option>"; }).join("");
      ageIdx = ageP.deduct_ages.length > 1 ? 1 : 0;   // 기본은 30%만 빼는 35~64세(가장 덜 유리한 쪽)
      ageEl.value = ageIdx;
      var ageLab = box.querySelector(".calc-age"); ageLab.hidden = false;
      if (ageP.age_label) ageLab.firstChild.nodeValue = ageP.age_label + " ";
      ageEl.addEventListener("change", function () { ageIdx = +ageEl.value; render(); });
    }
    if (years.length > 1) {
      seg.innerHTML = years.map(function (y) { return '<button type="button" data-year="' + y + '" aria-pressed="' + (y === year) + '">' + y + "년 기준</button>"; }).join("");
      seg.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        year = +b.getAttribute("data-year");
        seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        render();
      });
    } else seg.hidden = true;

    function render() {
      var n = +sizeEl.value, raw = incEl.value.trim();
      var income = raw === "" ? null : Math.round(parseFloat(raw) * 10000);
      var med = D.median[year] && D.median[year][n - 1];
      var html = "";
      if (income !== null && !(income >= 0)) income = null;
      if (income !== null && med) {
        html += '<p class="calc-pct">' + year + "년 " + n + "인 가구 기준 중위소득(월 " + won(med) + ")의 <b>약 " + Math.round(income / med * 100) + "%</b>예요.</p>";
      }
      html += progs.map(function (p) {
        var lim = limitOf(p, year, n);
        var name = "<b>" + esc(p.name) + "</b><small>중위소득 " + p.pct + "% · " + esc(p.basis) + (p.note ? " · " + esc(p.note) : "") + "</small>";
        if (!lim) return '<div class="calc-row"><div>' + name + '</div><div class="calc-res is-none">' + year + "년 기준 발표 전</div></div>";
        if (lim.v === null) return '<div class="calc-row"><div>' + name + '</div><div class="calc-res is-none">' + n + "인 칸은 원문 표에 없어요</div></div>";
        var line = "기준 월 " + won(lim.v) + " 이하" + (lim.calc ? "<em>계산값</em>" : "");
        if (income === null) return '<div class="calc-row"><div>' + name + '</div><div class="calc-res">' + line + "</div></div>";
        var c = counted(p, income, ageIdx), ok = c <= lim.v;
        var how = deductOf(p, ageIdx) ? "<small>" + esc(p.deduct_on || "근로·사업소득") + "이면 공제 뒤 " + won(c) + "으로 비교</small>" : "";
        var verdict = ok ? "입력한 소득만 보면 기준 안이에요" : "기준보다 " + won(c - lim.v) + " 많아요";
        return '<div class="calc-row ' + (ok ? "is-in" : "is-out") + '"><div>' + name + '</div><div class="calc-res"><strong>' + verdict + "</strong>" + line + how + "</div></div>";
      }).join("");
      if (income !== null) {
        var inP = [], outP = [];
        progs.forEach(function (p) { var l = limitOf(p, year, n); if (l && l.v !== null) (counted(p, income, ageIdx) <= l.v ? inP : outP).push(p); });
        if (inP.some(function (p) { return p.basis === "소득인정액"; })) html += '<p class="calc-hint">소득인정액은 재산을 소득으로 바꾼 금액까지 더해서, 재산이 있으면 위 금액보다 커져요.</p>';
        if (inP.some(function (p) { return p.basis === "소득"; })) html += '<p class="calc-hint">긴급복지는 재산·금융재산 기준과 갑작스러운 위기 상황 조건을 따로 봐요.</p>';
        if (inP.length) html += '<p class="calc-hint">나이·가구·부양의무자 같은 다른 조건도 위 글에서 함께 확인하세요.</p>';
        var sp = progs.every(function (p) { return /한부모/.test(p.name); });
        if (outP.length) html += '<p class="calc-hint">기준보다 많게 나와도 제도에 따라 빼 주는 소득(공제)이 있어 실제로는 달라질 수 있어요. 기준에 가깝다면 주민센터나 ' + (sp ? "가족상담전화(1577-4206)" : "보건복지상담센터(129)") + "에 물어보세요.</p>";
      }
      out.innerHTML = html;
    }
    sizeEl.addEventListener("change", render);
    incEl.addEventListener("input", render);
    render();
  }

  document.querySelectorAll(".calc-box[data-keys]").forEach(setup);
})();
