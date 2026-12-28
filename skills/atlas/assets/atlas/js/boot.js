const root = document.getElementById("root");
root.textContent = "Loading…";
addEventListener(
  "error",
  ({ target }) => {
    if (!(target instanceof HTMLScriptElement)) return;
    root.textContent = `The atlas needs ${target.src}, which didn't load.`;
    // Without this app.js still runs, and draws an empty map over the message.
    stop();
  },
  true,
);
