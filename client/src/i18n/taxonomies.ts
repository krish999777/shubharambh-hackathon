import { AppLanguage } from "../types/scheme";

type LangPair = { hi: string; mr: string };

const CATEGORY_MAP: Record<string, LangPair> = {
  "Agriculture, Rural & Environment": {
    hi: "कृषि, ग्रामीण और पर्यावरण",
    mr: "कृषी, ग्रामीण व पर्यावरण",
  },
  "Banking, Financial Services and Insurance": {
    hi: "बैंकिंग, वित्तीय सेवाएं और बीमा",
    mr: "बँकिंग, वित्तीय सेवा आणि विमा",
  },
  "Business & Entrepreneurship": {
    hi: "व्यापार और उद्यमिता",
    mr: "व्यवसाय आणि उद्योजकता",
  },
  "Education & Learning": {
    hi: "शिक्षा और ज्ञान",
    mr: "शिक्षण आणि प्रशिक्षण",
  },
  "Health & Wellness": {
    hi: "स्वास्थ्य और कल्याण",
    mr: "आरोग्य आणि कल्याण",
  },
  "Housing & Shelter": {
    hi: "आवास और आश्रय",
    mr: "निवास आणि घरकुल",
  },
  "Public Safety, Law & Justice": {
    hi: "जन सुरक्षा, कानून और न्याय",
    mr: "सार्वजनिक सुरक्षा, कायदा आणि न्याय",
  },
  "Science, IT & Communications": {
    hi: "विज्ञान, आईटी और संचार",
    mr: "विज्ञान, आयटी आणि दळणवळण",
  },
  "Skills & Employment": {
    hi: "कौशल और रोजगार",
    mr: "कौशल्य आणि रोजगार",
  },
  "Social welfare & Empowerment": {
    hi: "सामाजिक कल्याण और सशक्तिकरण",
    mr: "सामाजिक कल्याण आणि सक्षमीकरण",
  },
  "Sports & Culture": {
    hi: "खेल और संस्कृति",
    mr: "क्रीडा आणि संस्कृती",
  },
  "Transport & Infrastructure": {
    hi: "परिवहन और बुनियादी ढांचा",
    mr: "वाहतूक आणि पायाभूत सुविधा",
  },
  "Travel & Tourism": {
    hi: "यात्रा और पर्यटन",
    mr: "प्रवास आणि पर्यटन",
  },
  "Utility & Sanitation": {
    hi: "जनोपयोगी सेवाएं और स्वच्छता",
    mr: "नागरी सेवा आणि स्वच्छता",
  },
  "Women and Child": {
    hi: "महिला और बाल विकास",
    mr: "महिला आणि बालविकास",
  },
};

