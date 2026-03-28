const { guardRouteAccess } = require("./invite-access");

function runGuarded(route, page, handler, args) {
  if (typeof handler !== "function") {
    return undefined;
  }

  return guardRouteAccess(route).then((blocked) => {
    if (blocked) {
      return undefined;
    }

    return handler.apply(page, args || []);
  });
}

function createGuardedPage(route, definition) {
  const source = definition && typeof definition === "object" ? definition : {};
  const originalOnLoad = source.onLoad;
  const originalOnShow = source.onShow;
  const guardedDefinition = Object.assign({}, source);

  if (typeof originalOnLoad === "function") {
    guardedDefinition.onLoad = function onLoad() {
      return runGuarded(route, this, originalOnLoad, arguments);
    };
  }

  if (typeof originalOnShow === "function") {
    guardedDefinition.onShow = function onShow() {
      return runGuarded(route, this, originalOnShow, arguments);
    };
  }

  Page(guardedDefinition);
}

module.exports = {
  createGuardedPage
};
