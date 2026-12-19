/* sinokai-guide-widget.js
 * A small floating chat widget that talks to the backend's
 * /api/guide-chat/ endpoint. Set window.SINOKAI_GUIDE_API below (or via
 * a <meta> tag) to the backend's deployed URL — frontend and backend are
 * separate Render services, so this is never a relative path in
 * production.
 */
(function () {
  var API_BASE =
    window.SINOKAI_GUIDE_API ||
    document.querySelector('meta[name="sinokai-guide-api"]')?.content ||
    "http://localhost:8001";

  var SESSION_KEY = "sinokai_guide_session_id";

  function getSessionId() {
    var id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  }

  function buildUI() {
    var launcher = document.createElement("button");
    launcher.id = "sk-guide-launcher";
    launcher.setAttribute("aria-label", "Open Sinokai guide chat");
    launcher.innerHTML = '<img src="navy-geometric-k-emblem.png" alt="" />';

    var panel = document.createElement("div");
    panel.id = "sk-guide-panel";
    panel.innerHTML =
      '<div id="sk-guide-header"><span id="sk-guide-header-title">Sinokai Guide</span><button id="sk-guide-minimize" aria-label="Minimize chat" title="Minimize">\u2014</button><button id="sk-guide-maximize" aria-label="Maximize chat" title="Maximize">\u25a1</button></div>' +
      '<div id="sk-guide-log"></div>' +
      '<form id="sk-guide-form"><input id="sk-guide-input" type="text" placeholder="Ask about Sinokai..." autocomplete="off" />' +
      '<button type="submit">Send</button></form>';

    document.body.appendChild(launcher);
    document.body.appendChild(panel);
    return { launcher: launcher, panel: panel };
  }

  function addMessage(log, text, who) {
    var div = document.createElement("div");
    div.className = "sk-msg " + who;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function addThinking(log) {
    var div = document.createElement("div");
    div.className = "sk-msg bot thinking";
    div.setAttribute("role", "status");
    div.setAttribute("aria-label", "Sinokai is thinking");
    div.innerHTML =
      '<span class="sk-thinking-dot"></span>' +
      '<span class="sk-thinking-dot"></span>' +
      '<span class="sk-thinking-dot"></span>';
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  async function sendQuery(query) {
    var res = await fetch(API_BASE + "/api/guide-chat/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: query, session_id: getSessionId() }),
    });
    if (!res.ok) throw new Error("guide API error " + res.status);
    return res.json();
  }

  function init() {
    var ui = buildUI();
    var log = ui.panel.querySelector("#sk-guide-log");
    var form = ui.panel.querySelector("#sk-guide-form");
    var input = ui.panel.querySelector("#sk-guide-input");
    var maximizeBtn = ui.panel.querySelector("#sk-guide-maximize");
    var minimizeBtn = ui.panel.querySelector("#sk-guide-minimize");
    var greeted = false;

    ui.launcher.addEventListener("click", function () {
      var opening = !ui.panel.classList.contains("is-open");
      ui.launcher.classList.remove("is-spinning");
      void ui.launcher.offsetWidth;
      ui.launcher.classList.add("is-spinning");
      ui.launcher.classList.toggle("is-open", opening);
      window.setTimeout(function () {
        ui.launcher.classList.remove("is-spinning");
      }, 650);
      if (!opening) {
        ui.panel.classList.remove("is-open");
        ui.panel.classList.remove("is-maximized");
        ui.launcher.classList.remove("is-open");
        return;
      }
      ui.panel.classList.add("is-open");
      if (opening) {
        ui.panel.classList.remove("is-restoring");
        input.focus();
        if (!greeted) {
          greeted = true;
          addMessage(log, "Hi! Ask me anything about Sinokai \u2014 our models, pricing, or how we build custom AI.", "bot");
        }
      }
    });
    minimizeBtn.addEventListener("click", function () {
      ui.panel.classList.remove("is-open");
      ui.panel.classList.remove("is-maximized");
      ui.launcher.classList.remove("is-open");
      maximizeBtn.setAttribute("aria-label", "Maximize chat");
      maximizeBtn.setAttribute("title", "Maximize");
    });
    maximizeBtn.addEventListener("click", function () {
      var maximized = ui.panel.classList.toggle("is-maximized");
      maximizeBtn.textContent = maximized ? "\u29c9" : "\u25a1";
      maximizeBtn.setAttribute("aria-label", maximized ? "Restore chat" : "Maximize chat");
      maximizeBtn.setAttribute("title", maximized ? "Restore" : "Maximize");
      ui.panel.setAttribute("aria-label", maximized ? "Maximized Sinokai Guide" : "Sinokai Guide");
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      addMessage(log, text, "user");
      input.value = "";
      var thinking = addThinking(log);
      input.disabled = true;
      form.querySelector("button").disabled = true;
      try {
        var result = await sendQuery(text);
        thinking.remove();
        addMessage(log, result.answer, "bot");
      } catch (err) {
        thinking.remove();
        addMessage(log, "Sorry, I couldn't reach the guide service just now.", "bot");
      }
      input.disabled = false;
      form.querySelector("button").disabled = false;
      input.focus();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
