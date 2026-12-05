/* ==========================================================================
   今日要聞／七區日報 — Mega Menu & Client-Side Search (Hallmark Newsprint)
   ========================================================================== */

(function () {
  "use strict";

  const rootPrefix = (document.body && document.body.getAttribute("data-root")) || "";

  // 1. Mega Menu Toggle (click, Escape, outside click)
  const megaTrigger = document.querySelector("[data-mega-trigger]");
  const megaPanel = document.getElementById("mega-menu-panel");

  function setMegaOpen(open) {
    if (!megaTrigger || !megaPanel) return;
    megaTrigger.setAttribute("aria-expanded", open ? "true" : "false");
    megaPanel.hidden = !open;
  }

  if (megaTrigger && megaPanel) {
    megaTrigger.addEventListener("click", function (e) {
      e.stopPropagation();
      const isOpen = megaTrigger.getAttribute("aria-expanded") === "true";
      setMegaOpen(!isOpen);
    });

    document.addEventListener("click", function (e) {
      if (megaPanel.hidden) return;
      if (!megaPanel.contains(e.target) && !megaTrigger.contains(e.target)) {
        setMegaOpen(false);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !megaPanel.hidden) {
        setMegaOpen(false);
        megaTrigger.focus();
      }
    });
  }

  // 2. Header Client-Side Search across the local 2026-12-03 edition
  const searchForm = document.querySelector("[data-search-form]");
  const searchInput = document.querySelector("[data-search-input]");
  const searchResults = document.querySelector("[data-search-results]");
  const editionIndex = Array.isArray(window.EDITION_SEARCH_INDEX)
    ? window.EDITION_SEARCH_INDEX
    : [];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function closeSearch() {
    if (searchResults) searchResults.hidden = true;
  }

  function runSearch(query) {
    if (!searchResults) return;
    const q = query.trim().toLowerCase();
    if (!q) {
      closeSearch();
      return;
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const matches = editionIndex.filter(function (item) {
      const hay = (
        item.title +
        " " +
        (item.origTitle || "") +
        " " +
        item.body +
        " " +
        item.source +
        " " +
        item.catLabel +
        " " +
        item.tags.join(" ")
      ).toLowerCase();
      return terms.every(function (t) {
        return hay.indexOf(t) !== -1;
      });
    });

    let html =
      '<div class="search-results-header">' +
      "<span>搜尋「" +
      escapeHtml(query.trim()) +
      "」：" +
      matches.length +
      " 則</span>" +
      '<button type="button" class="search-close-btn" data-search-close>關閉</button>' +
      "</div>";

    if (matches.length === 0) {
      html +=
        '<p class="search-result-empty">本刊未找到相符報道。可嘗試搜尋地區、機構、球會或人物名稱。</p>';
    } else {
      html += '<ul class="search-results-list">';
      matches.slice(0, 12).forEach(function (item) {
        const badgeClass =
          item.cat === "feature" ? "cat-badge--feature" : "cat-badge--brief";
        html +=
          '<li class="search-result-item">' +
          '<a class="search-result-link" href="' +
          rootPrefix +
          "articles/" +
          encodeURIComponent(item.slug) +
          '.html">' +
          '<div class="search-result-meta">' +
          '<span class="cat-badge ' +
          badgeClass +
          '">' +
          escapeHtml(item.catLabel) +
          "</span>" +
          '<span class="tag-chip tag-chip--zone">' +
          escapeHtml(item.zoneName) +
          "</span>" +
          "</div>" +
          '<p class="search-result-title">' +
          escapeHtml(item.title) +
          "</p>" +
          "</a>" +
          "</li>";
      });
      html += "</ul>";
    }

    searchResults.innerHTML = html;
    searchResults.hidden = false;

    const closeBtn = searchResults.querySelector("[data-search-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeSearch();
        if (searchInput) searchInput.focus();
      });
    }
  }

  if (searchForm && searchInput && searchResults) {
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      runSearch(searchInput.value);
    });

    searchInput.addEventListener("input", function () {
      if (searchInput.value.trim().length >= 1) {
        runSearch(searchInput.value);
      } else {
        closeSearch();
      }
    });

    document.addEventListener("click", function (e) {
      if (searchResults.hidden) return;
      if (!searchForm.contains(e.target) && !searchResults.contains(e.target)) {
        closeSearch();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !searchResults.hidden) {
        closeSearch();
      }
    });
  }
})();
