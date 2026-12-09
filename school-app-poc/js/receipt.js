/* Fee receipt in the department's receipt format: emblem and title, application / transaction no. / date,
   payer details, amount box, amount in words and the non-refundable note. Used by receipt.html (print / PDF)
   and drawn as a PNG that is attached to the application as document "challan". */
window.DPE_RECEIPT = (function ($) {
  "use strict";
  var E = function (s) { return DPE.esc(s); };

  var ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  var TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  function two(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : ""); }
  function three(n) { return (n >= 100 ? ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " : "") : "") + (n % 100 ? two(n % 100) : ""); }
  /* Indian numbering: crore, lakh, thousand */
  function words(n) {
    n = Math.floor(Number(n) || 0);
    if (!n) return "zero rupees only";
    var parts = [], cr = Math.floor(n / 10000000), lk = Math.floor(n / 100000) % 100, th = Math.floor(n / 1000) % 100, rest = n % 1000;
    if (cr) parts.push(three(cr) + " crore");
    if (lk) parts.push(two(lk) + " lakh");
    if (th) parts.push(two(th) + " thousand");
    if (rest) parts.push(three(rest));
    return parts.join(" ") + " rupees only";
  }
  /* QR code with the receipt details (vendor/qrcode.js); empty when the library is not loaded */
  function qrUrl(a) {
    if (typeof window.qrcode !== "function") return "";
    var p = a.payment || {};
    try {
      var q = window.qrcode(0, "M");
      q.addData("DPE Gujarat fee receipt | Application " + a.appNo + " | Transaction " + (p.txnId || "") + " | Amount " + (p.amount || a.fee || 0) + " | " + dmy(p.paidAt) + " | " + String(p.status || "success").toUpperCase());
      q.make();
      return q.createDataURL(4, 0);
    } catch (e) { return ""; }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dmy(iso) { var d = new Date(iso); return isNaN(d) ? "" : pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
  /* a stable number of the given length made from a seed (older demo payments have no bank reference stored) */
  function digits(seed, len) {
    var h = 0, out = "";
    for (var i = 0; out.length < len; i++) { h = (h * 31 + seed.charCodeAt(i % seed.length) + i) % 1000003; out += String(h % 10); }
    return out;
  }
  var BANK = { upi: "UPI", card: "Debit / credit card", netbanking: "Net banking" };
  function rows(a) {
    var p = a.payment || {}, d = a.data || {};
    return [
      ["Name of the trust / applicant", d.trust_name || "—"],
      ["Managing trustee / president", d.president_name || d.corr_name || "—"],
      ["School name", d.school_name || "—"],
      ["Application type", (DPE_I18N.en["type." + a.type] || a.type) + " / " + (DPE_I18N.gu["type." + a.type] || "")],
      ["Phone no", d.corr_mobile || "—"],
      ["Email id", d.corr_email || "—"],
      ["Name of the Bank", p.bank || BANK[p.method] || "—"],
      ["Status", String(p.status || "success").toUpperCase()],
      ["Bank Ref No", p.bankRef || digits(p.txnId || a.id, 13)],
      ["CIN No", p.cin || digits((p.txnId || a.id) + "cin", 26)]
    ];
  }
  var NOTE_GU = "નવી બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા / વર્ગ વધારો / ક્રમિક વધારો મંજૂરી અંગેની દરખાસ્ત ફી નોન રિફંડેબલ છે જેની ખાસ નોંધ લેવી.";
  var TITLE = "Fees receipt for approval of a Non-Grant in Aid private primary school (new school / additional class / progressive class).";

  function html(a) {
    var p = a.payment || {};
    return '<section class="rc-page">' +
      '<div class="rc-watermark" aria-hidden="true"><img src="img/emblem.png" alt=""><svg viewBox="0 0 300 300"><defs><path id="rcArc" d="M150,150 m-118,0 a118,118 0 1,1 236,0 a118,118 0 1,1 -236,0"/></defs>' +
      '<text><textPath href="#rcArc" startOffset="2%">Director of Primary Education ★ Gandhinagar ★</textPath></text></svg></div>' +
      '<header class="rc-head"><img class="rc-emblem" src="img/emblem.png" alt=""><div class="rc-title"><div class="rc-org">Directorate of Primary Education</div>' +
      '<div class="rc-dept">Education Department - Government of Gujarat</div></div><div class="rc-right">' + (qrUrl(a) ? '<img class="rc-qr" src="' + qrUrl(a) + '" alt="QR">' : "") + "</div></header>" +
      '<p class="rc-sub">' + E(TITLE) + "</p>" +
      '<div class="rc-ids"><div><strong>Application No:-</strong><br>' + E(a.appNo) + '</div><div><strong>Transaction no:-</strong><br>' + E(p.txnId || "—") + "</div>" +
      '<div><strong>Date:-</strong><br>' + E(dmy(p.paidAt)) + "</div></div>" +
      '<table class="rc-rows">' + $.map(rows(a), function (r) { return "<tr><th>" + E(r[0]) + ":</th><td>" + E(r[1]) + "</td></tr>"; }).join("") + "</table>" +
      '<table class="rc-amount"><tr><th>Amount</th><td>' + E(String(p.amount || a.fee || 0)) + "</td></tr></table>" +
      '<p class="rc-words">(Amount in words: ' + E(words(p.amount || a.fee)) + ")</p>" +
      '<p class="rc-note">NOTE: ' + E(NOTE_GU) + "</p></section>";
  }

  /* the same receipt drawn on a canvas, for the document list (PNG) */
  function png(a) {
    var d = $.Deferred(), p = a.payment || {};
    var fonts = document.fonts && document.fonts.load ? $.when(document.fonts.load('700 16px "Noto Sans"'), document.fonts.load('16px "Noto Sans Gujarati"')) : $.Deferred().resolve();
    var img = new Image(), imgOk = $.Deferred(), qr = new Image(), qrOk = $.Deferred(), qu = qrUrl(a);
    qr.onload = function () { qrOk.resolve(); }; qr.onerror = function () { qrOk.resolve(); };
    if (qu) qr.src = qu; else qrOk.resolve();
    img.onload = function () { imgOk.resolve(); }; img.onerror = function () { imgOk.resolve(); };
    img.src = "img/emblem.png";
    /* on file:// pages the emblem taints the canvas, so draw again without it if the export is refused */
    function draw(useImg) {
        var W = 1000, H = 900, c = document.createElement("canvas"); c.width = W; c.height = H;
        var x = c.getContext("2d"), F = '"Noto Sans", "Noto Sans Gujarati", Arial, sans-serif';
        x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
        x.strokeStyle = "#444"; x.lineWidth = 2; x.strokeRect(10, 10, W - 20, H - 20);
        // watermark: faint emblem with the office name round it
        x.save(); x.globalAlpha = 0.12;
        if (useImg && img.naturalWidth) x.drawImage(img, W / 2 - 80, 330, 160, 160 * img.naturalHeight / img.naturalWidth);
        x.fillStyle = "#1a3a8a"; x.font = "700 34px " + F; x.textAlign = "center";
        var txt = "Director of Primary Education ★ Gandhinagar ★", r = 190, cx = W / 2, cy = 420, ang = -Math.PI * 0.95;
        for (var i = 0; i < txt.length; i++) {
          var a1 = ang + i * (1.9 * Math.PI / txt.length);
          x.save(); x.translate(cx + r * Math.cos(a1), cy + r * Math.sin(a1)); x.rotate(a1 + Math.PI / 2); x.fillText(txt[i], 0, 0); x.restore();
        }
        x.restore();
        if (useImg && img.naturalWidth) x.drawImage(img, 60, 40, 60, 60 * img.naturalHeight / img.naturalWidth);
        if (qu && qr.naturalWidth) { x.imageSmoothingEnabled = false; x.drawImage(qr, W - 140, 36, 84, 84); }
        x.textAlign = "center"; x.fillStyle = "#111";
        x.font = "700 26px " + F; x.fillText("Directorate of Primary Education", W / 2, 80);
        x.font = "400 20px " + F; x.fillText("Education Department - Government of Gujarat", W / 2, 118);
        x.strokeStyle = "#999"; x.lineWidth = 1; x.beginPath(); x.moveTo(60, 140); x.lineTo(W - 60, 140); x.stroke();
        x.font = "700 15px " + F; x.fillText(TITLE.length > 110 ? TITLE.slice(0, TITLE.indexOf("(") - 1) : TITLE, W / 2, 178);
        var cols = [["Application No:-", a.appNo], ["Transaction no:-", p.txnId || "—"], ["Date:-", dmy(p.paidAt)]];
        $.each(cols, function (i, cl) {
          var cxx = [190, W / 2, W - 150][i];
          x.font = "700 19px " + F; x.fillText(cl[0], cxx, 235);
          x.font = "400 19px " + F; x.fillText(String(cl[1]), cxx, 262);
        });
        x.textAlign = "left";
        var y = 330;
        $.each(rows(a), function (_, rw) {
          x.font = "700 16px " + F; x.fillText(rw[0] + ":", 60, y);
          x.font = "700 16px " + F; x.fillText(String(rw[1]).slice(0, 60), 400, y);
          y += 34;
        });
        y += 10;
        x.strokeStyle = "#444"; x.lineWidth = 2; x.strokeRect(60, y, W - 120, 56); x.beginPath(); x.moveTo(250, y); x.lineTo(250, y + 56); x.stroke();
        x.font = "700 19px " + F; x.textAlign = "center"; x.fillText("Amount", 155, y + 36);
        x.font = "400 19px " + F; x.fillText(String(p.amount || a.fee || 0), (250 + W - 60) / 2, y + 36);
        x.textAlign = "left"; y += 96;
        x.font = "700 16px " + F; x.fillText("(Amount in words: " + words(p.amount || a.fee) + ")", 60, y);
        y += 36; x.fillText("NOTE: " + NOTE_GU.slice(0, 60), 60, y);
        y += 30; x.fillText(NOTE_GU.slice(60), 60, y);
        return c.toDataURL("image/png");
    }
    $.when(fonts, imgOk, qrOk).always(function () {
      try {
        var url;
        try { url = draw(true); } catch (e1) { url = draw(false); }
        d.resolve({ name: "fee-receipt-" + (p.txnId || a.appNo) + ".png", type: "image/png", size: Math.round(url.length * 0.75), data: url, uploadedAt: p.paidAt, auto: true });
      } catch (e) { d.resolve(null); }
    });
    return d.promise();
  }

  return { html: html, png: png, words: words, digits: digits };
})(jQuery);
