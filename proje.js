const state = {
  articles: [],
  activeCategory: "Tümü",
  query: "",
  sort: "latest",
};

const elements = {
  todayText: document.querySelector("#todayText"),
  searchInput: document.querySelector("#searchInput"),
  sortSelect: document.querySelector("#sortSelect"),
  categoryStrip: document.querySelector("#categoryStrip"),
  featuredArticle: document.querySelector("#featuredArticle"),
  latestList: document.querySelector("#latestList"),
  newsGrid: document.querySelector("#newsGrid"),
  emptyState: document.querySelector("#emptyState"),
  resultTitle: document.querySelector("#resultTitle"),
  dialog: document.querySelector("#articleDialog"),
  dialogContent: document.querySelector("#dialogContent"),
  dialogClose: document.querySelector(".dialog-close"),
};

const formatDate = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const formatDateTime = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

document.addEventListener("DOMContentLoaded", init);

async function init() {
  elements.todayText.textContent = formatDate.format(new Date());
  bindEvents();

  try {
    const response = await fetch("assets/news.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Haber verisi yüklenemedi.");
    const payload = await response.json();
    state.articles = normalizeArticles(payload.news || payload);
    render();
  } catch (error) {
    elements.featuredArticle.innerHTML = `
      <div class="featured-content">
        <span class="kicker">Veri hatası</span>
        <h1>Haber dosyası okunamadı</h1>
        <p>Yerel JSON dosyasını okumak için siteyi küçük bir web sunucusu üzerinden çalıştırın.</p>
      </div>
    `;
    console.error(error);
  }
}

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value.trim().toLocaleLowerCase("tr-TR");
    render();
  });

  elements.sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    render();
  });

  elements.categoryStrip.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    state.activeCategory = button.dataset.category;
    render();
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-article]");
    if (!trigger) return;
    event.preventDefault();
    openArticle(trigger.dataset.openArticle);
  });

  elements.dialogClose.addEventListener("click", () => elements.dialog.close());
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });
}

function normalizeArticles(articles) {
  return articles
    .map((article, index) => ({
      id: article.id || `haber-${index + 1}`,
      title: article.title || "Başlıksız haber",
      summary: article.summary || "",
      category: article.category || "Genel",
      author: article.author || "Haber Merkezi",
      city: article.city || "Türkiye",
      publishedAt: article.publishedAt || new Date().toISOString(),
      readingMinutes: Number(article.readingMinutes || 2),
      views: Number(article.views || 0),
      highlighted: Boolean(article.highlighted),
      imageUrl: article.imageUrl || "",
      imagePosition: article.imagePosition || "center",
      imageAlt: article.imageAlt || article.title || "Haber görseli",
      tags: Array.isArray(article.tags) ? article.tags : [],
      body: Array.isArray(article.body) ? article.body : [article.summary || ""],
    }))
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}

function render() {
  const filtered = getFilteredArticles();
  renderCategories();
  renderFeatured(filtered);
  renderLatest();
  renderGrid(filtered);
  elements.emptyState.hidden = filtered.length > 0;
  elements.resultTitle.textContent =
    state.activeCategory === "Tümü" ? "Tüm haberler" : `${state.activeCategory} haberleri`;
}

