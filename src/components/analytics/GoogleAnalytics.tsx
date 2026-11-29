import Script from "next/script";
import { GA_TRACKING_ID } from "@/lib/analytics";

export default function GoogleAnalytics() {
  if (!GA_TRACKING_ID) return null;

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            (function() {
              try {
                var isAdminRoute = window.location.pathname.indexOf('/admin') !== -1;
                var isAdminCookie = document.cookie.indexOf('padonde_admin_device=true') !== -1;
                var isInternalLS = false;
                try {
                  isInternalLS = window.localStorage.getItem('padonde_internal_user') === 'true';
                } catch (e) {}
                if (isAdminRoute || isAdminCookie || isInternalLS) {
                  window['ga-disable-${GA_TRACKING_ID}'] = true;
                  return;
                }
              } catch (e) {}
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${GA_TRACKING_ID}', {
                page_path: window.location.pathname,
              });
            })();
          `,
        }}
      />
    </>
  );
}
