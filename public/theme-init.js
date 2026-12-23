(() => {
  let choice;
  try { choice = localStorage.getItem("rinse-lane-theme"); } catch {}
  const preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = choice === "light" || choice === "dark" ? choice : preferred;
})();
