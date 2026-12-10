/* Registration and login against the real REST API (replaces the POC's js/auth.js, which wrote
   straight into the local JSON data store). Validation rules are unchanged from the POC. */
(function ($) {
  "use strict";
  var T = function (k, v) { return DPE.t(k, v); };
  var RX = {
    name: /^[A-Za-z઀-૿][A-Za-z઀-૿ .'-]{1,59}$/,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    mobile: /^[6-9]\d{9}$/,
    password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/
  };

  function setError($f, key) {
    $f.addClass("is-invalid").removeClass("is-valid");
    $f.closest(".field").find(".invalid-feedback").addClass("d-block").text(T(key)).attr("data-err", key);
    return false;
  }
  function setValid($f) {
    $f.removeClass("is-invalid").addClass("is-valid");
    $f.closest(".field").find(".invalid-feedback").removeClass("d-block").removeAttr("data-err");
    return true;
  }
  $(document).on("dpe:lang", function () {
    $(".invalid-feedback[data-err]").each(function () { $(this).text(T($(this).attr("data-err"))); });
  });

  function passwordScore(pw) {
    var s = 0;
    if (pw.length >= 8) s++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  }

  /* ---------------- register ---------------- */
  DPE.ready(function () {
    var $form = $("#registerForm");
    if (!$form.length) return;

    function fillDistricts() {
      var cur = $("#district").val();
      $("#district").html('<option value="">' + DPE.esc(T("choose")) + "</option>" + $.map(DPE.loc.districts(), function (d) {
        return '<option value="' + DPE.esc(d.id) + '">' + DPE.esc(DPE.L(d)) + "</option>";
      }).join("")).val(cur);
    }
    fillDistricts();
    $(document).on("dpe:lang", fillDistricts);

    $("#password").on("input", function () {
      var s = passwordScore($(this).val());
      var colors = ["#e53935", "#e53935", "#fb8c00", "#43a047", "#1565c0"];
      $("#strengthBar span").css({ width: (s * 25) + "%", background: colors[s] });
    });

    var v = {
      fullName: function ($f) { var x = $.trim($f.val()); return !x ? setError($f, "err.required") : !RX.name.test(x) ? setError($f, "err.name") : setValid($f); },
      trustName: function ($f) { return $.trim($f.val()).length < 3 ? setError($f, "err.required") : setValid($f); },
      email: function ($f) {
        var x = $.trim($f.val());
        if (!x) return setError($f, "err.required");
        if (!RX.email.test(x)) return setError($f, "err.email");
        return setValid($f);
      },
      mobile: function ($f) { var x = $.trim($f.val()); return !x ? setError($f, "err.required") : !RX.mobile.test(x) ? setError($f, "err.mobile") : setValid($f); },
      district: function ($f) { return !$f.val() ? setError($f, "err.required") : setValid($f); },
      password: function ($f) { var x = $f.val(); return !x ? setError($f, "err.required") : !RX.password.test(x) ? setError($f, "err.password") : setValid($f); },
      confirmPassword: function ($f) { var x = $f.val(); return !x ? setError($f, "err.required") : x !== $("#password").val() ? setError($f, "err.match") : setValid($f); },
      terms: function ($f) { return !$f.is(":checked") ? setError($f, "err.terms") : setValid($f); }
    };
    $.each(v, function (id, fn) { $("#" + id).on("blur change", function () { fn($(this)); }); });

    $form.on("submit", function (e) {
      e.preventDefault();
      var ok = true;
      $.each(v, function (id, fn) { if (!fn($("#" + id))) ok = false; });
      if (!ok) {
        DPE.alertBox($("#formAlert"), "danger", '<i class="bi bi-exclamation-triangle me-1"></i>' + DPE.esc(T("err.fix")));
        $form.find(".is-invalid").first().trigger("focus");
        return;
      }
      var email = $.trim($("#email").val()).toLowerCase();
      var $btn = $form.find("button[type='submit']").prop("disabled", true);
      DPE.api.post("/api/auth/register", {
        fullName: $.trim($("#fullName").val()),
        email: email,
        mobile: $.trim($("#mobile").val()),
        password: $("#password").val()
      }).then(function () {
        DPE.notify("success", DPE.esc(T("reg.success")), T("reg.successTitle"))
          .always(function () { window.location.href = "/?tab=login&registered=" + encodeURIComponent(email); });
      }).catch(function (err) {
        $btn.prop("disabled", false);
        DPE.alertBox($("#formAlert"), "danger", DPE.esc(err.message || T("err.fix")));
      });
    });

    $form.on("reset", function () {
      $form.find(".is-invalid, .is-valid").removeClass("is-invalid is-valid");
      $form.find(".invalid-feedback").removeClass("d-block").removeAttr("data-err");
      $("#strengthBar span").css("width", 0);
      $("#formAlert").empty();
    });
  });

  /* ---------------- login ---------------- */
  DPE.ready(function (s) {
    var $form = $("#loginForm");
    if (!$form.length) return;
    if (s) { window.location.replace(DPE.homeFor(s.role)); return; }

    var reg = DPE.qs("registered");
    if (reg) {
      $("#loginEmail").val(reg);
      DPE.alertBox($("#formAlert"), "success", '<i class="bi bi-check-circle me-1"></i>' + DPE.esc(T("login.registered")));
    }

    $form.on("submit", function (e) {
      e.preventDefault();
      var $e = $("#loginEmail"), $p = $("#loginPassword"), ok = true;
      var em = $.trim($e.val());
      if (!em) ok = setError($e, "err.required"); else if (!RX.email.test(em)) ok = setError($e, "err.email"); else setValid($e);
      if (!$p.val()) ok = setError($p, "err.required") && ok; else setValid($p);
      if (!ok) return;

      var $btn = $form.find("button[type='submit']").prop("disabled", true);
      DPE.api.post("/api/auth/login", { email: em, password: $p.val() }).then(function (auth) {
        DPE.session.set(auth, $("#rememberMe").is(":checked"));
        var next = DPE.qs("next");
        var dest = next && /^\/[a-z]+(\?[\w=&%.\-]*)?$/i.test(next) ? next : DPE.homeFor(auth.role);
        DPE.notify("success", DPE.esc(T("login.welcome", { name: auth.fullName })), T("login.welcomeTitle"), 1200)
          .always(function () { window.location.href = dest; });
      }).catch(function (err) {
        $btn.prop("disabled", false);
        $p.addClass("is-invalid").removeClass("is-valid");
        DPE.notify("danger", DPE.esc((err && err.message) || T("login.invalid")), T("login.failTitle"));
      });
    });

    $("#forgotLink").on("click", function (e) {
      e.preventDefault();
      DPE.alertBox($("#formAlert"), "info", '<i class="bi bi-info-circle me-1"></i>' + DPE.esc(T("login.forgotMsg")));
    });
  });
})(jQuery);