function getFilteredArticles() {
  const query = state.query;
  const filtered = state.articles.filter((article) => {
    const matchesCategory = state.activeCategory === "Tümü" || article.category === state.activeCategory;
    const searchable = [
      article.title,
      article.summary,
      article.category,
      article.author,
      article.city,
      ...article.tags,
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR");

    return matchesCategory && (!query || searchable.includes(query));
  });

  return filtered.sort((a, b) => {
    if (state.sort === "popular") return b.views - a.views;
    if (state.sort === "short") return a.readingMinutes - b.readingMinutes;
    return new Date(b.publishedAt) - new Date(a.publishedAt);
  });
}

function renderCategories() {
  const categories = ["Tümü", ...new Set(state.articles.map((article) => article.category))];
  elements.categoryStrip.innerHTML = categories
    .map((category) => {
      const count = category === "Tümü"
        ? state.articles.length
        : state.articles.filter((article) => article.category === category).length;

      return `
        <button class="category-btn" type="button" data-category="${escapeHtml(category)}"
          aria-pressed="${state.activeCategory === category}">
          <span>${escapeHtml(category)}</span>
          <span class="category-count">${count}</span>
        </button>
      `;
    })
    .join("");
}

function renderFeatured(articles) {
  const featured = articles.find((article) => article.highlighted) || articles[0];
  if (!featured) {
    elements.featuredArticle.innerHTML = "";
    return;
  }

  elements.featuredArticle.innerHTML = `
    <div class="featured-media">
      ${renderImage(featured)}
    </div>
    <div class="featured-content">
      <div class="featured-copy">
        <span class="kicker">${escapeHtml(featured.category)}</span>
        <h1>${escapeHtml(featured.title)}</h1>
        <p>${escapeHtml(featured.summary)}</p>
        ${renderMeta(featured)}
        <button class="read-button" type="button" data-open-article="${escapeHtml(featured.id)}">Haberi oku</button>
      </div>
    </div>
  `;
}

function renderLatest() {
  const latest = [...state.articles]
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 5);

  elements.latestList.innerHTML = latest
    .map(
      (article) => `
        <a href="#" class="latest-item" data-open-article="${escapeHtml(article.id)}">
          <strong>${escapeHtml(article.title)}</strong>
          <span>${escapeHtml(article.city)} • ${formatDateTime.format(new Date(article.publishedAt))}</span>
        </a>
      `,
    )
    .join("");
}

function renderGrid(articles) {
  elements.newsGrid.innerHTML = articles
    .map(
      (article) => `
        <article class="news-card">
          <div class="card-media">${renderImage(article)}</div>
          <div class="card-body">
            <span class="kicker">${escapeHtml(article.category)}</span>
            <h3>${escapeHtml(article.title)}</h3>
            <p>${escapeHtml(article.summary)}</p>
            ${renderMeta(article)}
            <div class="card-footer">
              <span>${article.views.toLocaleString("tr-TR")} okunma</span>
              <button class="link-button" type="button" data-open-article="${escapeHtml(article.id)}">Oku</button>
            </div>
          </div>
        </article>
      `,
    )
    .join("");
}

function openArticle(id) {
  const article = state.articles.find((item) => item.id === id);
  if (!article) return;

  elements.dialogContent.innerHTML = `
    <div class="dialog-media">${renderImage(article)}</div>
    <div class="dialog-body">
      <span class="kicker">${escapeHtml(article.category)}</span>
      <h2>${escapeHtml(article.title)}</h2>
      ${renderMeta(article)}
      ${renderArticleBody(article.body)}
      <div class="tag-list">
        ${article.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}
      </div>
    </div>
  `;

  elements.dialog.showModal();
}

function renderMeta(article) {
  return `
    <div class="meta-row">
      <span>${escapeHtml(article.city)}</span>
      <span>${formatDateTime.format(new Date(article.publishedAt))}</span>
      <span>${article.readingMinutes} dk okuma</span>
      <span>${escapeHtml(article.author)}</span>
    </div>
  `;
}

function renderImage(article) {
  if (!article.imageUrl) return "";
  return `<img src="${escapeHtml(article.imageUrl)}" alt="${escapeHtml(article.imageAlt)}" loading="lazy" style="object-position: ${escapeHtml(article.imagePosition)};" />`;
}

function renderArticleBody(body) {
  return body
    .map((paragraph) => {
      const text = String(paragraph).trim();
      const isQuote = text.startsWith('"') && text.endsWith('"');
      const isSubheading = text.length < 90 && !/[.!?"]$/.test(text);

      if (isQuote) return `<blockquote>${escapeHtml(text)}</blockquote>`;
      if (isSubheading) return `<h3 class="article-subtitle">${escapeHtml(text)}</h3>`;
      return `<p>${escapeHtml(text)}</p>`;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
