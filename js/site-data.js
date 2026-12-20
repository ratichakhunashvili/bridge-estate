/* Bridge Estate — the one shared record for contact and project facts.
   Static HTML fallbacks must equal these values (site-tools/qa/check_data.py compares them).
   Project facts and the source line are approved wording (20 Dec 2026). Commercial terms stay
   inside the films only: never add them to this record, the page text or any metadata. */

window.BE_DATA = {
  /* The one site address. Canonical, hreflang, og:url, absolute OG/Twitter images, the 404
     base, sitemap.xml and robots.txt are written from it: change this line, then run
     python site-tools/set_site_url.py (README, "Site address"). */
  siteUrl: "https://ratichakhunashvili.github.io/bridge-estate/",

  /* "whatsapp" now; "api" later (submitEnquiry() in main.js). */
  delivery: "whatsapp",

  contact: {
    phoneDisplay: "+995 501 500 020",
    phoneE164: "+995501500020",
    tel: "tel:+995501500020",
    whatsapp: "https://wa.me/995501500020",
    whatsappReachabilityConfirmed: false
  },

  project: {
    id: "nutsubidze-lisi",
    sourceDate: "2026-12",
    verified: "2026-12-20",
    facts: {
      ka: [
        "ორი საცხოვრებელი კორპუსი",
        "3 300 მ² ფართობის გამწვანებული და დაცული ეზო",
        "B ბლოკის ჩაბარება 2028 წლის 31 დეკემბრამდე იგეგმება.",
        "A ბლოკის ჩაბარება 2030 წლის 31 დეკემბრამდე იგეგმება."
      ],
      en: [
        "Two residential buildings",
        "A 3,300 m² landscaped, secure courtyard",
        "Block B is scheduled for handover by 31 December 2028.",
        "Block A is scheduled for handover by 31 December 2030."
      ]
    },
    source: {
      ka: "ინფორმაცია ეყრდნობა 2026 წლის დეკემბერში გადაღებულ ვიდეოს. ვიდეოში გამოყენებულია არქიტექტურული ვიზუალიზაციები. მითითებული ფასები და პირობები გადაღების დროს მოქმედებდა. მიმდინარე პირობების გასაგებად დაგვიკავშირდი.",
      en: "Project details are from the December 2026 film. It includes architectural visualizations. Prices and terms reflect the date of filming. Ask us for the latest details."
    },
    films: {
      ka: {
        master: "v09/Bridge-Estate-Lisi-v09-KA.mp4",
        src1080: "assets/video/lisi-ka-1080.mp4",
        src720: "assets/video/lisi-ka-720.mp4",
        poster: "assets/img/poster-ka-720.jpg",
        frames: 1435,
        seconds: 47.88,
        label: "0:48"
      },
      en: {
        master: "en-v02/Bridge-Estate-Lisi-EN-v02.mp4",
        src1080: "assets/video/lisi-en-1080.mp4",
        src720: "assets/video/lisi-en-720.mp4",
        poster: "assets/img/poster-en-720.jpg",
        frames: 1472,
        seconds: 49.12,
        label: "0:49"
      }
    }
  }
};