const STATE_MAP: Record<string, LangPair> = {
  Central: { hi: "केंद्र सरकार", mr: "केंद्र सरकार" },
  "Andaman and Nicobar Islands": {
    hi: "अंडमान और निकोबार द्वीप समूह",
    mr: "अंदमान आणि निकोबार बेटे",
  },
  "Andhra Pradesh": { hi: "आंध्र प्रदेश", mr: "आंध्र प्रदेश" },
  "Arunachal Pradesh": { hi: "अरुणाचल प्रदेश", mr: "अरुणाचल प्रदेश" },
  Assam: { hi: "असम", mr: "आसाम" },
  Bihar: { hi: "बिहार", mr: "बिहार" },
  Chandigarh: { hi: "चंडीगढ़", mr: "चंदीगड" },
  Chhattisgarh: { hi: "छत्तीसगढ़", mr: "छत्तीसगड" },
  "Dadra & Nagar Haveli and Daman & Diu": {
    hi: "दादरा एवं नगर हवेली और दमन एवं दीव",
    mr: "दादरा व नगर हवेली आणि दमण व दीव",
  },
  Delhi: { hi: "दिल्ली", mr: "दिल्ली" },
  Goa: { hi: "गोवा", mr: "गोवा" },
  Gujarat: { hi: "गुजरात", mr: "गुजरात" },
  Haryana: { hi: "हरियाणा", mr: "हरियाणा" },
  "Himachal Pradesh": { hi: "हिमाचल प्रदेश", mr: "हिमाचल प्रदेश" },
  "Jammu and Kashmir": { hi: "जम्मू और कश्मीर", mr: "जम्मू आणि काश्मीर" },
  Jharkhand: { hi: "झारखंड", mr: "झारखंड" },
  Karnataka: { hi: "कर्नाटक", mr: "कर्नाटक" },
  Kerala: { hi: "केरल", mr: "केरळ" },
  Ladakh: { hi: "लद्दाख", mr: "लडाख" },
  Lakshadweep: { hi: "लक्षद्वीप", mr: "लक्षद्वीप" },
  "Madhya Pradesh": { hi: "मध्य प्रदेश", mr: "मध्य प्रदेश" },
  Maharashtra: { hi: "महाराष्ट्र", mr: "महाराष्ट्र" },
  Manipur: { hi: "मणिपुर", mr: "मणिपूर" },
  Meghalaya: { hi: "मेघालय", mr: "मेघालय" },
  Mizoram: { hi: "मिज़ोरम", mr: "मिझोराम" },
  Nagaland: { hi: "नागालैंड", mr: "नागालँड" },
  Odisha: { hi: "ओडिशा", mr: "ओडिशा" },
  Puducherry: { hi: "पुडुचेरी", mr: "पुद्दुचेरी" },
  Punjab: { hi: "पंजाब", mr: "पंजाब" },
  Rajasthan: { hi: "राजस्थान", mr: "राजस्थान" },
  Sikkim: { hi: "सिक्किम", mr: "सिक्कीम" },
  "Tamil Nadu": { hi: "तमिलनाडु", mr: "तमिळनाडू" },
  Telangana: { hi: "तेलंगाना", mr: "तेलंगणा" },
  Tripura: { hi: "त्रिपुरा", mr: "त्रिपुरा" },
  "Uttar Pradesh": { hi: "उत्तर प्रदेश", mr: "उत्तर प्रदेश" },
  Uttarakhand: { hi: "उत्तराखंड", mr: "उत्तराखंड" },
  "West Bengal": { hi: "पश्चिम बंगाल", mr: "पश्चिम बंगाल" },
};

const LEVEL_MAP: Record<string, LangPair> = {
  Central: { hi: "केंद्रीय", mr: "केंद्रीय" },
  "State/ UT": { hi: "राज्य / केंद्र शासित", mr: "राज्य / केंद्रशासित" },
};

const MODE_MAP: Record<string, LangPair> = {
  Online: { hi: "ऑनलाइन", mr: "ऑनलाइन" },
  Offline: { hi: "ऑफ़लाइन", mr: "ऑफलाइन" },
  "Online - via CSC": { hi: "ऑनलाइन (CSC द्वारा)", mr: "ऑनलाइन (CSC द्वारे)" },
};

const BENEFIT_MAP: Record<string, LangPair> = {
  "Cash / Financial Assistance": {
    hi: "नकद / वित्तीय सहायता",
    mr: "रोख / आर्थिक सहाय्य",
  },
  "Financial / Welfare": { hi: "वित्तीय / कल्याण", mr: "आर्थिक / कल्याणकारी" },
  "Healthcare / Welfare": { hi: "स्वास्थ्य देखभाल / कल्याण", mr: "आरोग्य सेवा / कल्याण" },
  "Loan / Credit": { hi: "ऋण / क्रेडिट", mr: "कर्ज / पतपुरवठा" },
  "Pension / Insurance": { hi: "पेंशन / बीमा", mr: "निवृत्तीवेतन / विमा" },
  "Scholarship / Fellowship": { hi: "छात्रवृत्ति / फ़ेलोशिप", mr: "शिष्यवृत्ती / फेलोशिप" },
  "Skill Training / Employment": {
    hi: "कौशल प्रशिक्षण / रोजगार",
    mr: "कौशल्य प्रशिक्षण / रोजगार",
  },
  "Subsidy / Grant": { hi: "सब्सिडी / अनुदान", mr: "अनुदान / सबसिडी" },
};

