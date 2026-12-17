import Script from "next/script";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
const PRODUCTION_HOST = "www.kydmasong.net";

/** Google Analytics 4. Renders nothing unless this is a production build with a valid Measurement ID. */
export function GoogleAnalytics() {
  if (process.env.NEXT_PUBLIC_DEPLOY_CONTEXT !== "production" || !/^G-[A-Z0-9]+$/.test(GA_ID)) return null;

  return (
    <Script id="ga4" strategy="afterInteractive">
      {`(function(){
  // Real visits only: not *.netlify.app, and not pages framed by RespoTester.
  if (location.hostname !== '${PRODUCTION_HOST}' || window.self !== window.top) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){ window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', '${GA_ID}', {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });
})();`}
    </Script>
  );
}
