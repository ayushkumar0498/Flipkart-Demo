declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ADMIN_EMAIL?: string;
    LOCAL_ADMIN_PASSWORD?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
  }
}
interface ImportMeta {
  readonly env: { readonly DEV: boolean };
}