const OCCUPATION_MAP: Record<string, LangPair> = {
  "Artisan / Weaver": { hi: "कारीगर / बुनकर", mr: "कारागीर / विणकर" },
  "Entrepreneur / MSME": { hi: "उद्यमी / MSME", mr: "उद्योजक / MSME" },
  "Entrepreneur / Self-Employed": {
    hi: "उद्यमी / स्वरोजगार",
    mr: "उद्योजक / स्वयंरोजगार",
  },
  Farmer: { hi: "किसान", mr: "शेतकरी" },
  Fisherman: { hi: "मछुआरा", mr: "मच्छिमार" },
  "Senior Citizen": { hi: "वरिष्ठ नागरिक", mr: "ज्येष्ठ नागरिक" },
  "Senior Citizen / Pensioner": {
    hi: "वरिष्ठ नागरिक / पेंशनभोगी",
    mr: "ज्येष्ठ नागरिक / पेन्शनर",
  },
  Student: { hi: "छात्र / विद्यार्थी", mr: "विद्यार्थी" },
  Unemployed: { hi: "बेरोजगार", mr: "बेरोजगार" },
  "Women / SHG": { hi: "महिला / स्वयं सहायता समूह", mr: "महिला / बचत गट" },
  "Women / Girl Child": { hi: "महिला / बालिका", mr: "महिला / बालिका" },
  "Worker / Labourer": { hi: "श्रमिक / कामगार", mr: "कामगार / मजूर" },
};

const GENDER_MAP: Record<string, LangPair> = {
  all: { hi: "सभी", mr: "सर्व" },
  male: { hi: "पुरुष", mr: "पुरुष" },
  female: { hi: "महिला", mr: "महिला" },
  transgender: { hi: "ट्रांसजेंडर", mr: "तृतीयपंथी" },
};

const RESIDENCE_MAP: Record<string, LangPair> = {
  both: { hi: "दोनों (ग्रामीण व शहरी)", mr: "दोन्ही (ग्रामीण व शहरी)" },
  rural: { hi: "ग्रामीण", mr: "ग्रामीण" },
  urban: { hi: "शहरी", mr: "शहरी" },
};

const CASTE_MAP: Record<string, LangPair> = {
  General: { hi: "सामान्य (General)", mr: "सर्वसाधारण (General)" },
  OBC: { hi: "अन्य पिछड़ा वर्ग (OBC)", mr: "इतर मागासवर्ग (OBC)" },
  SC: { hi: "अनुसूचित जाति (SC)", mr: "अनुसूचित जाती (SC)" },
  ST: { hi: "अनुसूचित जनजाति (ST)", mr: "अनुसूचित जमाती (ST)" },
  PVTG: { hi: "विशेष कमजोर जनजातीय समूह (PVTG)", mr: "आदिम जमात (PVTG)" },
  DNT: { hi: "विमुक्त / घुमंतू जनजाति (DNT)", mr: "विमुक्त / भटक्या जमाती (DNT)" },
};

const DOC_CATEGORY_MAP: Record<string, LangPair> = {
  "Identity & Address": { hi: "पहचान और पता", mr: "ओळख आणि पत्ता" },
  "Income & Category": { hi: "आय और श्रेणी", mr: "उत्पन्न आणि प्रवर्ग" },
  "Family & State IDs": { hi: "परिवार और राज्य पहचान", mr: "कुटुंब आणि राज्य ओळखपत्र" },
  "Banking & Financial": { hi: "बैंकिंग और वित्तीय", mr: "बँकिंग आणि आर्थिक" },
  "Education & Student": { hi: "शिक्षा और छात्र", mr: "शिक्षण आणि विद्यार्थी" },
  "Agriculture & Land": { hi: "कृषि और भूमि", mr: "कृषी आणि जमीन" },
  "Employment & Business": { hi: "रोजगार और व्यवसाय", mr: "रोजगार आणि व्यवसाय" },
  "Health & Special Criteria": {
    hi: "स्वास्थ्य और विशेष मानदंड",
    mr: "आरोग्य आणि विशेष निकष",
  },
  "From Live Scheme Requirements": {
    hi: "लाइव योजनाओं से लिए गए दस्तावेज़",
    mr: "योजनांमधील प्रत्यक्ष कागदपत्रे",
  },
};

const CANONICAL_DOC_MAP: Record<
  string,
  { hi: { label: string; description: string }; mr: { label: string; description: string } }
