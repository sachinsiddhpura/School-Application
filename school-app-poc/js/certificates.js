/*
 * Generated orders and certificates, following the formats supplied:
 *   - District approval order + recognition certificate (Dis order Approve new school.pdf)
 *   - District rejection order (District order rejection.pdf)
 *   - Appeal approval order (Appeal approval new school formate.pdf)
 *   - Appeal rejection order (appeal rejection formate.pdf)
 * Every text block has Gujarati (as in the formats) and an English rendering.
 */
var DPE_CERTS = (function ($) {
  "use strict";

  var APPEAL_DAYS = 30;
  /* "within": appeal allowed within 30 days of the district order (as written in the rejection order format).
     "after":  appeal allowed only after 30 days have passed. Change here if the rule differs. */
  var APPEAL_RULE = "within";

  function P(en, gu) { return { en: en, gu: gu }; }
  function L(o) { return DPE.L(o); }
  function E(s) { return DPE.esc(s); }
  function d(iso) { // dd-mm-yyyy like the formats
    if (!iso) return "";
    var x = new Date(iso);
    if (isNaN(x)) return iso;
    return ("0" + x.getDate()).slice(-2) + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + x.getFullYear();
  }
  var GU = "૦૧૨૩૪૫૬૭૮૯";
  function gd(s) { return String(s).replace(/[0-9]/g, function (n) { return GU[n]; }); }

  /* ---------- standard district rejection reasons (from the rejection order) ---------- */
  var REASONS = [
    P("Undertaking to implement the School Safety Policy 2016 has not been given.", "સ્કુલ સેફ્ટી પોલીસી- ૨૦૧૬ ના અમલની બાંહેધરી આપેલ નથી."),
    P("Permission for construction of the school building has not been submitted.", "શાળાના મકાન બાંધકામ માટેની પરવાનગી રજૂ કરેલ નથી."),
    P("The school building plan has not been approved by the competent authority.", "સક્ષમ અધિકારી ધ્વારા શાળા મકાનનો પ્લાન મંજૂર કરાવેલ નથી."),
    P("Proof that the land is NA for educational use has not been submitted (change of purpose).", "જમીન શૈક્ષણિક હેતુ માટે એન.એ. થયાના આધાર રજૂ કરેલ નથી. (હેતુફેર)"),
    P("Proof that the playground land is NA has not been submitted.", "શાળા મેદાન માટેની જમીન એન.એ. થયાના આધાર રજૂ કરેલ નથી."),
    P("There is no playground of adequate area as required.", "જરૂરીયાત પ્રમાણે પૂરતા ક્ષેત્રફળવાળું રમતગમતનું મેદાન ન હોવાથી."),
    P("Proof of trust ownership / registered lease of the playground has not been submitted.", "રમતગમતનું મેદાન ટ્રસ્ટની માલિકીનું હોવાના આધારો / રજીસ્ટર્ડ લીઝ અંગેના આધાર રજૂ કરેલ નથી."),
    P("Proof of trust ownership / registered lease of the school building has not been submitted.", "શાળાનું મકાન ટ્રસ્ટની માલિકીનું હોવાના આધારો / રજીસ્ટર્ડ લીઝ અંગેના આધાર રજૂ કરેલ નથી."),
    P("Classrooms are not of adequate area (as per RTE Rules 2012).", "વર્ગખંડ (આર.ટી.ઈ રુલ્સ-૨૦૧૨માં દર્શાવ્યા મુજબ) પૂરતા ક્ષેત્રફળવાળા ન હોવાથી."),
    P("Sufficient classrooms are not available for the school.", "શાળા માટે પૂરતા વર્ગખંડો ઉપલબ્ધ નથી."),
    P("Sanitation facilities are not available / physical facilities are inadequate.", "આરોગ્ય વિષયક સગવડ નથી./ ભૌતિક સુવિધા પર્યાપ્ત નથી.")
  ];

  /* ---------- conditions of recognition ---------- */
  var SUB8 = [
    P("No child admitted is held back in any class or expelled from school till the completion of elementary education, except in Std 5 and Std 8, or action is taken subject to the prevailing promotion rules.", "પ્રવેશ આપેલ કોઇપણ બાળકને શાળામાં પ્રારંભિક શિક્ષણ પુરૂં થતા સુધી ધોરણ- ૫ અને ધોરણ- ૮ સિવાયના કોઇપણ ધોરણમાં રોકી રાખવામાં ન આવે અથવા શાળામાંથી કાઢી મુકવામાં ન આવે અથવા વર્ગ બઢતીના પ્રવર્તમાન નિયમોને આધિન કાર્યવાહી કરવામાં આવે."),
    P("No child is subjected to physical punishment or mental harassment.", "કોઇપણ બાળક શારીરિક શિક્ષા અથવા માનસિક ત્રાસને પાત્ર થાય નહીં."),
    P("Every child completing elementary education is awarded the certificate prescribed under Rule 30.", "પ્રારંભિક શિક્ષણ પુરૂં કરનાર દરેક બાળકને નિયમ-૩૦ હેઠળ નિયત કર્યા પ્રમાણેનું પ્રમાણપત્ર એનાયત કરવામાં આવે."),
    P("Students with disabilities and special needs are admitted as provided in the Acts.", "અધિનિયમોની જોગવાઇ પ્રમાણે અશકતતા ધરાવતા વિશિષ્ટ જરૂરીયાતવાળા વિદ્યાર્થીઓને પ્રવેશ આપવાનો રહેશે."),
    P("Teachers with the qualifications prescribed by the Government from time to time are recruited.", "સરકાર દ્વારા વખતોવખત નિયત થયેલ શૈક્ષણિક લાયકાત ધરાવતા શિક્ષકોની ભરતી કરવાની રહેશે."),
    P("The pupil-teacher ratio is as per rules; classroom areas are as per rules and all required physical facilities are provided.", "શિક્ષક-વિદ્યાર્થી પ્રમાણ નિયમાનુસારનું હોવું જોઇશે. શાળામાં વર્ગખંડનું ક્ષેત્રફળ નિયમાનુસાર હોવુ જોઇએ તથા જરૂરી તમામ ભૌતિક સુવિધાઓ હોવી જોઇએ."),
    P("Teachers perform the duties specified under Section 24(1) of the Act.", "અધિનિયમની કલમ-૨૪ની પેટા કલમ (૧) હેઠળ નિર્દિષ્ટ કર્યા પ્રમાણે શિક્ષક પોતાની ફરજો બજાવે"),
    P("Teachers do not give private tuition; the management is responsible for ensuring this.", "શિક્ષક અથવા શિક્ષિકાઓ પોતે ખાનગી ટ્યુશન આપી શકશે નહીં. તે જોવાની જવાબદારી સંચાલક મંડળની રહેશે."),
    P("A transparent and impartial admission process is followed as per guidelines and orders issued by the Central Government, State Government or the Director.", "કેન્દ્ર સરકારે અથવા રાજ્ય સરકારે અથવા નિયામકે બહાર પાડેલ માર્ગદર્શિકાઓ અને આદેશનું પાલન કરી પારદર્શક અને નિષ્પક્ષ પ્રવેશ પ્રક્રિયાને અનુસરવાનું રહેશે.")
  ];

  var COND = [
    P("The trust is responsible for fulfilling and maintaining the conditions of recognition of the school.", "શાળાની માન્યતાની શરતો પૂર્ણ કરવાની અને તેને નિભાવવાની જવાબદારી શાળા મંડળની રહેશે."),
    P("The trust is responsible for complying with all provisions of the Right of Children to Free and Compulsory Education Act 2009, the RTE Rules 2012, the Gujarat Primary Education Act 1947 and the Bombay Primary Education Rules 1949.", "બાળકોના મફત અને ફરજીયાત શિક્ષણનો અધિકાર અધિનિયમ-૨૦૦૯ અને બાળકોનો મફત અને ફરજીયાત શિક્ષણનો અધિકાર નિયમો-૨૦૧૨ તથા ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ-૧૯૪૭ અને મુંબઇ પ્રાથમિક શિક્ષણ નિયમ ૧૯૪૯ ની તમામ જોગવાઈઓનું પાલન કરવાનું અને તેને નિભાવવાની જવાબદારી શાળા મંડળની રહેશે."),
    P("Besides the Act and its rules, the trust must comply with rules, bye-laws, resolutions, circulars and instructions issued by the State Government from time to time.", "અધિનિયમ અને તે હેઠળ રચાયેલ નિયમો ઉપરાંત રાજ્ય સરકાર દ્વારા વખતો વખત જાહેર કરવામાં આવતા નિયમો, ઉપનિયમો, ઠરાવો, પરિપત્રો, સૂચનાઓ વગેરેનું પાલન કરવાની જવાબદારી શાળા મંડળની રહેશે."),
    P("The school must admit children from weaker sections and disadvantaged groups in the neighbourhood to 25% of the strength of Std 1 (including pre-primary classes) and provide free and compulsory elementary education till its completion, in contact with the concerned office.", "શાળાએ નજીકના વિસ્તારમાં નબળા વર્ગના બાળકો અને વંચિત જૂથના બાળકોને પૂર્વ પ્રાથમિક વર્ગો સહિત ધોરણ-૧ માં તે ધોરણના સંખ્યાબળના 25 % મુજબ પ્રવેશ આપવો જોઇશે તથા મફત અને ફરજીયાત પ્રારંભિક શિક્ષણ તેની સમાપ્તિ સુધી પુરૂં પાડવું જોઇશે. તેના અમલ માટે સંબંધિત કચેરીનો સંપર્ક કરવાનો રહેશે."),
    P("Capitation fee is prohibited; the trust or school must not accept any capitation fee, donation or goods in lieu of fees.", "કેપિટેશન ફી લેવા પર પ્રતિબંધ છે અને તેથી ટ્રસ્ટ મંડળે અથવા શાળાએ કોઇપણ કેપિટેશન ફી અથવા અન્ય રીતે બીજા દાન અથવા એવી ફીના બદલામાં ચીજવસ્તુઓ લેવી જોઇશે નહીં."),
    P("The school must not subject the child or the parents to any screening test or procedure for admission.", "શાળાએ પ્રવેશ આપવાના હેતુઓ માટે બાળકની અથવા તેના અથવા તેણીના માતા-પિતા અથવા વાલીઓની કોઇપણ રીતે સ્ક્રીનીંગ ટેસ્ટ (તપાસ કસોટી) અથવા કાર્યરીતિ અપનાવવી જોઇશે નહીં."),
    P("The school must not deny admission to any child for lack of age proof or on grounds of religion, caste, creed, sex or place of birth.", "શાળાએ ઉંમરના પુરાવાના અભાવે અથવા ધર્મ, જ્ઞાતિ, પંથ અથવા જાતી, જન્મ સ્થળ અથવા તે પૈકીના કોઇપણ આધાર પર કોઇ બાળકને પ્રવેશ આપવાનો ઇન્કાર કરવો જોઇશે નહીં."),
    { en: "The school must ensure that:", gu: "શાળાએ સુનિશ્ચિત કરવું જોઇએ કેઃ-", sub: SUB8 },
    P("The school must teach according to the curriculum prepared on the basis of the syllabus framed by the appropriate authority.", "સમુચિત સત્તામંડળે ઘડેલા પાઠ્યક્રમના આધારે તૈયાર કરેલ અભ્યાસક્રમ પ્રમાણે શાળાએ શિક્ષણ આપવાનું રહેશે."),
    P("The school must admit students in proportion to the facilities available, as laid down in Section 19 of the Act.", "શાળાએ અધિનિયમની કલમ-૧૯ માં ઠરાવ્યા પ્રમાણે શાળામાં પ્રાપ્ય સુવિધાઓના પ્રમાણમાં વિદ્યાર્થીઓને પ્રવેશ આપવો જાઇએ."),
    P("The school must maintain the norms and standards under Section 19 and comply with all conditions of Rule 13, especially maintaining the school website and filing correct and reliable UDISE (District Information System for Education) data every year on time.", "શાળાએ અધિનિયમની કલમ-૧૯ માં નિર્દિષ્ટ કર્યા પ્રમાણે શાળાના ધોરણો અને માપદંડો જાળવવા જોઇશે અને ખાસ કરીને કોઇ માહિતી પૂરી પાડવાને લગતી શાળાની વેબસાઇટના નિભાવ અને દર વર્ષે નિયત સમયમાં સાચી અને વિશ્વસનીય ડીઆઇએસઇ(ડાયસ) ડીસ્ટ્રીક્ટ ઇન્ફોર્મેશન સિસ્ટમ ફોર એજ્યુકેશન ડેટા (માહિતી) ભરવાને લગતી નિયમ-૧૩ ની તમામ શરતોનું પાલન કરવું જોઇશે."),
    P("No unauthorised classes may be run on the school premises or outside under the same name.", "શાળાની જગ્યાએ અંદર અથવા એ જ નામથી શાળાની બહાર કોઇ અનધિકૃત શાળા વર્ગો ચલાવવા જોઇશે નહીં."),
    P("The school building, other structures and grounds must be used only for education and skill development.", "શાળાના મકાનનો અથવા અન્ય બાંધકામનો અથવા મેદાનનો માત્ર શિક્ષણ કૌશલ્ય વિકાસના હેતુઓ માટે જ ઉપયોગ કરવાનો રહેશે."),
    P("The school must be run by a society registered under the Bombay Public Trusts Act 1950 or the Societies Registration Act 1860, or by a company under Section 25 of the Companies Act 1956 or Section 8 of the Companies Act 2013, or any law in force.", "મુંબઇ સાર્વજનિક ટ્રસ્ટ અધિનિયમ-૧૯૫૦ હેઠળ અથવા મંડળી રજિસ્ટ્રેશન એક્ટ-૧૮૬૦ (સન-૧૯૬૦ના ૨૧માં) હેઠળ રજિસ્ટર્ડ થયેલ મંડળી અથવા તત્સમયે અમલમાં હોય તેવા કોઇ કાયદાથી અથવા કંપની અધિનિયમ-૧૯૫૬ (સન-૧૯૫૬ના પહેલા) ની કલમ-૨૫ અથવા કંપની અધિનિયમ-૨૦૧૩ ની કલમ-૮ હેઠળ રજિસ્ટર્ડ થયેલી હોય એવી સંસ્થા/કંપની ધ્વારા ચલાવતી હોવી જોઇશે."),
    P("The school may not be run for the profit of any individual, group or association of individuals.", "શાળા કોઇ વ્યક્તિ, જૂથ અથવા વ્યક્તિઓના મંડળ અથવા કોઇ બીજી વ્યક્તિઓના નફા માટે ચલાવી શકાશે નહિ."),
    P("Accounts must be audited and certified by a Chartered Accountant and proper statements prepared as per rules; a copy of the audited statements must be sent to the competent authority every year.", "ચાર્ટર્ડ એકાઉન્ટન્ટ પાસે હિસાબોનું ઓડિટ કરાવવું જોઇએ અને તેને પ્રમાણિત કરાવવા જોઇશે અને યોગ્ય હિસાબી પત્રકો નિયમો પ્રમાણે તૈયાર કરવા જોઇએ. દર વર્ષે હિસાબોના પત્રકો ઓડિટ કરાયેલા રીપોર્ટની એક નકલ સક્ષમ સત્તાધિકારીને મોકલવી જોઇશે."),
    P("CCTV cameras with recording must be available and the competent officer must be satisfied of this.", "CCTV કેમેરાની રેકોર્ડીંગ સાથેની સુવિધા ઉપલબ્ધ હોવી જોઇશે અને સમક્ષ અધિકારીને તે બદલની ખાતરી કરાવવાની રહેશે."),
    P("School safety measures must be taken within time limits as per National Disaster Management Authority guidelines, and the School Safety Policy 2016 implemented.", "શાળા સલામતી માટેના જરૂરી પગલા નેશનલ ડીઝાસ્ટર મેનેજમેન્ટ ઓથોરીટીની ગાઇડલાઇન મુજબ સમય મર્યાદામાં લેવાના રહેશે. સ્કૂલ સેફ્ટી પોલીસી-૨૦૧૬નો અમલ કરવાનો રહેશે."),
    P("The fire safety certificate must be renewed periodically with the competent authority.", "શાળામાં ફાયર સેફ્ટીની સુવિધા અંગે સમયાંતરે સક્ષમ અધિકારી પાસે પ્રમાણપત્ર રીન્યુ કરાવવાનું રહેશે."),
    { appealOnly: true, en: "The trust must provide facilities and comply with Sections 40 to 45 of the Rights of Persons with Disabilities Act 2016.", gu: "શાળા મંડળએ The Rights of persons with Disabilities Act-2016 ની કલમ-૪૦ થી ૪૫ ની જોગવાઇ મુજબ શાળામાં સુવિધા ઉપલબ્ધ કરવાની રહેશે તથા જોગવાઇનું પાલન કરવાનું રહેશે." },
    P("The safety of students and staff must be ensured by taking necessary measures from time to time.", "વિદ્યાર્થીઓ અને સ્ટાફની સલામતી માટે વખતો વખત જરૂરી હોય તેવા પગલાં લઇ તેઓની સલામતી સુનિશ્ચિત કરવાની રહેશે."),
    P("The trust may not insist on or compel students / parents to buy books, material, uniforms or shoes from itself or from any particular institution, agency, brand or company.", "શાળા મંડળે વિદ્યાર્થીઓને ચોક્કસ પ્રકારના પુસ્તકો, સાહિત્ય, ગણવેશ કે બુટ, પોતાની સંસ્થા પાસેથી કોઇ ચોક્કસ સંસ્થા કે એજન્સી પાસેથી કે ચોક્કસમાર્કો કે કંપનીના ખરીદવા માટે વિદ્યાર્થીઓ/વાલીઓને આગ્રહ રાખી શકાશે નહિ કે ફરજ પાડી શકાશે નહિ."),
    P("The Gujarat Self-Financed Schools (Regulation of Fees) Act 2017 and its rules apply to this school, and an undertaking of compliance must be submitted.", "ગુજરાત સ્વનિર્ભર શાળા (ફી નિયમન) અધિનિયમ-૨૦૧૭નાં પ્રબંધો અને તે હેઠળ બનેલા નિયમો આ શાળાને લાગુ પડશે અને તેનું પાલન કરવાનું બાહેંધરી પત્રક રજુ કરવાનું રહેશે."),
    P("The competent authority or a person authorised by it, and inspectors / officers of the Education Department, are free to inspect the school.", "સક્ષમ સત્તાધિકારીશ્રી અથવા તેના દ્વારા અધિકૃત કરેલ વ્યક્તિ તથા શિક્ષણ ખાતાના નિરીક્ષક/અધિકારીઓને શાળા નિરીક્ષણ કરવાની છૂટ રહેશે."),
    P("The school must use only the curriculum approved by the Government and textbooks approved from time to time.", "શાળાએ સરકાર દ્વારા માન્ય કરેલ અભ્યાસક્રમ તથા વખતો વખત મંજુર કરેલ પાઠ્યપુસ્તકોનો જ ઉપયોગ કરવાનો રહેશે."),
    P("Fee rates and pay scales of teaching and non-teaching staff must be as approved by the Government.", "શિક્ષણની ફી નાં દર તથા શૈક્ષણિક અને બિન શૈક્ષણિક કર્મચારીઓના પગાર ધોરણો સરકાર માન્ય હોવા જોઇએ."),
    P("Records, statistical returns and certificates given by the principal or management must be reliable.", "શાળાના આચાર્ય કે સંચાલકો તરફથી આપવામાં આવતા રેકર્ડ, આંકડાકીય પત્રકો અને પ્રમાણપત્રો વિશ્વસનીય હોવા જોઇએ."),
    P("The school will furnish reports and information required by the Director and competent authority from time to time and comply with orders of the State Government / local authority to fulfil recognition conditions or remove deficiencies.", "શાળા, નિયામક અને સક્ષમ સત્તાધિકારી વખતો વખત ફરમાવે તેવા રિપોર્ટ અને માહિતી પૂરી પાડશે અને શાળા ચાલુ રાખવાની માન્યાતાની શરતને પરિપૂર્ણ કરવા અથવા શાળાના કામકાજમાંની ખામીઓ દૂર કરવા રાજ્ય સરકાર/સ્થાનિક સત્તામંડળ આપે તેવા આદેશોનું પાલન કરશે."),
    P("The school name, location or management may not be changed without prior permission of the competent authority.", "સક્ષમ અધિકારીની પૂર્વ પરવાનગી વિના શાળાના નામમાં ફેરફાર, શાળાના સ્થળ ફેરફારકે શાળાના વ્યવસ્થા તંત્રમાં ફેરફાર કરી શકાશે નહી."),
    P("The school must start in the year of approval. If it does not start within 6 months of approval, the approval is liable to be cancelled automatically.", "જે વર્ષમાં શાળાને મંજૂરી આપવામાં આવેલ હોય તે જ વર્ષમાં શાળા શરૂ કરવાની રહેશે. મંજૂરી મળ્યા પછીના ૬ માસમાં શાળા શરૂ કરવામાં નહિ આવે તો અપાયેલ મંજૂરી આપોઆપ રદ થવાને પાત્ર રહેશે."),
    P("When required, the management must make the school building available for public examinations and public purposes.", "જયારે જરૂર પડે ત્યારે શાળાનું મકાન જાહેર પરીક્ષા માટે તથા જાહેર હિતાર્થે શાળા સંચાલકે ફાજલ કરી ઉપયોગ માટે આપવાનું રહેશે."),
    P("After recognition, all children must be entered regularly in the \"Aadhaar DISE Child Tracking System\" run by Vidya Samiksha Kendra, and attendance of all students recorded regularly.", "શાળાની માન્યતા મેળવ્યા બાદ શાળા શરૂ કરતાં વિદ્યા સમીક્ષા કેન્દ્ર દ્વારા સંચાલિત \"આધાર ડાયસ ચાઇલ્ડ ટ્રેકિંગ સિસ્ટમ\"માં શાળામાં અભ્યાસ કરતાં તમામ બાળકોની નિયમિત એન્ટ્રી કરવાની રહેશે તેમજ શાળામાં અભ્યાસ કરતા તમામ વિદ્યાર્થીઓની નિયમિત હાજરી ફરજીયાતપણે પૂરવાની રહેશે."),
    P("Children from weaker and disadvantaged groups allotted by the State Government under Section 12(1)(c) of the RTE Act 2009 must be admitted to Std 1 free of cost without any discrimination.", "RTE એક્ટ-૨૦૦૯ની કલમ 12.1.(C) હેઠળ રાજ્ય સરકાર દ્વારા ફાળવવામાં આવતા નબળા અને વંચિત જૂથના બાળકોને ધોરણ-૧માં વિનામૂલ્યે કોઇપણ પ્રકારના ભેદભાવ વિના પ્રવેશ આપવાનો રહેશે."),
    P("As per the Education Department resolution dated 26/11/2018, the daily timetable must keep each student's school bag weight at or below one tenth (10%) of their body weight.", "શાળાએ શિક્ષણ વિભાગનાં તા. ૨૬/૧૧/૨૦૧૮નાં ઠરાવ અન્વયે શાળામાં અભ્યાસ કરતા વિદ્યાર્થીઓના દફતરનું વજન વિદ્યાર્થીના પોતાનાં વજનનાં દસમાં ભાગનું એટલે કે ૧૦% જેટલું કે તેથી ઓછું રહે તે પ્રમાણે દૈનિક તાસની ફાળવણી કરવાની રહેશે."),
    P("If the school wishes to affiliate with another board after recognition, it must separately obtain an NOC from the authorised office; until then it must follow the curriculum issued by G.C.E.R.T., Gandhinagar.", "શાળાની માન્યતા/મંજૂરી મળ્યા બાદ જો આ શાળાનું અન્ય બોર્ડ સાથે જોડાણ મેળવવા ઇચ્છતા હોય તો અન્ય બોર્ડ સાથે જોડાણ મેળવવા માટે અલગથી સંબંધિત અધિકૃત કચેરી પાસેથી તે અંગેની NOC મેળવવાની કાર્યવાહી કરવાની રહેશે. તથા, અન્ય બોર્ડ સાથે જોડાણ અંગે મંજૂરી ન મળે ત્યા સુધી G.C.E.R.T, ગાંધીનગર દ્વારા જાહેર કરેલ અભ્યાસક્રમ મુજબ શૈક્ષણિક કાર્ય ચલાવવાનું રહેશે."),
    P("Violation of any one or more of the above conditions will lead to action up to cancellation of recognition. The trust should take special note of this.", "શાળાની માન્યતા સાથે ઉપર દર્શાવેલ શરતો પૈકી કોઇ એક કે તેથી વધુ શરતોનું ઉલ્લંઘન થયેથી શાળાની માન્યતા રદ કરવા સુધીની કાર્યવાહી હાથ ધરવામાં આવશે. જેની શાળા મંડળે ખાસ નોંધ લેવી."),
    P("This approval is given assuming the revenue and other documents you submitted are true. If any document is later found to be forged, the management will be held responsible and the Government may take action including a police complaint.", "સદર મંજૂરી આપના ધ્વારા રજૂ થયેલ મહેસૂલી અને અન્ય આધારો સાચા છે. તેમ માની આપવામાં આવે છે. ભવિષ્યમાં રજૂ કરેલ કોઇપણ આધાર બનાવટી માલૂમ પડશે તો તે માટે સંચાલક મંડળ જવાબદાર ગણાશે અને તે માટે તેઓ વિરુધ્ધ પોલીસ ફરિયાદ સહિતના પગલાં લેવાની સરકારને સત્તા રહેશે જેની નોંધ લેવી.")
  ];

  /* ---------- helpers that describe the application ---------- */
  function optLabel(fieldKey, v, type) {
    var fd = null;
    $.each(DPE_FORMS.sections(type), function (_, s) { $.each(s.fields, function (_, f) { if (f.k === fieldKey) fd = f; }); });
    if (!fd || !fd.options) return v || "";
    var o = $.grep(fd.options, function (x) { return x.v === v; })[0];
    return o ? L(o) : (v || "");
  }
  function districtName(v) {
    var n = DPE.loc.dName(v);
    return DPE.lang() === "gu" ? n : n.toUpperCase();
  }
  function classesList(a) {
    var parts = [], lang = DPE.lang();
    $.each([["extra_classes", STDS], ["seq_classes", ["2", "3", "4", "5", "7", "8"]]], function (_, g) {
      var v = a.data[g[0]] || {};
      $.each(g[1], function (_, s) {
        var c = Number((v["s" + s] || {}).count || 0);
        if (c > 0) parts.push(lang === "gu" ? "ધો. " + gd(s) + " નો " + c + " વર્ગ" : "Std " + s + ": " + c + " class" + (c > 1 ? "es" : ""));
      });
    });
    return parts.join(", ");
  }
  var STDS = ["1", "2", "3", "4", "5", "6", "7", "8"];
  function stdRange(a) {
    if (a.type === "new_1_5") return P("1 to 5", "૧ થી ૫");
    if (a.type === "new_6_8") return P("6 to 8", "૬ થી ૮");
    return P(classesList(a), classesList(a));
  }
  function demand(a) {
    if (a.type === "add_std") return P("Additional classes (" + classesList(a) + ")", "વર્ગ વધારો (" + classesList(a) + ")");
    if (a.type === "seq_std") return P("Progressive classes (" + classesList(a) + ")", "ક્રમિક વર્ગ વધારો (" + classesList(a) + ")");
    var r = stdRange(a);
    return P("New school (" + r.en + ")", "નવી શાળા (" + r.gu + ")");
  }
  function schoolAddress(a) {
    return [a.data.school_address, DPE.loc.vName(a.data.district, a.data.taluka, a.data.village), DPE.loc.tName(a.data.district, a.data.taluka), districtName(a.data.district) + (a.data.pincode ? " - " + a.data.pincode : "")].filter(Boolean).join(", ");
  }

  /* ---------- appeal window ---------- */
  function appealWindow(a) {
    if (!a.decision || a.decision.status !== "rejected") return { allowed: false };
    var start = new Date(a.decision.at), limit = new Date(start.getTime() + APPEAL_DAYS * 864e5), now = new Date();
    if (APPEAL_RULE === "after") {
      return { allowed: now >= limit || !!a.decision.demoAppealUnlocked, opensOn: limit, rule: "after" };
    }
    return { allowed: now <= limit || !!a.decision.demoAppealUnlocked, closesOn: limit, rule: "within" };
  }

  /* ---------- shared building blocks ---------- */
  function kv(rows) {
    return '<table class="cert-kv">' + $.map(rows, function (r) {
      return "<tr><th>" + E(L(r[0])) + "</th><td>" + E(r[1] || "") + "</td></tr>";
    }).join("") + "</table>";
  }
  function condList(forAppeal, orderNo, udise, date) {
    var items = $.grep(COND, function (c) { return forAppeal || !c.appealOnly; });
    var h = "<ol class='cert-cond'>" + $.map(items, function (c) {
      return "<li>" + E(L(c)) + (c.sub ? "<ol class='cert-sub'>" + $.map(c.sub, function (s) { return "<li>" + E(L(s)) + "</li>"; }).join("") + "</ol>" : "") + "</li>";
    }).join("");
    if (!forAppeal) {
      h += "<li>" + E(L(P("The recognition order number allotted to your school is ", "આપની શાળાને ફાળવેલ માન્યતા હુકમ નંબર "))) + "<u>" + E(orderNo) + "</u>" +
        E(L(P(". Please note it and quote it in all correspondence with this office.", " છે. તેની નોંધ લેવા અને આ કચેરી સાથેના કોઇપણ પત્રવ્યવહાર માટે તેનો ઉલ્લેખ કરવા વિનંતી."))) + "</li>";
      h += "<li>" + E(L(P("This certificate is issued on ", "આ પ્રમાણપત્ર તા. "))) + E(date) +
        E(L(P(".", " ના રોજ આપેલ છે."))) + "</li>";
    }
    return h + "</ol>";
  }
  function seal(kind) {
    return '<div class="cert-seal"><img src="img/emblem.png" alt=""></div>';
  }
  function districtOfficeName() { return P("District Education Office", "જિલ્લા શિક્ષણાધિકારીની કચેરી"); }
  /* which office decided: the officer's own (DEO for a corporation area, DPEO for a rural area); the all-district demo officer signs for the office the school belongs to */
  function officeKey(a, officer) { return officer && officer.office ? officer.office : (a.decision && a.decision.office) || DPE.routeOf(a).office; }
  /* the district of the office that decided (an application can be transferred to another district's office) */
  function issueDist(a, officer) { return districtName(officer && officer.district && officer.district !== "ALL" ? officer.district : (a.routeTo && a.routeTo.district) || a.data.district); }
  function officerTitle(a, officer) { return officer && officer.office && officer.designation ? officer.designation : DPE.OFFICES[officeKey(a, officer)].designation; }
  function signBlock(name, lines, place, date) {
    return '<div class="cert-sign-row">' +
      '<div class="cert-place"><div>' + E(L(P("Place", "સ્થળ"))) + ":- " + E(place) + "</div><div>" + E(L(P("Date", "તારીખ"))) + ":- " + E(date) + "</div></div>" +
      seal(L(P("Seal", "સિક્કો"))) +
      '<div class="cert-sign"><div>' + E(L(P("Signed", "સહી"))) + "/-</div><div class='cert-sigbox'></div>" +
      "<div>(" + E(name) + ")</div>" + $.map(lines, function (l) { return "<div>" + E(l) + "</div>"; }).join("") + "</div></div>";
  }
  function copyTo() {
    return '<p class="mt-4 mb-0">' + E(L(P("Copy respectfully forwarded to –", "નકલ સવિનય રવાના –"))) + "</p><p>" +
      E(L(P("Director, Primary Education, Vidya Samiksha Kendra, Sector-19, Gandhinagar, Gujarat", "નિયામકશ્રી, પ્રાથમિક શિક્ષણ, વિદ્યા સમીક્ષા કેન્દ્ર, સેક્ટર - ૧૯, ગુ.રા. ગાંધીનગર"))) + "</p>";
  }
  function toBlock(a) {
    return "<p class='mb-1'>" + E(L(P("To,", "પ્રતિ,"))) + "</p><p class='mb-1'>" + E(L(P("President / Secretary / Director,", "પ્રમુખશ્રી / મંત્રીશ્રી / સંચાલકશ્રી,"))) + "</p>" +
      "<p>" + E(a.data.trust_name) + "<br>" + E(a.data.trust_address) + "</p>";
  }
  function subjectBlock(a, subject) {
    var rows = [
      [P("Name of trust", "શાળા મંડળનું નામ"), a.data.trust_name],
      [P("Address", "સરનામું"), a.data.trust_address],
      [P("Name of school", "શાળાનું નામ"), a.data.school_name],
      [P("Address", "સરનામું"), schoolAddress(a)]
    ];
    return '<div class="cert-subject"><div class="cert-label">' + E(L(P("Subject:-", "વિષયઃ-"))) + "</div><div>" +
      "<p>" + E(L(subject)) + "</p>" +
      $.map(rows, function (r) { return "<p><strong>" + E(L(r[0])) + ":-</strong>" + E(r[1] || "") + "</p>"; }).join("") +
      "<p><strong>" + E(L(P("Medium", "માધ્યમ"))) + ":-</strong>" + E(optLabel("medium", a.data.medium, a.type)) +
      " &nbsp; <strong>" + E(L(P("Standard", "ધોરણ"))) + ":-</strong>" + E(L(stdRange(a))) + (DPE_FORMS.isExisting(a.type) ? "" : " <strong>" + E(L(P("new school", "નવી શાળા"))) + "</strong>") + "</p>" +
      "<p><strong>" + E(L(P("Type of school", "શાળાનો પ્રકાર"))) + ":-</strong>" + E(optLabel("category", a.data.category, a.type)) + "</p>" +
      "<p><strong>" + E(L(P("Request of the trust", "શાળા મંડળની માંગણી"))) + " :-</strong>" + E(L(demand(a))) + "</p></div></div>";
  }
  function refsBlock(a, dec) {
    var refs = [
      P("Right of Children to Free and Compulsory Education Act 2009", "બાળકોના મફત અને ફરજીયાત શિક્ષણના અધિકાર અધિનિયમ-૨૦૦૯ અન્વયે"),
      P("Right of Children to Free and Compulsory Education Rules 2012", "બાળકોના મફત અને ફરજીયાત શિક્ષણના અધિકાર નિયમ-૨૦૧૨ અન્વયે"),
      P("Gujarat Primary Education Act 1947", "ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ ૧૯૪૭ અન્વયે"),
      P("Bombay Primary Education Rules 1949", "મુંબઇ પ્રાથમિક શિક્ષણ નિયમ ૧૯૪૯ અન્વયે"),
      P("Application received from your trust to start a new primary / upper primary school / additional classes", "આપના શાળા મંડળ તરફથી નવી પ્રાથમિક/ઉચ્ચ પ્રાથમિક શાળા શરૂ કરવા મળેલ અરજી અન્વયે"),
      P("Inspection report dated " + d(dec.inspectionDate) + " of the inspecting officer(s) of this office, " + dec.inspector, "અત્રેની કચેરીના તપાસ અધિકારીશ્રી " + dec.inspector + " નો તા. " + d(dec.inspectionDate) + " નો તપાસ અહેવાલ")
    ];
    return '<div class="cert-subject"><div class="cert-label">' + E(L(P("Reference:-", "સંદર્ભઃ-"))) + "</div><ol class='mb-0'>" +
      $.map(refs, function (r) { return "<li>" + E(L(r)) + "</li>"; }).join("") + "</ol></div>";
  }
  function districtHeader(a, dec, officeName, officer) {
    return '<div class="cert-head"><div><strong>' + E(L(P("Online application no.", "ઓનલાઇન એપ્લીકેશન નં."))) + "-</strong> " + E(a.appNo) + "</div>" +
      '<div class="cert-head-right"><div><strong>' + E(L(P("No.", "ક્રમાંક"))) + "-</strong> " + E(dec.orderNo) + "</div>" +
      "<div class='fw-bold'>" + E(L(officeName)) + "</div><div><strong>" + E(L(P("District", "જિલ્લો"))) + " :-</strong> " + E(issueDist(a, officer)) + "</div>" +
      "<div><strong>" + E(L(P("Date", "તા."))) + "</strong> " + E(d(dec.outwardDate || dec.at)) + "</div></div></div>";
  }
  function demoBanner() {
    return "";
  }

  /* ---------- 1. District approval order + certificate ---------- */
  function districtApproval(a, officer) {
    var dec = a.decision, isAdd = DPE_FORMS.isExisting(a.type);
    var officeName = officeKey(a, officer) === "dpeo" ? P("District Panchayat Education Committee", "જિલ્લા પંચાયત શિક્ષણ સમિતિ") : districtOfficeName();
    var subject = isAdd
      ? P("Approval of additional / sequential classes from June " + Y + " in a non-grant private primary school.", "જૂન " + YG + " થી બિન અનુદાનિત/ગ્રાન્ટ વિનાની ખાનગી પ્રાથમિક શાળામાં ક્રમિક વર્ગ/વર્ગ વધારાની મંજૂરી આપવા બાબત.")
      : P("Approval of a new non-grant / without-grant lower primary (Std 1 to 5) / upper primary (Std 6 to 8) school from June " + Y + ".", "જૂન " + YG + " થી બિન અનુદાનિત/ગ્રાન્ટ વિનાની નવી નિમ્ન પ્રાથમિક (ધો. ૧ થી ૫) / ઉચ્ચ પ્રાથમિક (ધો.૬ થી ૮) શાળાની મંજૂરી આપવા બાબત.");
    var medium = optLabel("medium", a.data.medium, a.type);
    var range = L(stdRange(a));
    var body = P(
      "Under the powers conferred by Section 18 of the Right of Children to Free and Compulsory Education Act 2009 and Rule 5(1) of the RTE Rules 2012, and under the Bombay Primary Education Rules 1949, on the basis of the online application received from your trust to start a new non-grant private primary school from June " + Y + " and the documents attached to it, approval is hereby given, subject to the conditions below, to " +
        (isAdd ? "additional classes (" + range + ")" : "start the new non-grant lower primary (Std 1 to 5) / upper primary (Std 6 to 8) school") + " from June " + Y + ".",
      "બાળકોના મફત અને ફરજીયાત શિક્ષણના અધિકાર અધિનિયમ-૨૦૦૯ની કલમ ૧૮ અને બાળકોના મફત અને ફરજીયાત શિક્ષણના અધિકાર નિયમ-૨૦૧૨ના નિયમ (૫) (૧) હેઠળ મળેલ સત્તાની રુએ તથા મુંબઇ પ્રાથમિક શિક્ષણ નિયમ ૧૯૪૯ અન્વયે જૂન-" + YG + " થી નવી બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા શરૂ કરવા આપના શાળા મંડળ તરફથી મળેલ ઓનલાઇન અરજી તથા અરજી સાથે જોડેલ બીડાણોનાં આધારે જૂન-" + YG + " થી " +
        (isAdd ? "વર્ગ વધારો (" + range + ")" : "બિન અનુદાનિત નવી નિમ્ન પ્રાથમિક (ધો.૧ થી ૫) / ઉચ્ચ પ્રાથમિક (ધો. ૬ થી ૮) શાળા શરૂ કરવા") + " નીચેની શરતોને આધિન મંજૂરી આપવામાં આવે છે."
    );
    var body2 = isAdd
      ? P("The medium of instruction in your school will be " + medium + " and from June " + Y + " you may run only the classes approved above (" + range + ").",
        "આપની શાળામાં શિક્ષણનું માધ્યમ " + medium + " રહેશે અને જૂન-" + YG + " થી ફક્ત ઉપર મંજૂર થયેલ વર્ગો (" + range + ") જ ચલાવી શકશો.")
      : P("The medium of instruction in your school will be " + medium + " and from June " + Y + " you may run only one class each of Std " + range + ".",
        "આપની શાળામાં શિક્ષણનું માધ્યમ " + medium + " રહેશે અને જૂન-" + YG + " થી ધોરણઃ " + range + " ના ફક્ત એક એક વર્ગો જ ચલાવી શકશો.");
    var signLines = [officerTitle(a, officer), L(officeName), L(P("District", "જિલ્લો")) + " :- " + issueDist(a, officer)];
    var place = issueDist(a, officer);

    var order = '<section class="cert-page">' + demoBanner() + districtHeader(a, dec, officeName, officer) + toBlock(a) + subjectBlock(a, subject) + refsBlock(a, dec) +
      "<p class='fw-bold mt-3'>" + E(L(P("Sir,", "શ્રીમાન,"))) + "</p><p class='cert-indent'>" + E(L(body)) + "</p><p class='cert-indent'>" + E(L(body2)) + "</p>" +
      "<p class='fw-bold'>" + E(L(P("Conditions:-", "શરતોઃ-"))) + "</p>" + condList(false, dec.orderNo, dec.udise, d(dec.at)) +
      "<p><strong>" + E(L(P("Clear opinion of DEO / DPEO", "DEO/DPEO નો સ્પષ્ટ અભિપ્રાય"))) + " :-</strong> " + E(opinion(dec)) + "</p>" +
      signBlock(officer.fullName, signLines, place, d(dec.at)) + copyTo() + "</section>";

    var cert = '<section class="cert-page">' + demoBanner() +
      '<div class="cert-head"><div></div><div class="cert-head-right"><div><strong>' + E(L(P("Certificate no.", "પ્રમાણપત્ર ક્રમાંક"))) + " :-</strong> " + E(dec.certNo) + "</div>" +
      "<div>" + E(L(officeName)) + "</div><div>" + E(L(P("District", "જિલ્લો"))) + " :- " + E(issueDist(a, officer)) + "</div><div>" + E(L(P("Date", "તારીખ"))) + " - " + E(d(dec.outwardDate || dec.at)) + "</div></div></div>" +
      '<h2 class="cert-title">' + E(L(P("CERTIFICATE", "પ્રમાણપત્ર"))) + "</h2>" +
      "<p class='cert-indent'>" + E(L(P(
        "Under the provisions of the Right of Children to Free and Compulsory Education Act 2009, the RTE Rules 2012 made under it and the Gujarat Primary Education Act 1947, and in accordance with this office's approval order no. " + dec.orderNo + " dated " + d(dec.at) + ", this recognition certificate is issued to " +
          a.data.school_name + ", run by your trust " + a.data.trust_name + ", to " + (isAdd ? "run the additional classes (" + range + ")" : "start a primary school for Std " + range) + " in " + medium + " medium from June " + Y + ".",
        "બાળકોનાં મફત અને ફરજીયાત શિક્ષણના અધિકાર અધિનિયમ-૨૦૦૯ ની જોગવાઇઓ તેમજ આ અધિનિયમ હેઠળ અમલમાં આવેલા બાળકોના મફત અને ફરજીયાત શિક્ષણના અધિકાર નિયમો- ૨૦૧૨ અને ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ- ૧૯૪૭ અન્વયે તેમજ આ કચેરીના મંજૂરી હુકમ ક્રમાંક- " + dec.orderNo + " તા- " + d(dec.at) + " ના મંજૂરીપત્ર અન્વયે આપનાં ટ્રસ્ટ " + a.data.trust_name + " સંચાલિત " +
          a.data.school_name + " શાળાને જૂન-" + YG + " થી " + (isAdd ? "વર્ગ વધારો (" + range + ")" : "ધોરણ- " + range + " ની પ્રાથમિક શાળા") + " " + medium + " માધ્યમમાં શરૂ કરવા માટે માન્યતા પ્રમાણપત્ર આપવામાં આવે છે."
      ))) + "</p>" +
      signBlock(officer.fullName, signLines, place, d(dec.at)) +
      "<div class='mt-4'>" + toBlock(a) + "</div>" + copyTo() + "</section>";
    return order + cert;
  }

  /* ---------- 2. District rejection order ---------- */
  function districtRejection(a, officer) {
    var dec = a.decision, isAdd = DPE_FORMS.isExisting(a.type);
    var officeName = officeKey(a, officer) === "dpeo" ? P("District Primary Education Office", "જિલ્લા પ્રાથમિક શિક્ષણાધિકારીની કચેરી") : districtOfficeName();
    var subject = isAdd
      ? P("Rejection of the proposal for additional / sequential classes from June " + Y + " in a non-grant private primary school.", "જૂન " + YG + " થી બિન અનુદાનિત/ગ્રાન્ટ વિનાની ખાનગી પ્રાથમિક શાળામાં ક્રમિક વર્ગ/વર્ગ વધારાની દરખાસ્ત નામંજૂર કરવા બાબત.")
      : P("Rejection of the proposal for the new non-grant primary school (lower / upper) shown below from June " + Y + ".", "જૂન " + YG + " થી બિન અનુદાનિત/ગ્રાન્ટ વિનાની નીચે દર્શાવેલ નવી પ્રાથમિક શાળા (નિમ્ન / ઉચ્ચ) ની દરખાસ્ત નામંજૂર કરવા બાબત.");
    var reasons = $.map(dec.reasons || [], function (i) { return L(REASONS[i]); });
    if (dec.otherReason) reasons.push(dec.otherReason);
    $.each(dec.docRejections || [], function (_, r) { reasons.push(DPE_FORMS.docRejectionText(a.type, r)); });
    var signLines = [officerTitle(a, officer), L(officeName), L(P("District", "જિલ્લો")) + " :- " + issueDist(a, officer)];
    var appealLast = d(new Date(new Date(dec.at).getTime() + APPEAL_DAYS * 864e5).toISOString());
    return '<section class="cert-page">' + demoBanner() + districtHeader(a, dec, officeName, officer) + toBlock(a) + subjectBlock(a, subject) + refsBlock(a, dec) +
      "<p class='fw-bold mt-3'>" + E(L(P("Sir,", "શ્રીમાન,"))) + "</p><p class='cert-indent'>" + E(L(P(
        "With reference to the above subject and references, your proposal is rejected for the reasons given below, under the Gujarat Primary Education Act 1947 and its rules, the RTE Act 2009 and the RTE Rules 2012, and on the basis of the inspection report.",
        "ઉપરોકત વિષય અને સંદર્ભ પરત્વે જણાવવાનું કે, આપની ઉકત દરખાસ્ત ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ ૧૯૪૭ અન્વયે અને તે હેઠળના નિયમોની જોગવાઇઓ તથા આર.ટી.ઇ. એક્ટ- ૨૦૦૯ અને આર.ટી.ઇ. રૂલ્સ- ૨૦૧૨ હેઠળના નિયમોની જોગવાઇઓ તથા તપાસના અહેવાલના આધારે નીચે જણાવેલ કારણો સબબ નામંજૂર કરવામાં આવે છે."))) + "</p>" +
      '<table class="cert-table"><thead><tr><th>' + E(L(P("No.", "ક્રમ"))) + "</th><th>" + E(L(P("Reasons", "કારણો"))) + "</th></tr></thead><tbody>" +
      $.map(reasons, function (r, i) { return "<tr><td>" + (i + 1) + "</td><td>" + E(r) + "</td></tr>"; }).join("") + "</tbody></table>" +
      "<p class='cert-indent'>" + E(L(P(
        "This office is not competent to reconsider the above decision. If the institution wishes to appeal against it, it may file an online appeal on this portal to the Director of Primary Education, Vidya Samiksha Kendra, Sector-19, Gandhinagar, within 30 days of the order date (by " + appealLast + "), under the Gujarat Primary Education Act 1947 and the RTE Rules 2012. Appeals not filed online will not be accepted. Teaching must not be started in the school / standards / classes in the expectation that the appeal will be approved; otherwise action will be taken as per rules, for which the trust / school will be fully responsible.",
        "આ કચેરી ઉકત નિર્ણય અંગે પુનઃ વિચારણા કરવા સક્ષમ નથી. સંસ્થા આ કચેરીના ઉકત નિર્ણય સામે અપીલ કરવા ઇચ્છતી હોય તો ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ- ૧૯૪૭ તથા આર.ટી.ઇ. રુલ્સ- ૨૦૧૨ ની જોગવાઇ મુજબ પ્રાથમિક શિક્ષણ નિયામકશ્રી, વિદ્યા સમીક્ષા કેન્દ્ર, સેક્ટર - ૧૯, ગુ.રા. ગાંધીનગરને હુકમ તારીખથી ૩૦ દિવસમાં (તા. " + appealLast + " સુધી) આ પોર્ટલ પર ઓનલાઇન અપીલ અરજી કરી શકશે. ઓનલાઇન કર્યા સિવાયની અપીલ અરજી માન્ય રહેશે નહિ. અપીલ મંજૂર રહેશે તેવી અપેક્ષાએ શાળા / ધોરણો / વર્ગોમાં શિક્ષણ કાર્ય શરૂ કરી શકાશે નહીં. અન્યથા નિયમાનુસારની કાર્યવાહી હાથ ધરવામાં આવશે. જેની સઘળી જવાબદારી શાળા મંડળ / શાળાની રહેશે."
      ))) + "</p>" +
      "<p><strong>" + E(L(P("Clear opinion of DEO / DPEO", "DEO/DPEO નો સ્પષ્ટ અભિપ્રાય"))) + " :-</strong> " + E(opinion(dec)) + "</p>" +
      signBlock(officer.fullName, signLines, issueDist(a, officer), d(dec.outwardDate || dec.at)) + copyTo() + "</section>";
  }

  /* ---------- 3/4. Appeal orders ---------- */
  function appealOrder(a, head) {
    var ap = a.appeal, dec = a.decision, hd = ap.decision, approved = hd.status === "approved";
    var medium = optLabel("medium", a.data.medium, a.type), range = L(stdRange(a));
    var reasons = $.map(dec.reasons || [], function (i) { return L(REASONS[i]); });
    if (dec.otherReason) reasons.push(dec.otherReason);
    $.each(dec.docRejections || [], function (_, r) { reasons.push(DPE_FORMS.docRejectionText(a.type, r)); });
    var dist = districtName(a.data.district);
    var what = DPE_FORMS.isExisting(a.type)
      ? P("additional classes (" + range + ") in the " + medium + " medium primary school", medium + " માધ્યમની પ્રાથમિક શાળામાં વર્ગ વધારો (" + range + ")")
      : P("new private primary school for Std " + range + " in " + medium + " medium", medium + " માધ્યમની ધોરણ- " + range + "ની નવી ખાનગી પ્રાથમિક શાળા");

    var h = '<section class="cert-page">' + demoBanner() +
      '<div class="cert-topline"><span>' + E(L(P("District", "જિલ્લો"))) + ": " + E(dist) + "</span><span>" + E(L(P("Appeal no.", "અપીલ નં."))) + " - <strong>" + E(ap.no) + "</strong></span><span>" +
      E(L(P("Application no.", "એપ્લિકેશન નં."))) + ": <strong>" + E(a.appNo) + "</strong></span></div>" +
      '<div class="cert-head"><div></div><div class="cert-head-right fw-semibold"><div>' + E(L(P("No.", "ક્રમાંક"))) + " : " + E(hd.orderNo) + "</div><div>Directorate of Primary Education</div>" +
      "<div>" + E(L(P("Vidya Samiksha Kendra, Sector-19, Gandhinagar, Gujarat", "વિદ્યા સમીક્ષા કેન્દ્ર, સેક્ટર - ૧૯, ગુ.રા., ગાંધીનગર"))) + "</div><div>" + E(L(P("Date", "તારીખ"))) + " : " + E(d(hd.at)) + "</div></div></div>" +
      '<div class="cert-subject"><div class="cert-label">' + E(L(P("Subject -", "વિષય -"))) + "</div><div>" + E(L(P(
        "Appeal for a new non-grant private primary school / sequential classes / additional classes from the new academic year starting " + Y + "",
        "વર્ષ - " + YG + " થી શરુ થતાં નવાં શૈક્ષણિક વર્ષથી નવી બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા/ ક્રમિક વર્ગ/વર્ગ વધારાના વર્ગો માટેની અપીલ અરજી"))) + "</div></div>" +
      "<p class='fw-bold'>" + E(L(P("Read:-", "વંચાણે લીધાઃ-"))) + "</p><ol>" +
      "<li>" + E(L(P("Provisions of the Bombay Primary Education Act 1947 and the 1949 rules under it", "મુંબઇ પ્રાથમિક શિક્ષણ અધિનિયમ- ૧૯૪૭ અને તે હેઠળના ૧૯૪૯ના નિયમોની જોગવાઇઓ"))) + "</li>" +
      "<li>" + E(L(P("Gujarat RTE Rules 2012, Education Department, Sachivalaya Gandhinagar notification no. GH-SH-4-PRE-122010/GOI-10/K dated 18-2-2012", "ગુજરાત RTE નિયમો- ૨૦૧૨, શિક્ષણ વિભાગ સચિવાલય ગાંધીનગરનું જાહેરનામા ક્રમાંકઃ GH-SH-4-PRE-૧૨૨૦૧૦/GOI-10/K તા.૧૮-૨-૨૦૧૨"))) + "</li>" +
      "<li>" + E(L(P("Education Department notification no. GH/SH/113/PRE/112018/Single File-24-K dated 20/12/2019", "શિક્ષણ વિભાગના નોટીફિકેશન નં. GH/SH/113/PRE/112018/Single File-24-K Date – 20/12/2019"))) + "</li>" +
      "<li>" + E(L(P("Letter no. " + dec.orderNo + ", " + d(dec.at) + " of the DEO / DPEO office, " + dist, "જિ.શિ.અ./જિ.પ્રા.શિ.ની કચેરી, " + dist + " ના પત્રાંક - " + dec.orderNo + ", " + d(dec.at)))) + "</li>" +
      "<li>" + E(L(P("Appeal no. " + ap.seq + " dated " + d(ap.at) + " of the managing trustee, " + a.data.trust_name, "મેનેજીંગ ટ્રસ્ટી, " + a.data.trust_name + " ની અપીલ અરજી નં: " + ap.seq + " તારીખ - " + d(ap.at)))) + "</li></ol>" +
      "<p class='fw-bold'>" + E(L(P("Preamble:-", "આમુખ-"))) + "</p><p class='cert-indent'>" + E(L(P(
        "By the order at Read-4, the proposal of the trust shown below was rejected. Against this, the trust filed an appeal on the date shown at Preamble-5.",
        "વંચાણે લીધા- ૪ માં દર્શાવેલ હુકમથી નીચે દર્શાવેલ શાળા મંડળની દરખાસ્ત નામંજૂર કરવામાં આવેલ છે. જે પરત્વે શાળા મંડળ ધ્વારા આમુખ- ૫ માં દર્શાવેલ તારીખથી અપીલ અરજી દાખલ કરેલ છે."))) + "</p>" +
      kv([[P("Name of trust -", "શાળા મંડળનું નામ -"), a.data.trust_name], [P("Address of trust -", "શાળા મંડળનું સરનામું -"), a.data.trust_address],
        [P("Name of school -", "શાળાનું નામ -"), a.data.school_name], [P("Address of school -", "શાળાનું સરનામું -"), schoolAddress(a)],
        [P("Medium -", "માધ્યમ -"), medium], [P("Appeal details -", "અપીલની વિગત -"), L(demand(a))], [P("Hearing date -", "સુનાવણીની તારીખ -"), d(hd.hearingDate)]]) +
      "<p><strong>" + E(L(P("Place -", "સ્થળ -"))) + "</strong> " + E(L(P("Office of the Director of Primary Education, Vidya Samiksha Kendra, Sector-19, Gandhinagar", "પ્રાથમિક શિક્ષણ નિયામકશ્રીની કચેરી ,વિદ્યા સમીક્ષા કેન્દ્ર, સેક્ટર - ૧૯ , ગાંધીનગર"))) + "</p>" +
      "<p class='d-flex flex-wrap justify-content-between'><span>" + E(L(P("Appeal no.", "અપીલ નં."))) + " - <strong>" + E(ap.no) + "</strong></span><span>" + E(L(P("Application no.", "એપ્લીકેશન નં."))) + " - <strong>" + E(a.appNo) + "</strong></span></p>" +
      "<p>" + E(L(P("Member present for the trust at the appeal", "અપીલમાં શાળા મંડળ તરફથી ઉપસ્થિત રહેલ સદસ્યશ્રીનું નામ"))) + " - <strong>" + E(hd.trustRep) + "</strong></p>" +
      "<p>" + E(L(P("Officer / staff present for the district office", "અપીલમાં જિલ્લાની કચેરી તરફથી ઉપસ્થિત રહેલ અધિકારી/કર્મચારીનું નામ"))) + " - <strong>" + E(hd.distRep) + "</strong></p>" +
      "<p class='fw-bold mb-1'>" + E(L(P("Reasons for rejection at district level.", "જીલ્લા કક્ષાએ નામંજુરી ના કારણો."))) + "</p><ol>" +
      $.map(reasons, function (r) { return "<li>" + E(r) + "</li>"; }).join("") + "</ol>" +
      "<p class='mb-1'>" + E(L(P("Submission made by the trust -", "શાળા મંડળે કરેલ રજૂઆત -"))) + "</p><p class='fw-bold'>" + E(hd.trustSubmission) + "</p>" +
      "<p class='mb-1'>" + E(L(P("Submission by the DEO / DPEO or representative -", "જિલ્લા શિક્ષણાધિકારી / જિલ્લા પ્રાથમિક શિક્ષણાધિકારીશ્રીએ કે તેમના પ્રતિનિધિએ કરેલ રજૂઆત -"))) + "</p><p class='fw-bold'>" + E(hd.distSubmission) + "</p>" +
      "<p class='mb-1'>" + E(L(P("Findings -", "તારણો -"))) + "</p><p class='fw-bold'>" + E(hd.findings) + "</p>" +
      "<p class='mb-1'>" + E(L(P("Order –", "હુકમ –"))) + "</p><p class='cert-indent'>" + E(L(P(
        "I, " + head.fullName + ", Director of Primary Education (Gujarat State), under the powers conferred on me by the Gujarat Primary Education Act 1947 and the Bombay Primary Education Rules 1949 shown at Preamble-1, and the Gujarat RTE Rules 2012 shown at Preamble-2,",
        "હું " + head.fullName + ", પ્રાથમિક શિક્ષણ નિયામક (ગુ.રા.) મને આમુખ- ૧ માં દર્શાવેલ ગુજરાત પ્રાથમિક શિક્ષણ અધિનિયમ- ૧૯૪૭ અને મુંબઇ પ્રાથમિક શિક્ષણ નિયમો- ૧૯૪૯ તથા આમુખ- ૨ માં દર્શાવેલ ગુજરાત આર.ટી.ઇ. નિયમો- ૨૦૧૨ હેઠળ મળેલ સત્તા અન્વયે"))) + "</p>" +
      kv([[P("Name of trust -", "શાળા મંડળનું નામ -"), a.data.trust_name], [P("Name of school -", "શાળાનું નામ -"), a.data.school_name], [P("Medium -", "માધ્યમ -"), medium]]);

    if (approved) {
      h +="<p class='fw-bold'>" + E(L(P(
        "I order that the proposal of the said institution to start the " + L(what) + " be APPROVED for the reasons stated in the findings above.",
        L(what) + " શરૂ કરવા અંગે નો સદરહુ સંસ્થાની બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા શરુ કરવાની દરખાસ્ત ઉપરોકત તારણમાં જણાવેલ કારણોસર મંજૂર કરવાનો આદેશ કરું છું."))) + "</p>" +
        "<p class='cert-indent'>" + E(L(P(
          "The DEO / DPEO is directed to register the said school / classes and take further action as per rules. Approval is given on condition of implementing the Bombay Primary Education Act 1947, Bombay Primary Education Rules 1949, RTE Act 2009, RTE Rules 2012, School Safety Policy 2016 and Fee Regulation Act 2017, with amendments made by the Government from time to time, and instructions issued now and in future.",
          "જિલ્લા શિક્ષણાધિકારીશ્રી / જિલ્લા પ્રાથમિક શિક્ષણાધિકારીશ્રીને સદર શાળા/વર્ગની નોંધણી કરી આગળની નિયમોનુસારની કાર્યવાહી કરવા જણાવવામાં આવે છે. મુંબઇ પ્રાથમિક શિક્ષણ અધિનિયમ- ૧૯૪૭, મુંબઇ પ્રાથમિક શિક્ષણ નિયમો-૧૯૪૯, આર.ટી.ઇ. એક્ટ- ૨૦૦૯, આર.ટી.ઇ રુલ્સ- ૨૦૧૨ ના નિયમોની જોગવાઇઓ સ્કૂલ સેફ્ટી પોલીસી-૨૦૧૬ અને ફી રેગ્યુલેશન એક્ટ- ૨૦૧૭ તેમજ ઉકત નિયમોમાં સરકારશ્રીના વખતોવખતના આ અંગેના થયેલા સુધારાનો અમલ કરવાની તથા સરકારશ્રી ધ્વારા બહાર પાડવામાં આવેલ અને આવનાર સૂચનાઓનો અમલ કરવાની શરતે મંજૂરી આપવામાં આવે છે."))) + "</p>" +
        "<p class='fw-bold'>" + E(L(P("Conditions of recognition of the school:-", "શાળાની માન્યતાની શરતોઃ-"))) + "</p>" + condList(true);
    } else {
      h += "<p class='fw-bold'>" + E(L(P(
        "I order that the proposal of the said institution regarding the " + L(what) + " be REJECTED for the reasons stated in the findings above.",
        L(what) + "ની માગણી અંગે નો સદરહુ સંસ્થાની બિન અનુદાનિત ખાનગી પ્રાથમિક શાળા શરુ કરવાની દરખાસ્ત ઉપરોકત તારણમાં જણાવેલ કારણોસર નામંજૂર કરવાનો આદેશ કરું છું."))) + "</p>" +
        "<p class='cert-indent'>" + E(L(P("The decision of the DEO / DPEO is upheld.", "જિલ્લા શિક્ષણાધિકારીશ્રી/જિલ્લા પ્રાથમિક શિક્ષણાધિકારીશ્રીનો નિર્ણય યથાવત રાખવામાં આવે છે."))) + "</p>" +
        "<p class='cert-indent'>" + E(L(P(
          "As per Rule 18(5) of the Right of Children to Free and Compulsory Education Act 2009, if the trust continues the school without a recognition certificate it may be fined up to ₹1,00,000, and up to ₹10,000 for each day the violation continues.",
          "રાઇટ ઓફ ચીલ્ડ્રન ટુ ફ્રી એન્ડ કમ્પલસરી એજ્યુકેશન એક્ટ- ૨૦૦૯ ના નિયમ- ૧૮(૫) નિ જોગવાઇ અનુસાર માન્યતા પ્રમાણપત્ર મેળવ્યા સિવાય શાળામંડળ શાળા ચાલુ રાખે તો તેને રૂ.૧,૦૦,૦૦૦/ સુધીનો દંડ થઇ શકે છે. અને ઉલ્લંઘન ચાલુ રાખવાની બાબતમાં જેટલા દિવસ આ ઉલ્લંઘન ચાલુ રહે તે દરમ્યાન દરેક દિવસ માટે રૂ. ૧૦,૦૦૦/- સુધીનો દંડ થઇ શકશે."))) + "</p>";
    }

    h += '<div class="cert-sign-row mt-4">' + seal(L(P("Seal", "સિક્કો"))) +
      '<div class="cert-sign text-center"><div class="cert-sigbox"></div>' + "<div class='fw-bold'>(" + E(head.fullName) + ")</div>" +
      "<div class='fw-bold'>" + E(L(P("Director of Primary Education,", "પ્રાથમિક શિક્ષણ નિયામક,"))) + "</div><div class='fw-bold'>" + E(L(P("Gujarat State, Gandhinagar", "ગુ.રા.,ગાંધીનગર"))) + "</div></div></div>" +
      "<p class='mb-2'>" + E(L(P("To,", "પ્રતિ,"))) + "</p><ul class='cert-to'>" +
      "<li>" + E(L(P("Name of trust", "શાળા મંડળનું નામ"))) + " - <strong>" + E(a.data.trust_name) + "</strong></li>" +
      "<li>" + E(L(P("Address of trust", "શાળા મંડળનું સરનામું"))) + " - <strong>" + E(a.data.trust_address) + "</strong></li>" +
      "<li>" + E(L(P("Email", "ઈમેલ"))) + " - <strong>" + E(a.data.corr_email) + "</strong></li>" +
      "<li>" + E(L(P("Mobile", "મોબાઈલ"))) + " - <strong>" + E(a.data.corr_mobile) + "</strong></li>" +
      "<li>" + E(L(P("Name of school", "શાળાનું નામ"))) + " - <strong>" + E(a.data.school_name) + "</strong></li>" +
      "<li>" + E(L(P("Address of school", "શાળાનું સરનામું"))) + " - <strong>" + E(schoolAddress(a)) + "</strong></li>" +
      "<li>" + E(L(P("DEO / DPEO", "જિલ્લા શિક્ષણાધિકારીશ્રી / જિલ્લા પ્રાથમિક શિક્ષણાધિકારીશ્રી"))) + ", - <strong>" + E(dist) + "</strong></li>" +
      "<li>" + E(L(P("Select file", "સિલેક્ટ ફાઇલે"))) + " -</li></ul></section>";
    return h;
  }

  function opinion(dec) { return dec.opinion || DPE.t(dec.status === "approved" ? "dec.opinionApprove" : "dec.opinionReject"); }

  /* the academic year the school or the classes start: the new school's start year, else the year the application was made for */
  var Y = "2026", YG = "૨૦૨૬";
  function render(a, kind, users) {
    Y = String((!DPE_FORMS.isExisting(a.type) && a.data.start_year) || a.data.apply_year || "2026"); YG = gd(Y);
    function user(id) {
      var u = $.grep(users, function (x) { return x.id === id; })[0] || { fullName: "", designation: "" };
      return $.extend({}, u, { fullName: String(u.fullName || "").replace(/\s*\(Demo\)/gi, "") }); // no "(Demo)" on an order
    }
    if (kind === "district" && a.decision) {
      var off = user(a.decision.byId);
      return a.decision.status === "approved" ? districtApproval(a, off) : districtRejection(a, off);
    }
    if (kind === "appeal" && a.appeal && a.appeal.decision) return appealOrder(a, user(a.appeal.decision.byId));
    return "";
  }

  function docTitle(a, kind) {
    if (kind === "district") return DPE.t(a.decision && a.decision.status === "approved" ? "cert.distApprove" : "cert.distReject");
    return DPE.t(a.appeal && a.appeal.decision && a.appeal.decision.status === "approved" ? "cert.appealApprove" : "cert.appealReject");
  }

  return { opinion: opinion, REASONS: REASONS, render: render, docTitle: docTitle, appealWindow: appealWindow, APPEAL_DAYS: APPEAL_DAYS, APPEAL_RULE: APPEAL_RULE, d: d };
})(jQuery);
