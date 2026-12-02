(() => {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const key = "ai-freelance-theme";
  let selection;

  function read() {
    try {
      const value = localStorage.getItem(key);
      return ["light", "dark"].includes(value) ? value : null;
    } catch {
      return null;
    }
  }

  function apply() {
    document.documentElement.dataset.theme = selection || (media.matches ? "dark" : "light");
    window.dispatchEvent(new Event("themechange"));
  }

  selection = read();
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      selection = read();
      apply();
    }
  });

  window.toggleTheme = () => {
    selection = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(key, selection);
    } catch {
      // The current page can still use the explicit selection.
    }
    apply();
  };
})();