> = {
  aadhaar_card: {
    hi: { label: "आधार कार्ड", description: "UIDAI 12-अंकीय पहचान और पता प्रमाण" },
    mr: { label: "आधार कार्ड", description: "UIDAI १२-अंकी ओळख आणि पत्त्याचा पुरावा" },
  },
  pan_card: {
    hi: { label: "पैन कार्ड (PAN)", description: "आयकर स्थायी खाता संख्या कार्ड" },
    mr: { label: "पॅन कार्ड (PAN)", description: "आयकर कायमस्वरूपी खाते क्रमांक कार्ड" },
  },
  voter_id: {
    hi: { label: "मतदाता पहचान पत्र (Voter ID)", description: "निर्वाचन आयोग फोटो पहचान पत्र" },
    mr: { label: "मतदार ओळखपत्र (Voter ID)", description: "निवडणूक आयोगाचे फोटो ओळखपत्र" },
  },
  driving_licence: {
    hi: { label: "ड्राइविंग लाइसेंस", description: "वैध वाहन चालक लाइसेंस" },
    mr: { label: "ड्रायव्हिंग लायसन्स", description: "वैध वाहन चालविण्याचा परवाना" },
  },
  passport: {
    hi: { label: "पासपोर्ट", description: "भारतीय पासपोर्ट (पहचान, जन्मतिथि व पता प्रमाण)" },
    mr: { label: "पासपोर्ट", description: "भारतीय पारपत्र (ओळख, जन्मदिनांक व पत्ता पुरावा)" },
  },
  domicile_certificate: {
    hi: { label: "निवास / अधिवास प्रमाण पत्र (Domicile)", description: "राज्य/तहसील द्वारा जारी निवास प्रमाण पत्र" },
    mr: { label: "रहिवासी / अधिवास प्रमाणपत्र (Domicile)", description: "राज्य/तहसीलदार यांनी दिलेला रहिवासी दाखला" },
  },
  birth_certificate: {
    hi: { label: "जन्म प्रमाण पत्र / आयु प्रमाण", description: "नगर निगम / ग्राम पंचायत जन्म पंजीकरण प्रमाण" },
    mr: { label: "जन्म प्रमाणपत्र / वयाचा दाखला", description: "नगरपालिका / ग्रामपंचायतीचा जन्म नोंदणी दाखला" },
  },
  utility_bill: {
    hi: { label: "बिजली / पानी / गैस बिल", description: "पते के प्रमाण हेतु हालिया उपयोगिता बिल" },
    mr: { label: "वीज / पाणी / गॅस बिल", description: "पत्त्याच्या पुराव्यासाठी अलीकडील घरगुती बिल" },
  },
  passport_photo: {
    hi: { label: "पासपोर्ट साइज फोटो", description: "आवेदक का हालिया रंगीन पासपोर्ट फोटो" },
    mr: { label: "पासपोर्ट आकाराचे छायाचित्र", description: "अर्जदाराचा अलीकडील रंगीत पासपोर्ट फोटो" },
  },
  caste_certificate: {
    hi: { label: "जाति प्रमाण पत्र (SC/ST/OBC)", description: "सक्षम अधिकारी द्वारा जारी SC/ST/OBC प्रमाण पत्र" },
    mr: { label: "जात प्रमाणपत्र (SC/ST/OBC)", description: "सक्षम अधिकाऱ्यांनी दिलेला जातीचा दाखला" },
  },
  income_certificate: {
    hi: { label: "वार्षिक पारिवारिक आय प्रमाण पत्र", description: "तहसीलदार/राजस्व विभाग द्वारा जारी आय प्रमाण पत्र" },
    mr: { label: "वार्षिक कौटुंबिक उत्पन्नाचा दाखला", description: "तहसीलदार/महसूल विभागाचा वार्षिक उत्पन्न दाखला" },
  },
  bpl_card: {
    hi: { label: "BPL / अंत्योदय कार्ड", description: "गरीबी रेखा से नीचे (BPL) / अंत्योदय अन्न कार्ड" },
    mr: { label: "BPL / अंत्योदय कार्ड", description: "दारिद्र्यरेषेखालील (BPL) / अंत्योदय अन्न कार्ड" },
  },
  ews_certificate: {
    hi: { label: "EWS (आर्थिक रूप से कमजोर वर्ग) प्रमाण पत्र", description: "EWS श्रेणी के लिए आय व संपत्ति प्रमाण पत्र" },
    mr: { label: "EWS (आर्थिकदृष्ट्या दुर्बल घटक) प्रमाणपत्र", description: "EWS प्रवर्गासाठी उत्पन्न व मालमत्ता प्रमाणपत्र" },
  },
  minority_certificate: {
    hi: { label: "अल्पसंख्यक समुदाय प्रमाण पत्र", description: "अधिसूचित अल्पसंख्यक समुदाय का प्रमाण / स्व-घोषणा" },
    mr: { label: "अल्पसंख्याक समुदाय प्रमाणपत्र", description: "अधिसूचित अल्पसंख्याक समुदायाचा दाखला" },
  },
  ration_card: {
    hi: { label: "राशन कार्ड", description: "राज्य खाद्य एवं नागरिक आपूर्ति परिवार राशन कार्ड" },
    mr: { label: "रेशन कार्ड (शिधापत्रिका)", description: "राज्य अन्न व नागरी पुरवठा विभागाची शिधापत्रिका" },
  },
  samagra_id: {
    hi: { label: "समग्र आईडी / परिवार आईडी", description: "मध्य प्रदेश समग्र या राज्य परिवार पोर्टल आईडी" },
    mr: { label: "समग्र आयडी / परिवार आयडी", description: "राज्य कुटुंब पोर्टल ओळख क्रमांक" },
  },
  jan_aadhaar: {
    hi: { label: "जन आधार / परिवार पहचान पत्र (PPP)", description: "राजस्थान जन आधार या राज्य परिवार पहचान आईडी" },
    mr: { label: "जन आधार / फॅमिली आयडी (PPP)", description: "राज्य कुटुंब ओळख कार्ड" },
  },
  marriage_certificate: {
    hi: { label: "विवाह पंजीकरण प्रमाण पत्र", description: "आधिकारिक विवाह पंजीकरण प्रमाण पत्र" },
    mr: { label: "विवाह नोंदणी प्रमाणपत्र", description: "अधिकृत विवाह नोंदणी दाखला" },
  },
  death_certificate: {
    hi: { label: "मृत्यु प्रमाण पत्र", description: "विधवा, अनाथ या अनुग्रह सहायता योजनाओं हेतु आवश्यक" },
    mr: { label: "मृत्यू प्रमाणपत्र", description: "विधवा, अनाथ किंवा अनुग्रह सहाय्य योजनांसाठी आवश्यक" },
  },
  bank_passbook: {
    hi: { label: "बैंक पासबुक / खाता विवरण / रद्द चेक", description: "DBT लाभ हेतु आधार-लिंक्ड बैंक खाता व IFSC विवरण" },
    mr: { label: "बँक पासबुक / खाते तपशील / रद्द धनादेश", description: "DBT साठी आधार-संलग्न बँक खाते व IFSC तपशील" },
  },
  marksheet_education: {
    hi: { label: "शैक्षणिक अंकसूची और प्रमाण पत्र", description: "10वीं, 12वीं, ITI, डिप्लोमा या डिग्री मार्कशीट" },
    mr: { label: "शैक्षणिक गुणपत्रक आणि प्रमाणपत्रे", description: "१०वी, १२वी, ITI, पदविका किंवा पदवी गुणपत्रिका" },
  },
  bonafide_student_id: {
    hi: { label: "बोनाफाइड छात्र प्रमाण पत्र / कॉलेज आईडी", description: "वर्तमान स्कूल/कॉलेज में नामांकन का प्रमाण" },
    mr: { label: "बोनाफाइड विद्यार्थी दाखला / महाविद्यालय ओळखपत्र", description: "सध्याच्या शाळा/महाविद्यालयात प्रवेशाचा पुरावा" },
  },
  fee_receipt: {
    hi: { label: "शुल्क रसीद / प्रवेश पत्र", description: "आधिकारिक प्रवेश पत्र या फीस भुगतान रसीद" },
    mr: { label: "शुल्क पावती / प्रवेश पत्र", description: "अधिकृत प्रवेश पत्र किंवा फी भरल्याची पावती" },
  },
  land_record: {
    hi: { label: "भूमि स्वामित्व अभिलेख (खसरा / खतौनी / 7/12)", description: "राजस्व भूमि अभिलेख, जमाबंदी या पट्टा दस्तावेज़" },
    mr: { label: "जमीन मालकी उतारा (७/१२ / ८-अ / खसरा)", description: "महसूल जमीन अभिलेख किंवा पट्टा कागदपत्रे" },
  },
  farmer_id: {
    hi: { label: "किसान पंजीकरण / किसान क्रेडिट कार्ड (KCC)", description: "राज्य किसान आईडी या KCC पासबुक" },
    mr: { label: "शेतकरी नोंदणी / किसान क्रेडिट कार्ड (KCC)", description: "शेतकरी ओळख क्रमांक किंवा KCC पासबुक" },
  },
  labour_eshram_card: {
    hi: { label: "ई-श्रम / श्रमिक / BOCW कामगार कार्ड", description: "असंगठित या निर्माण श्रमिक पंजीकरण कार्ड" },
    mr: { label: "ई-श्रम / कामगार / BOCW नोंदणी कार्ड", description: "असंघटित किंवा बांधकाम कामगार नोंदणी कार्ड" },
  },
  msme_udyam: {
    hi: { label: "MSME / उद्यम पंजीकरण और प्रोजेक्ट रिपोर्ट", description: "व्यापार ऋण हेतु उद्यम प्रमाण पत्र, GSTIN या योजना रिपोर्ट" },
    mr: { label: "MSME / उद्यम नोंदणी आणि प्रकल्प अहवाल", description: "व्यवसाय कर्जासाठी उद्यम प्रमाणपत्र, GSTIN किंवा प्रकल्प अहवाल" },
  },
  udid_disability: {
    hi: { label: "UDID कार्ड / दिव्यांगता प्रमाण पत्र", description: "चिकित्सा बोर्ड द्वारा जारी दिव्यांगता प्रतिशत प्रमाण पत्र" },
    mr: { label: "UDID कार्ड / दिव्यांग प्रमाणपत्र", description: "वैद्यकीय मंडळाने दिलेले दिव्यांगत्व टक्केवारी प्रमाणपत्र" },
  },
  medical_certificate: {
    hi: { label: "चिकित्सा / अस्पताल रिपोर्ट और पर्ची", description: "डॉक्टर की जांच रिपोर्ट, डिस्चार्ज समरी या मातृत्व कार्ड" },
    mr: { label: "वैद्यकीय / रुग्णालय अहवाल आणि प्रिस्क्रिप्शन", description: "डॉक्टरांचे निदान, डिस्चार्ज समरी किंवा गर्भधारणा कार्ड" },
  },
  mobile_email: {
    hi: { label: "सक्रिय मोबाइल नंबर और ईमेल आईडी", description: "पोर्टल पंजीकरण और OTP सत्यापन हेतु मोबाइल नंबर" },
    mr: { label: "सक्रिय मोबाईल क्रमांक आणि ईमेल आयडी", description: "पोर्टल नोंदणी व OTP पडताळणीसाठी मोबाईल क्रमांक" },
  },
  self_declaration: {
    hi: { label: "स्व-घोषणा पत्र / शपथ पत्र (Affidavit)", description: "जहां आवश्यक हो वहां हस्ताक्षरित घोषणा या शपथ पत्र" },
    mr: { label: "स्वयं-घोषणापत्र / प्रतिज्ञापत्र (Affidavit)", description: "आवश्यकतेनुसार स्वाक्षरी केलेले हमीपत्र किंवा प्रतिज्ञापत्र" },
  },
};

