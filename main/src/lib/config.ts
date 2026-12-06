const env = process.env;

export const config = {
  env: env.NODE_ENV || "development",
  jwtSecret: env.JWT_SECRET || "dev-only-change-me-please-use-a-long-random-secret-32+",
  jwtExpiresIn: env.JWT_EXPIRES_IN || "7d",
  cookieName: env.COOKIE_NAME || "cl_session",
  cookieDomain: env.COOKIE_DOMAIN || "",
  cookieSecure:
    env.COOKIE_SECURE === "true"
      ? true
      : env.COOKIE_SECURE === "false"
        ? false
        : env.NODE_ENV === "production",
  payuKey: env.PAYU_KEY || "",
  payuSalt: env.PAYU_SALT || "",
  payuMode: env.PAYU_MODE || "live",
  payuBaseUrl:
    (env.PAYU_MODE || "live") === "test"
      ? "https://test.payu.in/_payment"
      : "https://secure.payu.in/_payment",
  usdToInrRate: Number(env.USD_TO_INR_RATE || 85),
  appBaseUrl: (env.APP_BASE_URL || "").replace(/\/+$/, ""),
  interviewUrl: (env.INTERVIEW_APP_URL || "https://interview.careerloop.co.in").replace(/\/+$/, ""),
};
