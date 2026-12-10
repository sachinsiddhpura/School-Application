/* The fee-payment step, shown after the wizard's preview: a mocked payment page (no real gateway
 * - matches the POC, which is explicit that this is a demo), ending with a call to the real
 * POST /api/applications/{id}/payment, which both records the payment and submits the application.
 */
(function ($) {
  "use strict";
  var T = DPE.t, E = DPE.esc;
  var TYPE_KEY = { New1To5: "type.new_1_5", New6To8: "type.new_6_8", AddStd: "type.add_std", SeqStd: "type.seq_std" };

  DPE.ready({ role: "Applicant" }, function (s) {
    var id = DPE.qs("id"), method = "upi", app = null, done = null;

    function load() { return DPE.api.get("/api/applications/" + id); }

    function render() {
      load().then(function (a) {
        app = a;
        if (a.status === "Submitted") {
          $("#payArea").html('<div class="alert alert-info">' + E(T("pay.already")) + '</div>');
          return;
        }
        if (a.status !== "Draft" && a.status !== "PaymentPending") {
          $("#payArea").html('<div class="alert alert-danger">' + E(T("view.notFound")) + "</div>");
          return;
        }
        var summary = '<div class="card page-card mb-4"><div class="card-body p-4"><h2 class="h6 fw-bold text-uppercase text-muted mb-3">' + E(T("pay.summary")) + "</h2>" +
          '<dl class="row mb-0">' +
          '<dt class="col-sm-5">' + E(T("col.school")) + '</dt><dd class="col-sm-7">' + E(a.schoolName || "—") + "</dd>" +
          '<dt class="col-sm-5">' + E(T("col.type")) + '</dt><dd class="col-sm-7">' + E(T(TYPE_KEY[a.type] || a.type)) + "</dd>" +
          '<dt class="col-sm-5">' + E(T("pay.amount")) + '</dt><dd class="col-sm-7 fs-4 fw-bold text-primary">₹ ' + E(DPE.num(a.feeAmount)) + "</dd></dl></div></div>";

        if (done) {
          $("#payArea").html(summary +
            '<div class="card page-card border-success"><div class="card-body p-4 text-center">' +
            '<i class="bi bi-check-circle-fill text-success display-4"></i>' +
            '<p class="lead mt-3">' + E(T("pay.success")) + "</p>" +
            '<p class="mb-1">' + E(T("col.appNo")) + ": <strong>" + E(done.application.appNo) + "</strong></p>" +
            '<p class="mb-4">' + E(T("pay.txn")) + ": <strong>" + E(done.transactionNo) + "</strong></p>" +
            '<div class="d-flex flex-wrap gap-2 justify-content-center">' +
            '<a class="btn btn-outline-secondary" href="/receipt?id=' + encodeURIComponent(id) + '" target="_blank"><i class="bi bi-receipt me-1"></i>' + E(T("rc.view") || "View / print fee receipt") + "</a>" +
            '<a class="btn btn-outline-primary" href="/dashboard">' + E(T("pay.toDashboard")) + "</a></div></div></div>");
          return;
        }

        var backLink = a.status === "PaymentPending"
          ? '<button type="button" class="btn btn-sm btn-outline-primary mb-3" id="backToForm"><i class="bi bi-arrow-left me-1"></i>' + E(T("pay.backToForm")) + "</button>"
          : "";
        var banks = ["State Bank of India", "Bank of Baroda", "HDFC Bank", "ICICI Bank", "Punjab National Bank"];
        var methodBody = {
          upi: '<div class="field"><label class="form-label" for="upiId">' + E(T("pay.upiId")) + '</label><input id="upiId" class="form-control" placeholder="name@bank" value="demo@upi"><div class="invalid-feedback"></div></div>',
          card: '<div class="row g-3"><div class="col-12 field"><label class="form-label" for="cardNo">' + E(T("pay.cardNo")) + '</label><input id="cardNo" class="form-control" inputmode="numeric" maxlength="19" value="4111 1111 1111 1111"><div class="invalid-feedback"></div></div>' +
            '<div class="col-md-6 field"><label class="form-label" for="cardName">' + E(T("pay.cardName")) + '</label><input id="cardName" class="form-control" value="' + E(s.name) + '"><div class="invalid-feedback"></div></div>' +
            '<div class="col-6 col-md-3 field"><label class="form-label" for="cardExp">' + E(T("pay.expiry")) + '</label><input id="cardExp" class="form-control" maxlength="5" value="12/29"><div class="invalid-feedback"></div></div>' +
            '<div class="col-6 col-md-3 field"><label class="form-label" for="cardCvv">' + E(T("pay.cvv")) + '</label><input id="cardCvv" type="password" class="form-control" maxlength="3" value="123"><div class="invalid-feedback"></div></div></div>',
          netbanking: '<div class="field"><label class="form-label" for="bank">' + E(T("pay.bank")) + '</label><select id="bank" class="form-select"><option value="">' + E(T("choose")) + "</option>" +
            $.map(banks, function (b) { return "<option>" + E(b) + "</option>"; }).join("") + '</select><div class="invalid-feedback"></div></div>'
        };
        $("#payArea").html(backLink + summary +
          '<div class="card page-card"><div class="card-body p-4">' +
          '<div id="payAlert"></div>' +
          '<h2 class="h6 fw-bold mb-3">' + E(T("pay.method")) + "</h2>" +
          '<div class="btn-group w-100 mb-4 flex-wrap" role="group">' +
          $.map(["upi", "card", "netbanking"], function (m) {
            return '<input type="radio" class="btn-check" name="payMethod" id="pm_' + m + '" value="' + m + '"' + (m === method ? " checked" : "") + '>' +
              '<label class="btn btn-outline-primary" for="pm_' + m + '"><i class="bi ' + { upi: "bi-phone", card: "bi-credit-card", netbanking: "bi-bank" }[m] + ' me-1"></i>' + E(T("pay." + m)) + "</label>";
          }).join("") + "</div>" +
          '<div id="methodBody" class="mb-4">' + methodBody[method] + "</div>" +
          '<button id="payBtn" class="btn btn-success btn-lg w-100"><i class="bi bi-lock-fill me-1"></i>' + E(T("pay.payBtn", { amount: DPE.num(a.feeAmount) })) + "</button>" +
          '<p class="small text-muted text-center mt-3 mb-0"><i class="bi bi-info-circle me-1"></i>' + E(T("pay.demo")) + "</p></div></div>");
      }).catch(function (err) {
        $("#payArea").html('<div class="alert alert-danger">' + E(err.message || T("view.notFound")) + "</div>");
      });
    }

    function bad($i, key) { $i.addClass("is-invalid").closest(".field").find(".invalid-feedback").addClass("d-block").text(T(key)); return false; }
    function validate() {
      $("#methodBody .is-invalid").removeClass("is-invalid");
      var ok = true;
      if (method === "upi" && !/^[\w.\-]{2,}@[a-z]{2,}$/i.test($.trim($("#upiId").val()))) ok = bad($("#upiId"), "err.required");
      if (method === "card") {
        if (!/^\d{16}$/.test($("#cardNo").val().replace(/\s/g, ""))) ok = bad($("#cardNo"), "err.number");
        if (!$.trim($("#cardName").val())) ok = bad($("#cardName"), "err.required");
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test($("#cardExp").val())) ok = bad($("#cardExp"), "err.required");
        if (!/^\d{3}$/.test($("#cardCvv").val())) ok = bad($("#cardCvv"), "err.number");
      }
      if (method === "netbanking" && !$("#bank").val()) ok = bad($("#bank"), "err.required");
      return ok;
    }

    $("#payArea").on("change", "input[name='payMethod']", function () { method = this.value; render(); });
    $("#payArea").on("click", "#backToForm", function () { window.location.href = "/apply?id=" + encodeURIComponent(id) + "&step=preview"; });
    $("#payArea").on("click", "#payBtn", function () {
      if (!validate()) return;
      var $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm me-2"></span>' + E(T("pay.processing")));
      DPE.api.post("/api/applications/" + id + "/payment", { method: method, amount: app.feeAmount })
        .then(function (result) { done = result; render(); DPE.notify("success", E(T("pay.success")), T("pay.successTitle")); })
        .catch(function (err) {
          $b.prop("disabled", false).html('<i class="bi bi-lock-fill me-1"></i>' + E(T("pay.payBtn", { amount: DPE.num(app.feeAmount) })));
          DPE.alertBox($("#payAlert"), "danger", E(err.message || T("err.storage", { msg: "" })));
        });
    });
    $(document).on("dpe:lang", render);
    render();
  });
})(jQuery);
