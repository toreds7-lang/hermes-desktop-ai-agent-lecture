// offscreen.cjs: used only by smoke-gui.mjs. Gives each test its own app profile and
// keeps the test windows off the screen.
if (process.versions.electron && process.type === "browser") {
  setImmediate(() => {
    const { app } = require("electron");
    app.setPath("userData", process.env.SMOKE_PROFILE);
    app.commandLine.appendSwitch(
      "disable-features",
      "CalculateNativeWinOcclusion",
    );
    app.on("browser-window-created", (_event, window) => {
      window.setPosition(-4000, 100);
      window.setSkipTaskbar(true);
      window.webContents.setBackgroundThrottling(false);
    });
  });
}