function lookup(map: Record<string, LangPair>, raw: string, lang: AppLanguage): string {
  if (lang === "en") return raw;
  const hit = map[raw];
  return hit ? hit[lang] : raw;
}

export function tCategory(raw: string, lang: AppLanguage): string {
  return lookup(CATEGORY_MAP, raw, lang);
}

export function tState(raw: string, lang: AppLanguage): string {
  return lookup(STATE_MAP, raw, lang);
}

export function tLevel(raw: string, lang: AppLanguage): string {
  return lookup(LEVEL_MAP, raw, lang);
}

export function tMode(raw: string, lang: AppLanguage): string {
  return lookup(MODE_MAP, raw, lang);
}

export function tBenefit(raw: string, lang: AppLanguage): string {
  return lookup(BENEFIT_MAP, raw, lang);
}

export function tOccupation(raw: string, lang: AppLanguage): string {
  return lookup(OCCUPATION_MAP, raw, lang);
}

export function tGender(raw: string, lang: AppLanguage): string {
  return lookup(GENDER_MAP, raw.toLowerCase(), lang) || raw;
}

export function tResidence(raw: string, lang: AppLanguage): string {
  return lookup(RESIDENCE_MAP, raw.toLowerCase(), lang) || raw;
}

export function tCaste(raw: string, lang: AppLanguage): string {
  return lookup(CASTE_MAP, raw, lang);
}

export function tDocCategory(raw: string, lang: AppLanguage): string {
  return lookup(DOC_CATEGORY_MAP, raw, lang);
}

export function tCanonicalDoc(
  docKey: string,
  fallbackLabel: string,
  fallbackDesc: string,
  lang: AppLanguage
): { label: string; description: string } {
  if (lang === "en") return { label: fallbackLabel, description: fallbackDesc };
  const hit = CANONICAL_DOC_MAP[docKey];
  return hit ? hit[lang] : { label: fallbackLabel, description: fallbackDesc };
}
