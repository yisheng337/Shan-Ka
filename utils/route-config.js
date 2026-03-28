const ROUTES = Object.freeze({
  boot: "pages/boot/index",
  invite: "pages/invite/index",
  dashboard: "pages/dashboard/dashboard",
  home: "pages/home/home",
  stats: "pages/stats/stats",
  settings: "pages/settings/settings",
  privacy: "pages/privacy/index",
  agreement: "pages/agreement/index"
});

const PUBLIC_ROUTES = Object.freeze({
  [ROUTES.boot]: true,
  [ROUTES.invite]: true,
  [ROUTES.privacy]: true,
  [ROUTES.agreement]: true
});

const TAB_ROUTES = Object.freeze({
  [ROUTES.dashboard]: true,
  [ROUTES.home]: true,
  [ROUTES.stats]: true,
  [ROUTES.settings]: true
});

function toPageUrl(route) {
  return `/${String(route || "").replace(/^\/+/, "")}`;
}

module.exports = {
  ROUTES,
  PUBLIC_ROUTES,
  TAB_ROUTES,
  toPageUrl
};
