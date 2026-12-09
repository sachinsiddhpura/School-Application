/*
 * Application form definitions, taken from the two official forms:
 *   - "Application form New School" (new non-grant private primary school)  -> types new_1_5, new_6_8
 *   - "Varg vadharo application form" (additional classes in existing school) -> type add_std
 * Every label has English and Gujarati text. The same definitions drive the entry form,
 * validation, the read-only view and the officer review screen.
 */
var DPE_FORMS = (function ($) {
  "use strict";

  var FEE_NEW_SCHOOL = 25000;   // as shown in the sample new school form
  var FEE_PER_CLASS = 5000;     // "વર્ગ દીઠ રૂ. ૫૦૦૦/- લેખે" in the class extension form

  var YESNO = [{ v: "yes", en: "Yes", gu: "હા" }, { v: "no", en: "No", gu: "ના" }];
  var STD = ["1", "2", "3", "4", "5", "6", "7", "8"];
  var GU_D = "૦૧૨૩૪૫૬૭૮૯";
  function gd(n) { return String(n).replace(/[0-9]/g, function (d) { return GU_D[d]; }); }
  function stdLabel(n) { return { en: "Std " + n, gu: "ધો. " + gd(n) }; }

  /* field factory: f(key, english, gujarati, type, extra) */
  /* the two forms for an existing school: additional classes (add_std) and progressive / sequential classes (seq_std) */
  function isExisting(type) { return type === "add_std" || type === "seq_std"; }
  function f(k, en, gu, type, extra) { return $.extend({ k: k, en: en, gu: gu, type: type || "text", req: true }, extra || {}); }
  function opt(k, en, gu, type, extra) { return f(k, en, gu, type, $.extend({ req: false }, extra || {})); }
  function past(extra) { return $.extend({ past: true }, extra || {}); }
  function when(key, val) { return { showIf: { k: key, v: val || "yes" } }; }

  /* the academic year a new school starts: fixed, shown read-only (asked on 2026-12-04) */
  var ACADEMIC_YEAR = "2027";
  var OPTIONS = {
    category: [{ v: "boys", en: "Boys", gu: "કુમાર" }, { v: "girls", en: "Girls", gu: "કન્યા" }, { v: "mixed", en: "Mixed (co-ed)", gu: "મિશ્ર" }],
    medium: [{ v: "gujarati", en: "Gujarati", gu: "ગુજરાતી" }, { v: "hindi", en: "Hindi", gu: "હિન્દી" }, { v: "english", en: "English", gu: "અંગ્રેજી" },
      { v: "sindhi", en: "Sindhi", gu: "સિંધી" }, { v: "urdu", en: "Urdu", gu: "ઉર્દૂ" }],
    area: [{ v: "rural", en: "Rural", gu: "ગ્રામ્ય" }, { v: "urban", en: "Urban", gu: "શહેરી" }],
    act: [{ v: "bpt1950", en: "Bombay Public Trusts Act, 1950", gu: "મુંબઈ સાર્વજનિક ટ્રસ્ટ અધિનિયમ - ૧૯૫૦" },
      { v: "srs1860", en: "Societies Registration Act, 1860", gu: "સોસાયટી રજિસ્ટ્રેશન અધિનિયમ - ૧૮૬૦" },
      { v: "comp2013", en: "Companies Act, 2013 (Section 8)", gu: "કંપની અધિનિયમ - ૨૦૧૩ (કલમ ૮)" }],
    // ranges a school can run today: Std 1 to N (lower primary, or up to 8) or Std 6 to N (upper primary only)
    currentStd: $.map([[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [6, 6], [6, 7], [6, 8]], function (r) {
      return r[0] === r[1] ? { v: r[0] + "-" + r[1], en: "Std " + r[0] + " only", gu: "માત્ર ધોરણ " + gd(r[0]) }
        : { v: r[0] + "-" + r[1], en: "Std " + r[0] + " to " + r[1], gu: "ધોરણ " + gd(r[0]) + " થી " + gd(r[1]) };
    }),
    std: $.map(STD, function (n) { var l = stdLabel(n); return { v: n, en: l.en, gu: l.gu }; }),
    district: $.map(window.DPE_DISTRICTS, function (d) { return { v: d[0], en: d[0], gu: d[1] }; })
  };

  /* ---------- sections shared by both forms ---------- */
  /* first page of the additional standard form only: the standards the school runs decide which class counts can be filled in section B */
  function basicSection(type) {
    var fields = [
      f("current_std", "Standards currently run by the school", "શાળામાં હાલ ચાલતા ધોરણ", "select", { options: OPTIONS.currentStd }),
      f("medium", "School medium", "શાળાનું માધ્યમ", "select", { options: OPTIONS.medium }),
      f("school_start_date", "Date the school started", "શાળા શરૂ કર્યાની તારીખ", "date", { past: true })
    ];
    return {
      id: "basic", en: "Application details", gu: "અરજીની વિગત",
      note: {
        en: "To: District Education Officer / District Primary Education Officer",
        gu: "પ્રતિ, જિલ્લા શિક્ષણાધિકારીશ્રી / જિલ્લા પ્રાથમિક શિક્ષણાધિકારીશ્રી"
      },
      fields: fields
    };
  }

  function trustSection(type) {
    return {
      id: "A", en: "A - School trustee details", gu: "અ - શાળા મંડળની વિગતો",
      fields: [
        f("trust_name", "Full name of the trust", "શાળા મંડળનું પુરું નામ", "text", { n: 1 })
      ].concat(isExisting(type) ? [] : [
        // the new school's medium is asked on the first step (the additional standard form asks it on its first page)
        f("medium", "Proposed school medium", "સૂચિત શાળાનું માધ્યમ", "select", { options: OPTIONS.medium, lock: true })
      ], [
        f("trust_address", "Postal address of the trust", "શાળા મંડળનું ટપાલનું સરનામું", "textarea", { n: 2 }),
        f("trust_reg_date", "Registration date of the trust", "શાળા મંડળની નોંધણીની તારીખ", "date", past({ n: 3 })),
        f("trust_act", "Act under which the trust is registered", "શાળા મંડળ કયા એકટ હેઠળ રજિસ્ટર્ડ થયેલ છે?", "select", { n: 4, options: OPTIONS.act }),
        f("president_name", "Full name of managing trustee / president", "શાળા મંડળના મેનેજીંગ ટ્રસ્ટી/પ્રમુખશ્રીનું પૂરું નામ", "text", { n: 5 }),
        f("president_address", "Full address of managing trustee / president", "શાળા મંડળના મેનેજીંગ ટ્રસ્ટી/પ્રમુખશ્રીનું પૂરું સરનામું", "textarea", { n: 6 }),
        f("secretary_name", "Full name of secretary", "શાળા મંડળના સેક્રેટરીશ્રી (મંત્રીશ્રી)નું પૂરું નામ", "text", { n: 7 }),
        f("secretary_address", "Full address of secretary", "શાળા મંડળના સેક્રેટરીશ્રી (મંત્રીશ્રી)નું પૂરું સરનામું", "textarea", { n: 8 }),
        f("corr_name", "Full name and designation of correspondent", "પત્ર વ્યવહાર કરનારનું પૂરું નામ - હોદ્દો", "text", { n: 9 }),
        f("corr_address", "Full address of correspondent", "પત્ર વ્યવહાર કરનારનું પૂરું સરનામું", "textarea", { n: 10 }),
        f("corr_mobile", "Correspondent mobile number (with WhatsApp)", "પત્ર વ્યવહાર કરનારનો મોબાઇલ નંબર (વોટસએપ સુવિધાવાળો)", "mobile"),
        opt("corr_phone", "Correspondent phone number", "પત્ર વ્યવહાર કરનારનો ફોન નંબર", "phone"),
        opt("corr_fax", "Correspondent fax number", "પત્ર વ્યવહાર કરનારનો ફેક્સ નંબર", "fax"),
        f("corr_email", "Correspondent email", "પત્ર વ્યવહાર કરનારનો ઈ-મેઇલ", "email"),
        f("police_name", "Name of nearest police station", "નજીકનું પોલિસ સ્ટેશનનું નામ", "text", { n: 11 }),
        f("police_address", "Address of nearest police station", "નજીકનું પોલિસ સ્ટેશનનું સરનામું", "textarea")
      ])
    };
  }

  function accountsGrid(n) {
    return f("accounts", "Accounts of the trust for the last 3 financial years (attach CA audit report)",
      "શાળા મંડળના છેલ્લા ૩ નાણાકીય વર્ષના હિસાબો (સી.એ.નો ઓડિટ રિપોર્ટ સામેલ કરવો.)", "grid", {
        n: n,
        rowHead: { en: "Year", gu: "વર્ષ" },
        rows: [{ k: "2023_24", en: "2023-24", gu: "૨૦૨૩-૨૪" }, { k: "2024_25", en: "2024-25", gu: "૨૦૨૪-૨૫" }, { k: "2025_26", en: "2025-26", gu: "૨૦૨૫-૨૬" }],
        cols: [
          { k: "income", en: "Total income ₹", gu: "કુલ આવક રૂ.", type: "money" },
          { k: "expense", en: "Total expense ₹", gu: "કુલ ખર્ચ રૂ.", type: "money" },
          { k: "balance", en: "Surplus / deficit ₹", gu: "બચત/ખોટ રૂ.", type: "computed",
            compute: function (r) { if (r.income === "" || r.income == null || r.expense === "" || r.expense == null) return ""; return Number(r.income) - Number(r.expense); } }
        ]
      });
  }

  /* which standards an existing school runs now, from "Standards currently run by the school" (e.g. "1-4") */
  function runRange(data) {
    var m = /^(\d)-(\d)$/.exec((data && data.current_std) || "");
    return m ? { lo: Number(m[1]), hi: Number(m[2]) } : null;
  }
  function runsStd(std, data) { var r = runRange(data); return !!r && std >= r.lo && std <= r.hi; }
  /* the next standard is the only sequential class allowed (std 6 starts a new level, so it needs a new school application) */
  function nextStd(std, data) { var r = runRange(data); return !!r && std === r.hi + 1 && std !== 6 && std <= 8; }
  function classGrid(k, en, gu, rows, n, rowEnabled, hint) {
    return f(k, en, gu, "grid", {
      n: n, req: false, rowEnabled: rowEnabled, hint: hint, half: true,
      rowHead: { en: "Standard", gu: "ધોરણ" },
      rows: $.map(rows, function (s) { var l = stdLabel(s); return { k: "s" + s, en: l.en, gu: l.gu }; }),
      cols: [{ k: "count", en: "Number of classes", gu: "વર્ગોની સંખ્યા", type: "int", max: 10 }]
    });
  }

  function gridSum(val) {
    var total = 0;
    $.each(val || {}, function (_, r) { total += Number((r && r.count) || 0); });
    return total;
  }

  /* Section B: classes asked for (existing school forms), then the bank balance and the accounts. The fee is not shown here: it is worked out at the end. */
  function feeSection(type) {
    var fields = [];
    if (type === "add_std") {
      fields.push(classGrid("extra_classes", "Additional classes requested", "માંગણી કરેલ વધારાના વર્ગો", STD, 1,
        function (rk, d) { return runsStd(Number(rk.slice(1)), d); },
        { en: "Only the standards the school runs now can be filled (from \"Standards currently run by the school\" on the first page). The others are fixed at 0.", gu: "માત્ર શાળામાં હાલ ચાલતા ધોરણ ભરી શકાશે (પ્રથમ પાના પરના \"શાળામાં હાલ ચાલતા ધોરણ\" મુજબ). બાકીના ધોરણ ૦ રહેશે." }));
    }
    if (type === "seq_std") {
      fields.push(classGrid("seq_classes", "Progressive classes requested", "માંગણી કરેલ ક્રમિક વર્ગો", ["2", "3", "4", "5", "7", "8"], 1,
        function (rk, d) { return nextStd(Number(rk.slice(1)), d); },
        { en: "Only the next standard after the ones the school runs now can be filled. The others are fixed at 0.", gu: "માત્ર હાલ ચાલતા ધોરણ પછીનું તરતનું ધોરણ ભરી શકાશે. બાકીના ધોરણ ૦ રહેશે." }));
    }
    if (isExisting(type)) {
      fields.push(f("total_classes", type === "add_std" ? "Number of additional classes" : "Number of progressive classes", type === "add_std" ? "વર્ગ વધારાની સંખ્યા" : "ક્રમિક વર્ગોની સંખ્યા", "readonly", {
        req: false, compute: function (d) { return gridSum(d.extra_classes) + gridSum(d.seq_classes); }
      }));
    }
    fields.push(f("bank_balance", "Latest bank balance of the trust (₹)", "શાળા મંડળનું તાજેતરનું બૅન્ક બેલેન્સ", "money"), accountsGrid());
    return { id: "B", en: "B - Bank balance details", gu: "બ - બૅન્ક બેલેન્સની વિગત", fields: fields };
  }

  /* shown under each lease end date: the official form asks for the basis of the lease registration there */
  /* Land, building, lease, permissions and playground: same questions in both forms. */
  /* a heading line inside a group: the fields after it start on a new row */
  function sub(en, gu, extra) { return $.extend({ sub: { en: en, gu: gu } }, extra || {}); }
  /* Building ownership, construction and playground: same questions in both forms (layout asked on 2026-12-04). */
  function propertyFields(start, s) {
    return [
      // school building ownership: owner yes / no, lease details only when not owned, then NA permission details
      f("building_owned", "Is the " + s.en + " school building owned by the trust?", s.gu + " શાળાનું મકાન શાળા મંડળની માલિકીનું છે?", "yesno", sub("Ownership", "માલિકી")),
      f("building_owner", "Name of the owner (ownership name)", "માલિકનું નામ", "text", when("building_owned")),
      f("lease15", "Is the school building on a 15-year lease?", s.gu + " શાળાનું મકાન ૧૫ વર્ષની લીઝ પર છે?", "yesno", $.extend(sub("Lease details", "લીઝની વિગત"), when("building_owned", "no"))),
      f("lease_lessor", "Name of lessor", "લીઝ લખી આપનારનું નામ", "text", when("building_owned", "no")),
      f("lease_lessee", "Name of lessee", "લીઝ લખાવી લેનારનું નામ", "text", when("building_owned", "no")),
      f("lease_start", "Lease start date", "લીઝ શરૂ થયાની તારીખ", "date", when("building_owned", "no")),
      f("lease_end", "Lease end date", "લીઝની મુદત પૂરી થવાની તારીખ", "date", $.extend({ after: "lease_start" }, when("building_owned", "no"))),
      f("land_owner", "Name of land owner", "જમીનના માલીકનું નામ", "text", sub("NA permission details", "એન.એ. પરવાનગીની વિગત")),
      f("na_purpose", "Purpose of NA land", "એન.એ. જમીનનો હેતુ", "text"),
      f("na_area", "NA land area (sq m)", "એન.એ. થયેલ જમીન (ચો.મી.)", "number"),
      f("na_order_no", "NA order number", "એન.એ. થયાનો હુકમ નંબર", "text"),
      f("na_date", "Date of NA order", "એન.એ. હુકમની તારીખ", "date", { past: true }),
      // playground land: same order, then size and distance
      f("ground_owned", "Is the playground land owned by the trust?", s.gu + " શાળાના રમતગમતના મેદાનની જમીન ટ્રસ્ટની માલિકીની છે?", "yesno", sub("Ownership", "માલિકી")),
      f("ground_own_name", "Playground ownership name", "મેદાનના માલિકનું નામ", "text", when("ground_owned")),
      f("ground_lessor", "Playground lease: name of lessor", "લીઝ લખી આપનારનું નામ", "text", $.extend(sub("Lease details", "લીઝની વિગત"), when("ground_owned", "no"))),
      f("ground_lessee", "Playground lease: name of lessee", "લીઝ લખાવી લેનારનું નામ", "text", when("ground_owned", "no")),
      f("ground_lease_date", "Playground lease date", "લીઝ કર્યાની તારીખ", "date", when("ground_owned", "no")),
      f("ground_lease_start", "Playground lease start date", "લીઝ શરૂ થયાની તારીખ", "date", when("ground_owned", "no")),
      f("ground_lease_end", "Playground lease end date", "લીઝની મુદત પૂરી થવાની તારીખ", "date", $.extend({ after: "ground_lease_start" }, when("ground_owned", "no"))),
      f("ground_owner", "Name of playground land owner", "મેદાનની જમીનના માલિકનું નામ", "text", sub("NA permission details", "એન.એ. પરવાનગીની વિગત")),
      f("ground_na_date", "Playground NA date", "મેદાનની જમીન એન.એ. થયાની તારીખ", "date", { past: true }),
      f("ground_na_purpose", "Purpose of playground NA land", "મેદાનની એન.એ. જમીનનો હેતુ", "text"),
      f("ground_land_area", "Playground land area (sq m)", "મેદાનની જમીનનું ક્ષેત્રફળ (ચો.મી.)", "number"),
      f("ground_area", "Area of the school playground (sq m)", "શાળાના રમતગમતના મેદાનનું ક્ષેત્રફળ (ચો.મી.)", "number", sub("Playground size and distance", "મેદાનનું ક્ષેત્રફળ અને અંતર")),
      f("ground_distance", "Distance of the playground from the school (metres)", "રમતગમતનું મેદાન શાળાથી કેટલા મીટરના અંતરે આવેલ છે?", "number"),
      f("ground_vertical", "Is the area of the playground used to make a vertical playground?", "મેદાનના વિસ્તારનો ઉપયોગ વર્ટિકલ રમતગમતનું મેદાન બનાવવા માટે થયેલ છે?", "yesno"),
      // construction and permissions, one line each
      f("built_year", "Year the school building was constructed", s.gu + " શાળાનું મકાન કયા વર્ષમાં બાંધવામાં આવેલ છે?", "year", sub("Construction (development permission)", "બાંધકામ (વિકાસ પરવાનગી)", { past: true })),
      f("dev_perm_date", "Date of development permission for construction", "બાંધકામ માટે લીધેલ વિકાસ પરવાનગીની તારીખ", "date", { past: true }),
      f("dev_perm_auth", "Office / designation that gave development permission", "વિકાસ પરવાનગી આપનાર સક્ષમ કચેરી / અધિકારીનો હોદ્દો", "text"),
      f("plan_date", "Date the building plan showing classroom areas was approved", "વર્ગખંડોના ક્ષેત્રફળ દર્શાવતો નકશો મંજૂર કર્યાની તારીખ", "date", sub("Plan approval", "નકશાની મંજૂરી", { past: true })),
      f("plan_auth", "Office / officer that approved the plan", "નકશો મંજૂર કરનાર કચેરી / અધિકારીનો હોદ્દો", "text"),
      f("bu_date", "Date of building use (BU) certificate", "મકાન વપરાશ પ્રમાણપત્ર (બી.યુ.પી.)ની તારીખ", "date", sub("BU certificate details", "બી.યુ. પ્રમાણપત્રની વિગત", { past: true })),
      f("bu_auth", "Office / officer that issued BU certificate", "બી.યુ.પી. આપનાર કચેરી / સક્ષમ અધિકારીનો હોદ્દો", "text"),
      f("structural_date", "Date of structural stability certificate", "સ્ટ્રકચરલ સ્ટેબીલીટી સર્ટિફિકેટ મેળવ્યાની તારીખ", "date", sub("Structural stability details", "સ્ટ્રકચરલ સ્ટેબીલીટીની વિગત", { past: true }))
    ];
  }

  function surroundingFields(start, s) {
    return [
      f("population", "Population of the village / ward", s.gu + " શાળાના ગામ / વોર્ડની વસ્તી", "number", { n: start })
    ];
  }

  function schoolSection(type) {
    if (!isExisting(type)) {
      var s = { en: "proposed", gu: "સૂચિત" };
      return {
        id: "C", en: "C - Proposed school details", gu: "ક - સૂચિત શાળાની વિગત",
        fields: [
          f("school_name", "Name of the proposed school", "સૂચિત શાળાનું નામ", "text", { n: 1 }),
          // linked dropdowns from the district > taluka > village master (DPE.loc); area type right after the district
          f("district", "District", "જિલ્લો", "loc", { level: "district" }),
          f("school_area", "Area type of the proposed school", "સૂચિત શાળાનો વિસ્તાર", "select", { n: 2, options: OPTIONS.area, corpUrban: true }),
          f("area_name", "Name of the area", "એરિયાનું નામ", "text", { n: 3 }),
          f("school_address", "Full address", "પૂરું સરનામું", "textarea"),
          f("taluka", "Taluka / zone", "તાલુકો / ઝોન", "loc", { level: "taluka" }),
          opt("village", "Village", "ગામ", "loc", $.extend({ level: "village" }, when("school_area", "rural"))),
          f("pincode", "PIN code", "પિન કોડ નંબર", "pin"),
          f("start_year", "Academic year the school will start", "સૂચિત શાળાનું શરૂ થયાનું શૈક્ષણિક વર્ષ", "readonly", { n: 4, compute: function () { return { en: ACADEMIC_YEAR, gu: ACADEMIC_YEAR.replace(/[0-9]/g, function (n) { return "૦૧૨૩૪૫૬૭૮૯"[n]; }) }; } }),
          f("category", "Proposed school type", "સૂચિત શાળાનો પ્રકાર", "select", { options: OPTIONS.category, lock: true })
        ].concat(propertyFields(8, s), surroundingFields(21, s))
      };
    }
    var e = { en: "existing", gu: "સદર" };
    return {
      id: "C", en: "C - Existing school details", gu: "ક - સદર શાળાની વિગત",
      fields: [
        f("school_name", "Name of the school", "સદર શાળાનું નામ", "text", { n: 1 }),
        // linked dropdowns from the district > taluka > village master (DPE.loc); area type right after the district
        f("district", "District", "જિલ્લો", "loc", { level: "district" }),
        f("school_area", "Area type of the school", "સદર શાળાનો વિસ્તાર", "select", { n: 2, options: OPTIONS.area, corpUrban: true }),
        f("area_name", "Name of the area", "એરિયાનું નામ", "text", { n: 3 }),
        f("school_address", "Full address", "પૂરું સરનામું", "textarea"),
        f("taluka", "Taluka / zone", "તાલુકો / ઝોન", "loc", { level: "taluka" }),
        opt("village", "Village", "ગામ", "loc", $.extend({ level: "village" }, when("school_area", "rural"))),
        f("pincode", "PIN code", "પિન કોડ નંબર", "pin"),
        f("approval_orders", "Dates of the orders approving the school", "સદર શાળા મંજૂર થયાના હુકમની તારીખ", "repeat", {
          n: 4, minRows: 1,
          cols: [
            { k: "date", en: "Order date", gu: "હુકમની તારીખ", type: "date" },
            { k: "std", en: "Approved standard", gu: "મંજૂર થયેલ ધોરણ", type: "select", options: OPTIONS.std },
            { k: "medium", en: "Medium", gu: "માધ્યમ", type: "select", options: OPTIONS.medium }
          ]
        }),
        f("start_year", "Academic year the school started", "સદર શાળાનું શરૂ થયાનું શૈક્ષણિક વર્ષ", "year", { n: 5, past: true }),
        f("category", "School type", "સદર શાળાનો પ્રકાર", "select", { options: OPTIONS.category }),
        f("current_classes", "Recognised classes currently running", "સદર શાળામાં હાલમાં ચાલતા માન્ય વર્ગોની સંખ્યા", "grid", {
          n: 8, req: false, rowEnabled: function (rk, d) { return runsStd(Number(rk.slice(1)), d); },
          rowHead: { en: "Standard", gu: "માન્ય ધોરણ" },
          rows: $.map(STD, function (x) { var l = stdLabel(x); return { k: "s" + x, en: l.en, gu: l.gu }; }),
          cols: [{ k: "classes", en: "Recognised classes", gu: "માન્ય વર્ગો", type: "int" },
            { k: "students", en: "Number of students", gu: "વિદ્યાર્થીઓની સંખ્યા", type: "int" }]
        }),
        f("teachers", "Details of teachers working in the school", "શાળામાં કામ કરતા શિક્ષકોની વિગત", "repeat", {
          n: 9, minRows: 1,
          cols: [
            { k: "name", en: "Teacher name", gu: "શિક્ષકનું નામ", type: "text" },
            { k: "dob", en: "Date of birth", gu: "જન્મ તારીખ", type: "date" },
            { k: "doj", en: "Appointment date", gu: "શાળામાં નિમણૂક તારીખ", type: "date" },
            { k: "std", en: "Teaches std", gu: "કયા ધોરણમાં શિક્ષણ કાર્ય કરાવે છે?", type: "select", options: OPTIONS.std },
            { k: "edu", en: "Educational qualification", gu: "શૈક્ષણિક લાયકાત", type: "text" },
            { k: "prof", en: "Professional qualification", gu: "વ્યાવસાયિક લાયકાત", type: "text" },
            { k: "salary", en: "Monthly salary ₹", gu: "માસિક પગાર (રૂ.)", type: "money" },
            { k: "acc", en: "Bank account no.", gu: "બેન્ક અકાઉંટ નંબર", type: "text" },
            { k: "bank", en: "Bank name", gu: "બેન્કનું નામ", type: "text" }
          ]
        })
      ].concat(propertyFields(10, e), surroundingFields(24, e))
    };
  }

  /* photographs of the building and playground from all sides: a Yes / No question, each with its own photo upload */
  var PHOTOS = [
    { k: "photo_front", en: "Front of the school building", gu: "શાળાના મકાનનો આગળનો ભાગ" },
    { k: "photo_back", en: "Back of the school building", gu: "શાળાના મકાનનો પાછળનો ભાગ" },
    { k: "photo_left", en: "Left side of the school building", gu: "શાળાના મકાનની ડાબી બાજુ" },
    { k: "photo_right", en: "Right side of the school building", gu: "શાળાના મકાનની જમણી બાજુ" },
    { k: "photo_stairs", en: "Staircase", gu: "સીડી" },
    { k: "photo_class", en: "Classrooms (inside)", gu: "વર્ગખંડો (અંદરથી)" },
    { k: "photo_toilets", en: "Toilets / urinals", gu: "જાજરુ / મુતરડી" },
    { k: "photo_ground_front", en: "Playground: front view", gu: "રમતગમતનું મેદાન: આગળથી" },
    { k: "photo_ground_back", en: "Playground: back view", gu: "રમતગમતનું મેદાન: પાછળથી" },
    { k: "photo_ground_side", en: "Playground: side views", gu: "રમતગમતનું મેદાન: બાજુઓથી" }
  ];
  function facilitiesSection(type) {
    var fields = [
      f("floors", "Number of floors in the school building (including ground floor)", "શાળાનું મકાન કેટલા માળનું છે?(ગ્રાઉંડ ફ્લોર સાથે)", "number", { n: 1 }),
      f("total_rooms", "Total rooms in the school building", "શાળાના મકાનના કુલ ઓરડાની સંખ્યા", "number", { n: 2 }),
      f("classrooms", "Classrooms used for teaching", "શાળાના મકાનમાં શૈક્ષણિક કાર્ય માટેના વર્ગખંડોની સંખ્યા", "number", { n: 3 }),
      f("rooms_300_plus", "Rooms of 300 sq ft or more", "૩૦૦ ચો.ફૂટ કે તેથી વધુ ક્ષેત્રફળવાળા ઓરડાની સંખ્યા", "number", { n: 4 }),
      f("rooms_300_less", "Rooms of less than 300 sq ft", "૩૦૦ ચો.ફૂટ કે તેથી ઓછા ક્ષેત્રફળવાળા ઓરડાની સંખ્યા", "number"),
      f("office_sqft", "Area of school office (sq ft)", "શાળાની ઓફિસનું ક્ષેત્રફળ(ચો.ફૂટ.)", "number", { n: 5 }),
      f("staffroom_sqft", "Area of staff room (sq ft)", "શાળાના સ્ટાફરૂમનું ક્ષેત્રફળ(ચો.ફૂટ.)", "number", { n: 6 }),
      f("library_sqft", "Area of library (sq ft)", "શાળાની લાયબ્રેરી ખંડનું ક્ષેત્રફળ(ચો.ફૂટ.)", "number", { n: 7 }),
      f("lab_sqft", "Area of laboratory (sq ft)", "શાળાની લેબોરેટરી ખંડનું ક્ષેત્રફળ(ચો.ફૂટ.)", "number", { n: 8 }),
      f("girls_room", "Is there a girls' room?", "શાળામાં ગર્લ્સ રૂમની સુવિધા છે?", "yesno", { n: 9 }),
      f("girls_room_sqft", "If yes, area of girls' room (sq ft)", "જો હા તો, ગર્લ્સ રૂમનું ક્ષેત્રફળ(ચો.ફૂટ.)", "number", when("girls_room")),
      f("extra_rooms", "Number of other additional rooms", "વધારાના અન્ય ઓરડાની સંખ્યા", "number", { n: 10 }),
      f("extra_rooms_sqft", "Average area of other additional rooms (sq ft)", "વધારાના અન્ય ઓરડાઓનું સરેરાશ ક્ષેત્રફળ(ચો.ફૂટ.)", "number", { n: 11 }),
      f("staircases", "Number of staircases in the building", "શાળાના મકાનમાં કેટલી સીડી આવેલ છે?", "number", { n: 12 }),
      f("shopping_complex", "Is the school building in a shopping complex?", "શાળાનું મકાન શોપીંગ કોમ્પલેક્ષમાં આવેલ છે?", "yesno", { n: 13 }),
      f("staff_toilets", "Toilets / urinals for staff", "શાળાના સ્ટાફ માટેના જાજરુ/મુતરડીની સંખ્યા", "number", { n: 14 }),
      f("boys_toilets", "Toilets / urinals for students (boys)", "શાળાના વિધાર્થીઓ માટે જાજરુ/મુતરડીની સંખ્યા", "number", { n: 15 }),
      f("girls_toilets", "Separate toilets / urinals for girls", "શાળાના વિદ્યાર્થિનીઓ માટે અલગ જાજરુ/મુતરડીની સંખ્યા", "number", { n: 16 }),
      f("ground_in_campus", "Is the playground inside the school campus?", "શાળાના રમતગમતનું મેદાન શાળાના કેમ્પસમાં છે?", "yesno", { n: 17 }),
      f("ramp", "Is there a separate ramp for children with disabilities?", "શાળામાં વિકલાંગ બાળકો માટે અલગથી રેમ્પની સુવિધા કરાવેલ છે કે કેમ?", "yesno", { n: 18 }),
      f("fire_safety", "Does the school have fire safety facilities?", "શાળામાં ફાયર સેફટીની સુવિધા છે?", "yesno", { n: 19 }),
      f("fire_officer", "Fire officer name & designation", "ફાયર અધિકારીનું નામ અને હોદ્દો", "text", $.extend({ n: 20 }, when("fire_safety"))),
      f("fire_cert_start", "Fire certificate start date", "ફાયર પ્રમાણપત્ર શરૂ થયાની તારીખ", "date", $.extend({ past: true }, when("fire_safety"))),
      f("fire_cert_end", "Fire certificate end date", "ફાયર પ્રમાણપત્ર પૂરું થવાની તારીખ", "date", $.extend({ after: "fire_cert_start" }, when("fire_safety"))),
      f("fee_act", "Undertaking given to implement the Fee Regulation Act 2017? (attach copy)", "શાળાએ ફી રેગ્યુલેશન એકટ- ૨૦૧૭ ના અમલની બાંહેધરી આપેલ છે? (નકલ સામેલ કરવી)", "yesno", { n: 21 }),
      f("safety_policy", "Undertaking given to implement the School Safety Policy 2016?", "શાળા સેફટી પોલીસી-૨૦૧૬ ના અમલની બાંહેધરી આપેલ છે?", "yesno", { n: 22 }),
      f("rte", "Undertaking given to implement the RTE Act 2009?", "આર.ટી.ઇ. એકટ – ૨૦૦૯ ના અમલની બાંહેધરી આપેલ છે?", "yesno", { n: 23 }),
      f("ventilated", "Is the school building airy and well lit?", "શાળાનું મકાન હવા/ઉજાશવાળું છે?", "yesno", { n: 24 }),
      f("cctv", "Are CCTV cameras installed in the school?", "શાળામાં CCTV કેમેરાની વ્યવસ્થા ઉભી કરેલ છે?", "yesno", { n: 25 }),
      f("cctv_count", "If yes, number of CCTV cameras", "જો હા તો, CCTV કેમેરાની સંખ્યા", "number", when("cctv"))
    ].concat($.map(PHOTOS, function (ph) { return f(ph.k, ph.en, ph.gu, "yesno", { pairDoc: true }); }));
    if (!isExisting(type)) {
      fields.push(f("salary_bank", "Undertaking given that staff salaries of the new school will be paid through the bank?", "નવી શાળા માટે સ્ટાફના પગારો બેન્ક મારફતે કરવામાં આવશે તેની બાંહેધરી આપેલ છે?", "yesno", { n: 28 }));
    }
    return { id: "D", en: "D - Physical facilities", gu: "ડ - ભૌતિક સુવિધાઓ", fields: fields };
  }

  /* ---------- declaration: who signs, with an upload of each signature and seal ---------- */
  var SIGNATORIES = [
    { k: "president", name: "president_name", en: "Trustee name", gu: "ટ્રસ્ટીશ્રીનું નામ",
      sign: { en: "Upload signature of the trustee", gu: "ટ્રસ્ટીશ્રીની સહી અપલોડ કરો" } },
    { k: "secretary", name: "secretary_name", en: "Secretary name", gu: "સેક્રેટરીશ્રી (મંત્રીશ્રી)નું નામ",
      sign: { en: "Upload signature of the secretary", gu: "સેક્રેટરીશ્રી (મંત્રીશ્રી)ની સહી અપલોડ કરો" } },
    { k: "other", name: "corr_name", en: "Other member name", gu: "અન્ય સભ્યનું નામ",
      sign: { en: "Upload signature of the other member", gu: "અન્ય સભ્યની સહી અપલોડ કરો" } }
  ];
  /* the declaration as a read-only card (application page); signature files are opened with .sig-view[data-k] */
  function declReadonly(app, docsFn) {
    var d = app.data || {}, E = DPE.esc;
    if (!d.decl_agree && !d.decl_place) return "";
    var declDocs = documentsFor(app.type, "decl");
    var h = '<div class="card view-section mb-4"><div class="card-header fw-bold">' + E(DPE.t("decl.title")) + '</div><div class="card-body p-0"><table class="table table-sm mb-0 view-table"><tbody>' +
      '<tr><th class="view-label">' + E(DPE.t("decl.place")) + "</th><td>" + E(d.decl_place || "—") + "</td></tr>" +
      '<tr><th class="view-label">' + E(DPE.t("decl.date")) + "</th><td>" + E(DPE.fmtDate(d.decl_date || app.submittedAt || "")) + "</td></tr>";
    $.each(SIGNATORIES, function (_, sg) {
      var file = app.docs && app.docs["sign_" + sg.k];
      h += '<tr><th class="view-label">' + E(DPE.L(sg)) + "</th><td>" + E(d["decl_" + sg.k] || d[sg.name] || "—") +
        (file ? ' <button type="button" class="btn btn-link btn-sm p-0 ms-2 sig-view" data-k="sign_' + sg.k + '"><i class="bi bi-pen me-1"></i>' + E(DPE.t("decl.viewSign")) + "</button>" : "") + "</td></tr>";
    });
    if (docsFn && declDocs.length) h += '<tr class="view-docs"><td colspan="2">' + docsFn(declDocs) + "</td></tr>";
    // place and signatures first, the declaration itself last
    h += '<tr><th class="view-label">' + E(DPE.t("decl.agree")) + "</th><td>" + E(DPE.L(d.decl_agree ? YESNO[0] : YESNO[1])) + "</td></tr>";
    return h + "</tbody></table></div></div>";
  }

  /* ---------- document checklist (બીડાણનું ચેકલીસ્ટ) ---------- */
  /* Documents are optional for the POC (requested 2026-12-01). Set to true to enforce the items marked required. */
  var DOCS_REQUIRED = false;
  function d(k, en, gu, req, must) { return { k: k, en: en, gu: gu, req: must === true || (DOCS_REQUIRED && !!req) }; }
  function documents(type) {
    var list = [
      d("trust_reg", "Certified copy of the trust registration certificate", "શાળા મંડળના રજીસ્ટ્રેશનના દાખલાની પ્રમાણિત નકલ", true),
      d("challan", "Copy of challan for the fee paid to the government head (the online payment receipt is added automatically)", "નિયત ફી સરકારી હેડે જમા કરાવેલ છે તે ચલનની નકલ (ઓનલાઇન ચુકવણીની પહોંચ આપમેળે ઉમેરાશે)"),
      d("bank_stmt", "Latest bank balance statement / certificate for financial capacity", "આર્થિક સધ્ધરતા માટે તાજેતરનું બેન્ક બેલેન્સનું સ્ટેટમેન્ટ / સર્ટી", true),
      d("audit", "Audit reports of the last three years", "છેલ્લાં ત્રણ વર્ષના ઓડીટ રિપોર્ટની નકલ", true),
      d("na_order", "NA record: certified copy of the NA order of the school land", "શાળાની જમીન એન.એ. થયાના હુકમની પ્રમાણિત નકલ", true),
      d("purchase", "Purchase document, if the owner in the NA order and the land owner differ", "એન.એ.ના હુકમમાં દર્શાવેલ માલિક અને શાળાની જમીનના માલિક જુદા જુદા હોય તો ખરીદ કર્યાના દસ્તાવેજની નકલ"),
      d("lease_copy", "Certified copy of registered lease, if the building is on lease", "શાળાનું મકાન લીઝ પર હોય તો રજિસ્ટર્ડ લીઝની પ્રમાણિત નકલ"),
      d("building_plan", "Building plan approved by the competent authority (with classroom areas)", "સક્ષમ અધિકારી ધ્વારા મંજૂર કરાવેલ શાળાના મકાનનો નકશો (વર્ગ ખંડોના ક્ષેત્રફળ સાથેનો)", true)
    ];
    if (isExisting(type)) {
      list.push(d("ground_plan", "Playground plan approved by the competent authority", "સક્ષમ અધિકારી ધ્વારા શાળાના રમતગમતના મંજૂર કરાવેલ પ્લાન", true));
    }
    list = list.concat([
      d("construction_perm", "Certified copy of construction permission for the school building", "શાળા મકાનના બાંધકામની પરવાનગીની પ્રમાણિત નકલ", true),
      d("bu_cert", "Certified copy of the building use (BU) certificate from the competent authority", "‘મકાન વપરાશ યોગ્ય છે’ (બી.યુ.પી.) તે મતલબનું સક્ષમ ઓથોરીટીનું પ્રમાણપત્રની પ્રમાણિત નકલ", true),
      d("structural", "Certified copy of the structural stability certificate from an approved structural engineer", "સક્ષમ ઓથોરીટીએ માન્ય કરેલ સ્ટકચર એન્જિનિયરનું સ્ટ્રકચર સ્ટેબિલીટીના પ્રમાણપત્રની પ્રમાણિત નકલ", true),
      d("ground_na", "Certified copy of the NA basis of the playground", "રમતગમતના મેદાનના એન.એ. થયાના આધારની પ્રમાણિત નકલ"),
      d("ground_owner_docs", "Ownership / registered lease documents of the playground", "રમતગમતના મેદાનના માલિકી તથા રજિસ્ટર્ડ લીઝના આધારોની નકલ"),
      d("toilets_cert", "Trust certificate and proof of separate toilets for staff, boys and girls", "શાળા મકાનમાં સ્ટાફ તથા છોકરા – છોકરીઓ માટે અલગ અલગ જાજરુ – મુતરડીની વ્યવસ્થા અંગે શાળા મંડળનું પ્રમાણપત્ર અને આધારો", true),
      d("affidavit", "Undertaking affidavit of the school trust (general: Fee Regulation Act 2017, School Safety Policy 2016, RTE Act 2009)", "શાળા મંડળનું બાંહેધરી એફિડેવીટ (સામાન્ય: ફી રેગ્યુલેશન એકટ ૨૦૧૭, સ્કુલ સેફટી પોલીસી ૨૦૧૬, આર.ટી.ઇ. એકટ ૨૦૦૯)", true, true),
      d("trust_seal", "Seal of the school trust", "શાળા મંડળનો સિક્કો"),
      d("noc", "NOCs of nearby schools", "સૂચિત શાળાની આજુબાજુની શાળાના એન.ઓ.સી.ની નકલો"),
      d("fire_cert", "Upload fire certificate (from the competent authority)", "ફાયર પ્રમાણપત્ર અપલોડ કરો (સક્ષમ અધિકારીનું)", true),
      d("all_docs", "All other documents asked for in the application", "અરજીમાં માંગ્યા મુજબ શાળા મંડળે રજૂ કરવાના તમામ આધાર"),
      d("other", "Any other details submitted by the trust", "આ ઉપરાંત શાળા મંડળે રજુ કરેલ અન્ય વિગતો"),
      d("resolution", "Trust resolution to start the school / classes and other details", "નવી બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા શરુ કરવા અંગે શાળા મંડળનો ઠરાવ તથા શાળા મંડળે રજૂ કરવાની અન્ય વિગતો", true),
      d("trust_deed", "Trust deed or PTR showing the managing trustee, president or secretary", "શાળા મંડળે ટ્રસ્ટ ડીડ કે પી.ટી.આર. માં દર્શાવેલ મેનેજીંગ ટ્રસ્ટી, પ્રમુખ કે મંત્રીના નામનો આધાર સામેલ રાખવાનો રહેશે", true)
    ]);
    // one photo upload beside each photograph question
    list = list.concat($.map(PHOTOS, function (ph) { return d("ph_" + ph.k.slice(6), "Photo: " + ph.en.charAt(0).toLowerCase() + ph.en.slice(1), "ફોટો: " + ph.gu); }));
    if (!isExisting(type)) list.push(d("salary_doc", "Undertaking for paying staff salaries through the bank (signed copy)", "સ્ટાફના પગાર બેન્ક મારફતે ચૂકવવાની બાંહેધરી (સહીવાળી નકલ)"));
    // each document sits in the field group it belongs to (same place for the applicant and the officer)
    var gids = {};
    $.each(sections(type), function (_, sec) { $.each(GROUPS[sec.id] || [], function (_, gr) { gids[gr.id] = sec.id; }); });
    $.each(list, function (i, x) {
      x.grp = DOC_GROUP[x.k] || (/^ph_/.test(x.k) ? "photos" : "otherdocs");
      if (DOC_AT[x.k]) x.at = DOC_AT[x.k];             // shown under the part of the group it belongs to
      if (/^ph_/.test(x.k)) x.pair = "photo_" + x.k.slice(3); // shown beside its Yes / No question
      x.s = x.grp === "decl" || x.grp === "pay" ? x.grp : gids[x.grp] || "D";
      x.no = i + 1;
    });
    return list;
  }
  /* where each document is uploaded and reviewed: a field group id, "decl" (declaration step) or "pay" (payment receipt) */
  var DOC_GROUP = {
    affidavit: "undertake", trust_seal: "decl", salary_doc: "salary", challan: "pay",
    trust_reg: "trust", resolution: "trust", trust_deed: "bearers",
    bank_stmt: "bank", audit: "accounts",
    na_order: "own", purchase: "own", lease_copy: "own",
    building_plan: "build", ground_plan: "build", construction_perm: "build", bu_cert: "build", structural: "build",
    ground_na: "ground", ground_owner_docs: "ground", noc: "nearby",
    toilets_cert: "toilets", fire_cert: "fire",
    all_docs: "otherdocs", other: "otherdocs"
  };
  /* the part of a group a document belongs to: it is shown right after that part (the field key is any field of that part) */
  var DOC_AT = {
    na_order: "land_owner", purchase: "land_owner", lease_copy: "lease15",
    construction_perm: "built_year", building_plan: "plan_date", bu_cert: "bu_date", structural: "structural_date",
    ground_na: "ground_owner", ground_owner_docs: "ground_lessor", ground_plan: "ground_area"
  };
  /* a group's fields and documents in display order: each document after its part of the group, photos beside their question, the rest at the end */
  function groupItems(gr) {
    var segs = [], seg = null, placed = {}, items = [];
    $.each(gr.fields, function (_, fd) {
      if (fd.sub || !seg) { seg = { first: fd, keys: [], fields: [] }; segs.push(seg); }
      seg.keys.push(fd.k); seg.fields.push(fd);
    });
    $.each(segs, function (_, sg) {
      $.each(sg.fields, function (_, fd) {
        items.push({ field: fd });
        var pd = $.grep(gr.docs, function (x) { return x.pair === fd.k; });
        if (pd.length) { items.push({ docs: pd, pair: fd, showIf: { k: fd.k, v: "yes" } }); $.each(pd, function (_, x) { placed[x.k] = true; }); }
      });
      var sd = $.grep(gr.docs, function (x) { return !placed[x.k] && x.at && sg.keys.indexOf(x.at) >= 0; });
      if (sd.length) { items.push({ docs: sd, showIf: sg.first.showIf }); $.each(sd, function (_, x) { placed[x.k] = true; }); }
    });
    var rest = $.grep(gr.docs, function (x) { return !placed[x.k]; });
    if (rest.length) items.push({ docs: rest });
    return items;
  }
  function documentsFor(type, sectionId) { return $.grep(documents(type), function (x) { return x.s === sectionId; }); }

  /* reasons an officer can give when rejecting a single document */
  var DOC_REJECT_REASONS = [
    { en: "Not legible / unclear copy", gu: "નકલ વાંચી શકાય તેવી / સ્પષ્ટ નથી" },
    { en: "Incomplete document", gu: "દસ્તાવેજ અધૂરો છે" },
    { en: "Not certified / attested", gu: "પ્રમાણિત કરેલ નથી" },
    { en: "Expired or out of date", gu: "મુદત પૂરી થયેલ / જૂનો દસ્તાવેજ" },
    { en: "Wrong document uploaded", gu: "ખોટો દસ્તાવેજ અપલોડ કરેલ છે" },
    { en: "Does not match the details in the application", gu: "અરજીમાં દર્શાવેલ વિગતો સાથે મેળ ખાતો નથી" },
    { en: "Other", gu: "અન્ય" }
  ];
  /* one line for a rejected document, used in the rejection order */
  function docRejectionText(type, r) {
    var d = $.grep(documents(type), function (x) { return x.k === r.k; })[0];
    return DPE.L({ en: "Document not acceptable: ", gu: "દસ્તાવેજ માન્ય નથી: " }) + (d ? DPE.L(d) : r.k) + " – " +
      DPE.L(DOC_REJECT_REASONS[r.reason] || DOC_REJECT_REASONS[6]) + (r.remarks ? " (" + r.remarks + ")" : "");
  }

  /* ---------- field groups: each section is shown as numbered cards (title, Gujarati title, a short line, then its fields) ---------- */
  function g(id, en, gu, subEn, subGu, keys) { return { id: id, en: en, gu: gu, sub: { en: subEn, gu: subGu }, keys: keys }; }
  var PROPERTY_GROUPS = [
    g("own", "School building ownership", "શાળાના મકાનની માલિકી", "Owner yes or no, lease details when the trust does not own the building, then NA permission details.", "માલિકી હા કે ના, મકાન માલિકીનું ન હોય તો લીઝની વિગત, પછી એન.એ. પરવાનગીની વિગત.",
      ["building_owned", "building_owner", "land_owner", "na_purpose", "na_area", "na_order_no", "na_date", "lease15", "lease_lessor", "lease_lessee", "lease_start", "lease_end"]),
    g("ground", "Playground land", "રમતગમતના મેદાનની જમીન", "Owner yes or no, lease details when not owned, NA permission details, then size and distance.", "માલિકી હા કે ના, માલિકીનું ન હોય તો લીઝ, એન.એ.ની વિગત, પછી ક્ષેત્રફળ અને અંતર.",
      ["ground_owned", "ground_own_name", "ground_owner", "ground_na_date", "ground_na_purpose", "ground_land_area", "ground_lessor", "ground_lessee", "ground_lease_date", "ground_lease_start", "ground_lease_end", "ground_area", "ground_distance", "ground_vertical"]),
    g("build", "Construction and permissions", "બાંધકામ અને પરવાનગીઓ", "Construction, plan approval, BU certificate and structural stability, one line each.", "બાંધકામ, નકશાની મંજૂરી, બી.યુ. પ્રમાણપત્ર અને સ્ટ્રકચરલ સ્ટેબીલીટી.", ["built_year", "dev_perm_date", "dev_perm_auth", "plan_date", "plan_auth", "bu_date", "bu_auth", "structural_date"]),
    g("nearby", "Population and nearby schools", "વસ્તી અને આસપાસની શાળાઓ", "Population of the village or ward, with the NOC of nearby schools.", "ગામ કે વોર્ડની વસ્તી અને આસપાસની શાળાઓના એન.ઓ.સી.", ["population"])
  ];

  var GROUPS = {
    basic: [g("std", "Standards and medium", "ધોરણ અને માધ્યમ", "What the school runs today.", "શાળામાં હાલ શું ચાલે છે.", ["current_std", "medium", "school_start_date"])],
    A: [
      g("trust", "Trust name", "શાળા મંડળનું નામ", "Name, school medium, address and registration of the trust.", "શાળા મંડળનું નામ, શાળાનું માધ્યમ, સરનામું અને નોંધણી.", ["trust_name", "medium", "trust_address", "trust_reg_date", "trust_act"]),
      g("bearers", "Managing trustee and secretary", "મેનેજીંગ ટ્રસ્ટી અને સેક્રેટરી", "Names and addresses of the office bearers.", "હોદ્દેદારોના નામ અને સરનામાં.", ["president_name", "president_address", "secretary_name", "secretary_address"]),
      g("corr", "Correspondent", "પત્ર વ્યવહાર કરનાર", "Who the office will contact about this application.", "આ અરજી અંગે કચેરી કોનો સંપર્ક કરશે.", ["corr_name", "corr_address", "corr_mobile", "corr_phone", "corr_fax", "corr_email"]),
      g("police", "Nearest police station", "નજીકનું પોલિસ સ્ટેશન", "Name and address.", "નામ અને સરનામું.", ["police_name", "police_address"])
    ],
    B: [
      g("classes", "Classes requested", "માંગણી કરેલ વર્ગો", "Additional and sequential classes asked for.", "માંગણી કરેલ વધારાના અને ક્રમિક વર્ગો.", ["extra_classes", "seq_classes", "total_classes"]),
      g("bank", "Latest bank balance", "તાજેતરનું બૅન્ક બેલેન્સ", "Bank balance of the trust, with the latest statement.", "શાળા મંડળનું બૅન્ક બેલેન્સ, તાજેતરના સ્ટેટમેન્ટ સાથે.", ["bank_balance"]),
      g("accounts", "Accounts of the last 3 years", "છેલ્લા ૩ વર્ષના હિસાબો", "Income and expense as per the CA audit report.", "સી.એ.ના ઓડિટ રિપોર્ટ મુજબ આવક અને ખર્ચ.", ["accounts"])
    ],
    C: [
      g("school", "School and address", "શાળા અને સરનામું", "Name, area and location of the school.", "શાળાનું નામ, વિસ્તાર અને સ્થળ.", ["school_name", "school_area", "area_name", "school_address", "district", "taluka", "village", "pincode"]),
      g("start", "School start and type", "શાળાની શરૂઆત અને પ્રકાર", "Academic year and the type of school.", "શૈક્ષણિક વર્ષ અને શાળાનો પ્રકાર.", ["start_year", "category"]),
      g("approval", "Approval and classes", "મંજૂરી અને વર્ગો", "Approval orders and the recognised classes running now.", "મંજૂરીના હુકમ અને હાલ ચાલતા માન્ય વર્ગો.", ["approval_orders", "current_classes"]),
      g("teachers", "Teachers", "શિક્ષકો", "Teachers working in the school.", "શાળામાં કામ કરતા શિક્ષકો.", ["teachers"])
    ].concat(PROPERTY_GROUPS),
    D: [
      g("rooms", "Rooms and classrooms", "ઓરડા અને વર્ગખંડો", "Floors, rooms and their sizes.", "માળ, ઓરડા અને તેનું કદ.", ["floors", "total_rooms", "classrooms", "rooms_300_plus", "rooms_300_less"]),
      g("areas", "Facility areas", "સુવિધાઓનું ક્ષેત્રફળ", "Area in sq ft.", "ક્ષેત્રફળ ચો.ફૂટમાં.", ["office_sqft", "staffroom_sqft", "library_sqft", "lab_sqft"]),
      g("girls", "Girls' room and other rooms", "ગર્લ્સ રૂમ અને અન્ય ઓરડા", "Girls' room and any extra rooms.", "ગર્લ્સ રૂમ અને વધારાના ઓરડા.", ["girls_room", "girls_room_sqft", "extra_rooms", "extra_rooms_sqft"]),
      g("stairs", "Stairs and location", "સીડી અને સ્થળ", "Staircases and where the building is.", "સીડી અને મકાન ક્યાં આવેલ છે.", ["staircases", "shopping_complex"]),
      g("toilets", "Toilets", "જાજરુ / મુતરડી", "Separate toilets for staff, boys and girls.", "સ્ટાફ, છોકરા અને છોકરીઓ માટે અલગ વ્યવસ્થા.", ["staff_toilets", "boys_toilets", "girls_toilets"]),
      g("campus", "Campus and access", "કેમ્પસ અને સુલભતા", "Playground on campus and the ramp.", "કેમ્પસમાં મેદાન અને રેમ્પ.", ["ground_in_campus", "ramp"]),
      g("fire", "Fire safety details", "ફાયર સેફટીની વિગત", "Fire officer, certificate dates and the certificate.", "ફાયર અધિકારી, પ્રમાણપત્રની તારીખો અને પ્રમાણપત્ર.", ["fire_safety", "fire_officer", "fire_cert_start", "fire_cert_end"]),
      $.extend(g("undertake", "Undertakings", "બાંહેધરીઓ", "Download the sample affidavit, fill it in, sign it and upload one copy.", "નમૂનાનું એફિડેવીટ ડાઉનલોડ કરી, ભરી, સહી કરી એક નકલ અપલોડ કરો.", ["fee_act", "safety_policy", "rte"]),
        { sample: "docs/sample-undertaking-affidavit.pdf" }),
      g("light", "Light, air and CCTV", "હવા, ઉજાશ અને CCTV", "Building conditions and cameras.", "મકાનની સ્થિતિ અને કેમેરા.", ["ventilated", "cctv", "cctv_count"]),
      g("photos", "Photographs", "ફોટોગ્રાફ્સ", "Recent photographs of the building and playground from all sides, each with its photo.", "મકાન અને મેદાનના બધી બાજુઓથી તાજેતરના ફોટોગ્રાફ્સ, દરેક સાથે તેનો ફોટો.", $.map(PHOTOS, function (ph) { return ph.k; })),
      g("salary", "Salaries", "પગાર", "Payment of staff salaries through the bank.", "સ્ટાફના પગારની બેન્ક મારફતે ચુકવણી.", ["salary_bank"]),
      g("otherdocs", "Other documents", "અન્ય દસ્તાવેજો", "Anything else asked for in the application.", "અરજીમાં માંગ્યા મુજબના અન્ય આધાર.", [])
    ]
  };
  /* the section's fields split into its groups, in the section's own field order; empty groups are left out */
  function groupsOf(section, type) {
    var used = {}, out = [], docs = type ? documents(type) : [];
    $.each(GROUPS[section.id] || [], function (_, gr) {
      var fl = $.grep(section.fields, function (fd) { return gr.keys.indexOf(fd.k) >= 0 && !used[fd.k]; });
      var dl = $.grep(docs, function (x) { return x.grp === gr.id; });
      if (!fl.length && !dl.length) return;
      $.each(fl, function (_, fd) { used[fd.k] = true; });
      out.push($.extend({}, gr, { fields: fl, docs: dl }));
    });
    var rest = $.grep(section.fields, function (fd) { return !used[fd.k]; });
    if (rest.length) out.push({ id: "rest", en: "Other details", gu: "અન્ય વિગતો", sub: { en: "", gu: "" }, fields: rest, docs: [] });
    $.each(out, function (i, gr) { gr.no = i + 1; });
    return out;
  }
  /* "1 Title / ગુજરાતી" header used by the form and the read-only view */
  function groupHead(gr) {
    var other = DPE.lang() === "gu" ? gr.en : gr.gu;
    return '<div class="fgroup-head"><span class="fgroup-num">' + numLabel(gr.no) + '</span><div><div class="fgroup-title">' + DPE.esc(DPE.L(gr)) +
      ' <span class="fgroup-alt">/ ' + DPE.esc(other) + "</span></div>" + (gr.sub && gr.sub.en ? '<div class="fgroup-sub">' + DPE.esc(DPE.L(gr.sub)) + "</div>" : "") + "</div></div>";
  }

  var cache = {};
  function sections(type) {
    if (!cache[type]) {
      cache[type] = (isExisting(type) ? [basicSection(type)] : []).concat([trustSection(type), feeSection(type), schoolSection(type), facilitiesSection(type)]);
    }
    return cache[type];
  }

  /* ---------- helpers used by entry, validation and view ---------- */
  function visible(field, data) {
    if (!field.showIf) return true;
    return (data || {})[field.showIf.k] === field.showIf.v;
  }
  function isEmpty(v) { return v === undefined || v === null || $.trim(String(v)) === ""; }

  var RX = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, mobile: /^[6-9]\d{9}$/, phone: /^\d{6,10}$/, fax: /^\d{6,12}$/, pin: /^\d{6}$/, year: /^(19|20)\d{2}$/ };

  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function isFuture(type, v) { return type === "year" ? Number(v) > new Date().getFullYear() : String(v) > today(); }
  /* Returns an error key, or "" when the value is fine. */
  function checkValue(type, v, req) {
    if (isEmpty(v)) return req ? "err.required" : "";
    v = $.trim(String(v));
    switch (type) {
      case "email": return RX.email.test(v) ? "" : "err.email";
      case "mobile": return RX.mobile.test(v) ? "" : "err.mobile";
      case "phone": return RX.phone.test(v) ? "" : "err.phone";
      case "fax": return RX.fax.test(v) ? "" : "err.fax";
      case "pin": return RX.pin.test(v) ? "" : "err.pin";
      case "year": return RX.year.test(v) ? "" : "err.number";
      case "number": case "money": case "int": return (!isNaN(v) && Number(v) >= 0) ? "" : "err.number";
      default: return "";
    }
  }

  /* grid rows that do not apply to this application are fixed at 0 */
  function lockRows(type, data) {
    $.each(sections(type), function (_, s) {
      $.each(s.fields, function (_, fd) {
        if (fd.type !== "grid" || !fd.rowEnabled) return;
        data[fd.k] = data[fd.k] || {};
        $.each(fd.rows, function (_, r) {
          if (fd.rowEnabled(r.k, data)) return;
          var row = data[fd.k][r.k] = data[fd.k][r.k] || {};
          $.each(fd.cols, function (_, c) { if (c.type !== "computed") row[c.k] = "0"; });
        });
      });
    });
  }
  function computeAll(type, data) {
    lockRows(type, data);
    $.each(sections(type), function (_, s) {
      $.each(s.fields, function (_, fd) { if (fd.compute) data[fd.k] = (function (r) { return r && r.en !== undefined ? r.en : r; })(fd.compute(data)); });
    });
    return data;
  }

  /* the fee is worked out from the whole form: a fixed fee for a new school, ₹5,000 per class for the existing school forms */
  function fee(type, data) {
    computeAll(type, data);
    data.fee_amount = isExisting(type) ? (gridSum(data.extra_classes) + gridSum(data.seq_classes)) * FEE_PER_CLASS : FEE_NEW_SCHOOL;
    return Number(data.fee_amount);
  }

  /* Validate one section against data. Returns list of {k, err, row?, col?}. */
  function validateSection(section, data) {
    var errors = [];
    $.each(section.fields, function (_, fd) {
      if (!visible(fd, data) || fd.type === "readonly") return;
      var v = data[fd.k];
      if (fd.type === "grid") {
        $.each(fd.rows, function (_, r) {
          if (fd.rowEnabled && !fd.rowEnabled(r.k, data)) return;
          $.each(fd.cols, function (_, c) {
            if (c.type === "computed") return;
            var cv = v && v[r.k] ? v[r.k][c.k] : "";
            var e = checkValue(c.type, cv, fd.req) || (c.max && cv !== "" && Number(cv) > c.max ? "err.maxClasses" : "") || (c.type === "int" && cv !== "" && cv != null && !/^\d+$/.test(String(cv)) ? "err.number" : "");
            if (e) errors.push({ k: fd.k, row: r.k, col: c.k, err: e });
          });
        });
      } else if (fd.type === "repeat") {
        var rows = v || [];
        if (fd.req && rows.length < (fd.minRows || 1)) errors.push({ k: fd.k, err: "err.required" });
        $.each(rows, function (i, r) {
          $.each(fd.cols, function (_, c) {
            var e = checkValue(c.type, r[c.k], true);
            if (e) errors.push({ k: fd.k, row: i, col: c.k, err: e });
          });
        });
      } else {
        var e = checkValue(fd.type, v, fd.req) || (fd.past && !isEmpty(v) && isFuture(fd.type, v) ? (fd.type === "year" ? "err.futureYear" : "err.futureDate") : "") ||
          (fd.after && !isEmpty(v) && !isEmpty(data[fd.after]) && String(v) <= String(data[fd.after]) ? "err.endAfterStart" : "");
        if (e) errors.push({ k: fd.k, err: e });
      }
    });
    return errors;
  }

  /* ---------- demo data (for quick testing of the POC) ---------- */
  function demoData(type, district) {
    var data = {};
    var samples = {
      trust_name: "Demo Education Trust", school_name: isExisting(type) ? "Demo Primary School" : "Demo New Primary School",
      corr_email: "demo.trust@example.com", area_name: "Demo Area",
      pincode: "380001", start_year: isExisting(type) ? "2012" : ACADEMIC_YEAR, built_year: "2015", corr_mobile: "9876543210",
      corr_phone: "", corr_fax: "", school_start_date: "2012-06-10", bank_balance: "250000", category: "mixed",
      president_name: "Demo President", secretary_name: "Demo Secretary", corr_name: "Demo Correspondent - Trustee"
    };
    $.each(sections(type), function (_, s) {
      $.each(s.fields, function (i, fd) {
        if (samples[fd.k] !== undefined) { data[fd.k] = samples[fd.k]; return; }
        switch (fd.type) {
          case "text": data[fd.k] = "Demo " + fd.en.replace(/^(If yes, |Playground lease: )/, "").split(" (")[0].toLowerCase(); break;
          case "textarea": data[fd.k] = "12, Demo Society, Main Road, Demo City, Gujarat"; break;
          case "date": data[fd.k] = "2020-06-0" + ((i % 8) + 1); break;
          case "number": case "money": data[fd.k] = String(2 + (i % 9)); break;
          case "year": data[fd.k] = "2015"; break;
          case "yesno": data[fd.k] = "yes"; break;
          case "select": data[fd.k] = fd.options[0].v; break;
          case "loc":
            if (fd.level === "district") data.district = (DPE.loc.district(district) || DPE.loc.district("Ahmedabad") || DPE.loc.districts()[0] || {}).en || "";
            if (fd.level === "taluka") data.taluka = ((DPE.loc.talukas(data.district)[1] || DPE.loc.talukas(data.district)[0]) || {}).en || "";
            if (fd.level === "village") data.village = (DPE.loc.villages(data.district, data.taluka)[0] || {}).en || "";
            break;
          case "mobile": data[fd.k] = "9876543210"; break;
          case "email": data[fd.k] = "demo@example.com"; break;
          case "pin": data[fd.k] = "380001"; break;
          case "grid":
            data[fd.k] = {};
            $.each(fd.rows, function (ri, r) {
              var row = {};
              $.each(fd.cols, function (_, c) {
                if (c.type === "computed") return;
                if (fd.k === "accounts") row[c.k] = c.k === "income" ? String(6900000 + ri * 100000) : String(6800000 + ri * 120000);
                else if (fd.k === "extra_classes") row[c.k] = r.k === "s2" ? "1" : "0";
                else if (fd.k === "seq_classes") row[c.k] = r.k === "s5" ? "1" : "0";
                else if (fd.k === "current_classes") row[c.k] = Number(r.k.slice(1)) <= 4 ? (c.k === "classes" ? "1" : "70") : "0";
                else row[c.k] = "0";
              });
              data[fd.k][r.k] = row;
            });
            break;
          case "repeat":
            data[fd.k] = fd.k === "teachers"
              ? [{ name: "Demo Teacher One", dob: "1994-01-19", doj: "2023-08-01", std: "2", edu: "B.A.", prof: "B.Ed.", salary: "30000", acc: "100300600001", bank: "Demo Bank" },
                { name: "Demo Teacher Two", dob: "1998-03-16", doj: "2024-05-10", std: "1", edu: "B.Com.", prof: "B.Ed.", salary: "31000", acc: "100300600002", bank: "Demo Bank" }]
              : [{ date: "2012-05-23", std: "1", medium: "english" }, { date: "2012-05-23", std: "2", medium: "english" }];
            break;
        }
      });
    });
    data.lease15 = "yes"; data.building_owned = "no"; data.ground_owned = "no"; data.ground_vertical = "no";
    data.lease_start = "2021-06-01"; data.lease_end = "2036-05-31"; data.ground_lease_start = "2021-06-01"; data.ground_lease_end = "2051-05-31";
    if (data.district && DPE.loc.isCorp(data.district)) data.school_area = "urban";
    data.fire_cert_start = "2025-04-01"; data.fire_cert_end = "2028-03-31";
    if (isExisting(type)) data.current_std = "1-4";
    return computeAll(type, data);
  }

  /* ---------- read-only rendering (view page, officer review, print) ---------- */
  function optLabel(options, v) {
    var o = $.grep(options || [], function (x) { return x.v === v; })[0];
    return o ? DPE.L(o) : v;
  }
  function displayValue(fd, v, data) {
    if (isEmpty(v)) return '<span class="text-muted">—</span>';
    switch (fd.type) {
      case "loc":
        data = data || {};
        return DPE.esc(fd.level === "district" ? DPE.loc.dName(v) : fd.level === "taluka" ? DPE.loc.tName(data.district, v) : DPE.loc.vName(data.district, data.taluka, v));
      case "yesno": return DPE.esc(optLabel(YESNO, v));
      case "select": return DPE.esc(optLabel(fd.options, v));
      case "money": case "number": return DPE.esc(DPE.num(v));
      case "date": return DPE.esc(DPE.fmtDate(v));
      case "readonly": return DPE.esc(fd.k === "fee_amount" ? "₹" + DPE.num(v) : (typeof fd.compute === "function" && fd.compute({}) && fd.compute({}).en ? DPE.L(fd.compute({})) : DPE.num(v)));
      default: return DPE.esc(v).replace(/\n/g, "<br>");
    }
  }
  function colValue(c, v) { return displayValue({ type: c.type === "int" ? "number" : c.type, options: c.options }, v); }

  function renderGridTable(fd, v, row) {
    var h = '<div class="table-responsive"><table class="table table-sm table-bordered mb-0 grid-table"><thead class="table-primary"><tr><th>' + DPE.esc(DPE.L(fd.rowHead)) + "</th>";
    $.each(fd.cols, function (_, c) { h += "<th>" + DPE.esc(DPE.L(c)) + "</th>"; });
    h += "</tr></thead><tbody>";
    $.each(fd.rows, function (_, r) {
      var rv = (v && v[r.k]) || {};
      h += "<tr><th class='fw-normal'>" + DPE.esc(DPE.L(r)) + "</th>";
      $.each(fd.cols, function (_, c) {
        var cv = c.type === "computed" ? c.compute(rv) : rv[c.k];
        h += "<td>" + (row ? row(r, c, cv) : colValue(c.type === "computed" ? { type: "money" } : c, cv)) + "</td>";
      });
      h += "</tr>";
    });
    return h + "</tbody></table></div>";
  }
  function renderRepeatTable(fd, rows) {
    var h = '<div class="table-responsive"><table class="table table-sm table-bordered mb-0 grid-table"><thead class="table-primary"><tr><th>#</th>';
    $.each(fd.cols, function (_, c) { h += "<th>" + DPE.esc(DPE.L(c)) + "</th>"; });
    h += "</tr></thead><tbody>";
    $.each(rows || [], function (i, r) {
      h += "<tr><td>" + (i + 1) + "</td>";
      $.each(fd.cols, function (_, c) { h += "<td>" + colValue(c, r[c.k]) + "</td>"; });
      h += "</tr>";
    });
    if (!rows || !rows.length) h += '<tr><td colspan="' + (fd.cols.length + 1) + '" class="text-muted">—</td></tr>';
    return h + "</tbody></table></div>";
  }

  function numLabel(n) { return n ? (DPE.lang() === "gu" ? gd(n) : n) : ""; }

  /* opts.docs(section) -> html shown beside the section's details (kept in view while scrolling a long section);
     opts.head(section, index) -> html in the header; opts.open(section) -> true / false makes each section collapsible */
  function renderReadonly(app, opts) {
    opts = opts || {};
    var data = computeAll(app.type, $.extend(true, {}, app.data));
    var h = "";
    $.each(sections(app.type), function (si, s) {
      if (opts.only && s.id !== opts.only) return;
      var coll = typeof opts.open === "function", isOpen = coll ? opts.open(s) : true;
      h += '<div class="card view-section mb-4' + (coll ? " collapsible" + (isOpen ? " is-open" : "") : "") + '" data-sec="' + s.id + '">' +
        (coll ? '<button type="button" class="card-header sec-toggle fw-bold d-flex justify-content-between align-items-center gap-2 w-100 text-start border-0" aria-expanded="' + isOpen + '"><span>' + DPE.esc(DPE.L(s)) + '</span><i class="bi ' + (isOpen ? "bi-chevron-up" : "bi-chevron-down") + '"></i></button>'
          : '<div class="card-header fw-bold d-flex justify-content-between align-items-center gap-2"><span>' + DPE.esc(DPE.L(s)) + "</span>" + (opts.head ? opts.head(s, si) : "") + "</div>");
      if (!isOpen) { h += "</div>"; return; }
      h += '<div class="card-body p-0"><table class="table table-sm mb-0 view-table"><tbody>';
      $.each(groupsOf(s, app.type), function (_, gr) {
        // a group is shown when one of its fields is shown, or (with opts.docs) when it has documents
        if (!$.grep(gr.fields, function (fd) { return visible(fd, data); }).length && !(opts.docs && gr.docs.length)) return;
        h += '<tr class="view-group"><td colspan="2">' + groupHead(gr) + "</td></tr>";
        // each part's documents right after that part, photos right after their question
        $.each(groupItems(gr), function (_, it) {
          if (it.docs) {
            if (opts.docs && (!it.showIf || data[it.showIf.k] === it.showIf.v)) h += '<tr class="view-docs' + (it.pair ? " pair" : "") + '"><td colspan="2">' + opts.docs(it.docs) + "</td></tr>";
            return;
          }
          var fd = it.field;
          if (!visible(fd, data)) return;
          if (fd.sub) h += '<tr class="view-sub"><td colspan="2">' + DPE.esc(DPE.L(fd.sub)) + "</td></tr>";
          var v = data[fd.k];
          var label = '<th class="view-label">' + DPE.esc(DPE.L(fd)) + "</th>";
          if (fd.type === "grid" || fd.type === "repeat") {
            h += "<tr>" + label + '<td></td></tr><tr><td colspan="2">' +
              (fd.type === "grid" ? renderGridTable(fd, v) : renderRepeatTable(fd, v)) + "</td></tr>";
          } else {
            var shown = fd.type === "readonly" && fd.compute && fd.compute(data) && fd.compute(data).en ? DPE.esc(DPE.L(fd.compute(data))) : displayValue(fd, v, data);
            h += "<tr>" + label + "<td>" + shown + "</td></tr>";
          }
        });
      });
      h += "</tbody></table></div></div>";
    });
    if (opts.decl && (!opts.only || opts.only === "decl")) h += declReadonly(app, opts.docs);
    return h;
  }

  function docTitle(type) { return DPE.t(isExisting(type) ? "apply.titleAdd" : "apply.titleNew"); }

  return {
    sections: sections, documents: documents, documentsFor: documentsFor, DOC_REJECT_REASONS: DOC_REJECT_REASONS, docRejectionText: docRejectionText, visible: visible, validateSection: validateSection,
    groupsOf: groupsOf, groupItems: groupItems, groupHead: groupHead, isExisting: isExisting, checkValue: checkValue, SIGNATORIES: SIGNATORIES, declReadonly: declReadonly, today: today, computeAll: computeAll, fee: fee, demoData: demoData, renderReadonly: renderReadonly,
    renderGridTable: renderGridTable, YESNO: YESNO, numLabel: numLabel, isEmpty: isEmpty, docTitle: docTitle,
    FEE_NEW_SCHOOL: FEE_NEW_SCHOOL, ACADEMIC_YEAR: ACADEMIC_YEAR, FEE_PER_CLASS: FEE_PER_CLASS
  };
})(jQuery);
