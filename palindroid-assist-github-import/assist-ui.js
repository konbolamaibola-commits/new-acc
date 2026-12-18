(() => {
  const form = document.querySelector("#chat-form");
  const input = document.querySelector("#chat-input");
  const suggestions = document.querySelector("#assist-suggestions");

  [
    document.querySelector("#new-conversation"),
    document.querySelector("#new-conversation-mobile")
  ].filter(Boolean).forEach((button) => {
    button.addEventListener("click", () => window.location.reload());
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!form || !input) return;
      input.value = button.dataset.prompt || "";
      if (suggestions) suggestions.hidden = true;
      form.requestSubmit();
    });
  });

  form?.addEventListener("submit", () => {
    if (suggestions) suggestions.hidden = true;
  }, true);
})();
