/* Fee receipt in the department's receipt format: emblem and title, application / transaction no. /
 * date, payer details, amount box, amount in words and the non-refundable note. Used by the
 * /receipt page (print / PDF). Ported from the POC's js/receipt.js; drops its canvas-drawn PNG
 * export (DPE_RECEIPT.png), which existed there only to auto-attach the receipt as an application
 * document - our backend doesn't model a receipt as an uploaded document.
 */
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
      q.addData("DPE Gujarat fee receipt | Application " + a.appNo + " | Transaction " + (p.transactionNo || "") + " | Amount " + (p.amount || 0) + " | " + dmy(p.paidAt) + " | " + String(p.status || "Success").toUpperCase());
      q.make();
      return q.createDataURL(4, 0);
    } catch (e) { return ""; }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dmy(iso) { var d = new Date(iso); return isNaN(d) ? "" : pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
  var BANK = { upi: "UPI", card: "Debit / credit card", netbanking: "Net banking" };
  var TYPE_KEY = { New1To5: "new_1_5", New6To8: "new_6_8", AddStd: "add_std", SeqStd: "seq_std" };
  function typeLabel(a) {
    var k = "type." + (TYPE_KEY[a.type] || "");
    return (window.DPE_I18N.en[k] || a.type) + " / " + (window.DPE_I18N.gu[k] || "");
  }
  function rows(a) {
    var p = a.payment || {}, d = a.data || {};
    return [
      ["Name of the trust / applicant", d.trust_name || "—"],
      ["Managing trustee / president", d.president_name || "—"],
      ["School name", d.school_name || "—"],
      ["Application type", typeLabel(a)],
      ["Phone no", d.corr_mobile || "—"],
      ["Email id", d.corr_email || "—"],
      ["Name of the Bank", BANK[p.method] || "—"],
      ["Status", String(p.status || "Success").toUpperCase()],
      ["Bank Ref No", p.transactionNo || "—"],
      ["CIN No", p.receiptNo || "—"]
    ];
  }
  var NOTE_GU = "નવી બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા / વર્ગ વધારો / ક્રમિક વધારો મંજૂરી અંગેની દરખાસ્ત ફી નોન રિફંડેબલ છે જેની ખાસ નોંધ લેવી.";
  var TITLE = "Fees receipt for approval of a Non-Grant in Aid private primary school (new school / additional class / progressive class).";

  function html(a) {
    var p = a.payment || {};
    return '<section class="rc-page">' +
      '<div class="rc-watermark" aria-hidden="true"><img src="/img/emblem.png" alt=""><svg viewBox="0 0 300 300"><defs><path id="rcArc" d="M150,150 m-118,0 a118,118 0 1,1 236,0 a118,118 0 1,1 -236,0"/></defs>' +
      '<text><textPath href="#rcArc" startOffset="2%">Director of Primary Education ★ Gandhinagar ★</textPath></text></svg></div>' +
      '<header class="rc-head"><img class="rc-emblem" src="/img/emblem.png" alt=""><div class="rc-title"><div class="rc-org">Directorate of Primary Education</div>' +
      '<div class="rc-dept">Education Department - Government of Gujarat</div></div><div class="rc-right">' + (qrUrl(a) ? '<img class="rc-qr" src="' + qrUrl(a) + '" alt="QR">' : "") + "</div></header>" +
      '<p class="rc-sub">' + E(TITLE) + "</p>" +
      '<div class="rc-ids"><div><strong>Application No:-</strong><br>' + E(a.appNo) + '</div><div><strong>Transaction no:-</strong><br>' + E(p.transactionNo || "—") + "</div>" +
      '<div><strong>Date:-</strong><br>' + E(dmy(p.paidAt)) + "</div></div>" +
      '<table class="rc-rows">' + $.map(rows(a), function (r) { return "<tr><th>" + E(r[0]) + ":</th><td>" + E(r[1]) + "</td></tr>"; }).join("") + "</table>" +
      '<table class="rc-amount"><tr><th>Amount</th><td>' + E(String(p.amount || 0)) + "</td></tr></table>" +
      '<p class="rc-words">(Amount in words: ' + E(words(p.amount)) + ")</p>" +
      '<p class="rc-note">NOTE: ' + E(NOTE_GU) + "</p></section>";
  }

  return { html: html, words: words };
})(jQuery);
