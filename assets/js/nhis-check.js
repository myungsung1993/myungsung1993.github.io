// 건강보험료 판정 계산기 (_includes/nhis-check.html). 숫자는 _data/nhis.yml 원문 표 그대로.
(function () {
  var el = document.getElementById("nhis-check-data");
  if (!el) return;
  var T = JSON.parse(el.textContent);
  var num = function (v) { return v.toLocaleString("ko-KR") + "원"; };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); };

  document.querySelectorAll(".nhis-box").forEach(function (box) {
    var t = T[box.getAttribute("data-table")];
    if (!t) { box.hidden = true; return; }
    var want = (box.getAttribute("data-pcts") || "").split(",").map(function (s) { return +s.trim(); }).filter(Boolean);
    var tiers = t.tiers.filter(function (x) { return !want.length || want.indexOf(x.pct) >= 0; });
    var name = box.getAttribute("data-name") || "";
    var sizeEl = box.querySelector(".calc-size"), typeEl = box.querySelector(".nhis-type");
    var inEl = box.querySelector(".calc-income"), out = box.querySelector(".calc-out");

    function render() {
      var n = +sizeEl.value, ty = typeEl.value, raw = inEl.value.trim();
      var fee = raw === "" ? null : Math.round(parseFloat(raw));
      if (fee !== null && !(fee >= 0)) fee = null;
      var firstIn = null, gapBefore = false, anyCell = false;
      var rows = tiers.map(function (x) {
        var lim = x[ty][n - 1], label = esc((x.label ? x.label + " · " : "") + "기준 중위소득 " + x.pct + "%");
        if (lim === null || lim === undefined) { if (firstIn === null) gapBefore = true; return '<div class="calc-row"><div><b>' + label + '</b></div><div class="calc-res is-none">' + n + "인 칸 없음</div></div>"; }
        anyCell = true;
        var line = "월 " + num(lim) + " 이하";
        if (fee === null) return '<div class="calc-row"><div><b>' + label + '</b></div><div class="calc-res">' + line + "</div></div>";
        var ok = fee <= lim;
        if (ok && firstIn === null) firstIn = x;
        return '<div class="calc-row ' + (ok ? "is-in" : "is-out") + '"><div><b>' + label + '</b></div><div class="calc-res"><strong>' +
          (ok ? "보험료만 보면 기준 안이에요" : "기준보다 " + num(fee - lim) + " 많아요") + "</strong>" + line + "</div></div>";
      }).join("");
      var html = rows;
      if (fee !== null) {
        var tier = firstIn ? esc(!firstIn.label ? "중위소득 " + firstIn.pct + "% 이하" : /\(/.test(firstIn.label) ? firstIn.label + " · 중위소득 " + firstIn.pct + "% 이하" : firstIn.label + "(중위소득 " + firstIn.pct + "% 이하)") : "";
        if (!anyCell) html = '<p class="calc-pct">이 가구원 수는 원문 표에 기준이 없어요. 보건소·주민센터에 확인하세요.</p>' + html;
        else if (firstIn && gapBefore) html = '<p class="calc-pct">이 가구원 수는 원문 표에 낮은 구간이 없어서, <b>' + tier + "</b> 범위 안인지만 볼 수 있어요. 본인부담 등급은 주민센터에서 확인하세요.</p>" + html;
        else if (firstIn) html = '<p class="calc-pct">입력한 보험료로 보면 ' + esc(name) + " <b>" + tier + "</b> 구간에 들어요.</p>" + html;
        else html = '<p class="calc-pct">' + esc(t.over || "입력한 보험료는 위 기준보다 많아요. 기준을 넘으면 지원이 없거나 따로 정한 예외 조건만 있을 수 있어요. 글에서 확인하세요.") + "</p>" + html;
      }
      html += '<p class="calc-hint">' + esc(t.rule) + "</p>";
      out.innerHTML = html;
    }
    [sizeEl, typeEl].forEach(function (x) { x.addEventListener("change", render); });
    inEl.addEventListener("input", render);
    render();
  });
})();
