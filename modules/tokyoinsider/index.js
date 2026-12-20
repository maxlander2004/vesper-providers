// Vesper port of the Vega "tokyoInsider" provider.
const BASE = "https://www.tokyoinsider.com";

async function fetchText(url) {
  const res = await fetchv2(url, {}, "GET", null);
  if (!res || !res.ok) throw new Error("HTTP " + (res ? res.status : 0));
  return res.body || "";
}

function parseDoc(html) {
  const parser = new DOMParser();
  return parser.parseFromString(html, "text/html");
}

globalThis.discoveryHome = async function () {
  try {
    const html = await fetchText(BASE + "/anime/");
    const doc = parseDoc(html);
    const items = [];
    doc.querySelectorAll("td.c_h2[width='40']").forEach(function (el) {
      const img = el.querySelector(".a_img");
      const a = el.querySelector("a");
      const title = a ? a.getAttribute("title") : "";
      const href = a ? a.getAttribute("href") : "";
      const image = img ? (img.getAttribute("src") || "").replace("small", "default") : "";
      if (title && href && image) {
        items.push({ title: title, href: BASE + href, image: image });
      }
    });
    return { sections: [{ title: "Popular Anime", items: items }] };
  } catch (e) {
    return { sections: [] };
  }
};

globalThis.discoveryFeed = async function (feedId, page) {
  page = page || 1;
  const start = page < 2 ? 0 : (page - 1) * 20;
  const filter = feedId || "anime/";
  const url = BASE + "/" + filter + "&start=" + start;
  try {
    const html = await fetchText(url);
    const doc = parseDoc(html);
    const items = [];
    doc.querySelectorAll("td.c_h2[width='40']").forEach(function (el) {
      const img = el.querySelector(".a_img");
      const a = el.querySelector("a");
      const title = a ? a.getAttribute("title") : "";
      const href = a ? a.getAttribute("href") : "";
      const image = img ? (img.getAttribute("src") || "").replace("small", "default") : "";
      if (title && href && image) {
        items.push({ title: title, href: BASE + href, image: image });
      }
    });
    return items;
  } catch (e) {
    return [];
  }
};

globalThis.searchResults = async function (query, page) {
  page = page || 0;
  const start = page < 1 ? 0 : page * 20;
  const url = BASE + "/anime/search?k=" + encodeURIComponent(query) + "&start=" + start;
  try {
    const html = await fetchText(url);
    const doc = parseDoc(html);
    const items = [];
    doc.querySelectorAll("td.c_h2[width='40']").forEach(function (el) {
      const img = el.querySelector(".a_img");
      const a = el.querySelector("a");
      const title = a ? a.getAttribute("title") : "";
      const href = a ? a.getAttribute("href") : "";
      const image = img ? (img.getAttribute("src") || "").replace("small", "default") : "";
      if (title && href && image) {
        items.push({ title: title, href: BASE + href, image: image });
      }
    });
    return items;
  } catch (e) {
    return [];
  }
};

globalThis.extractDetails = async function (href) {
  try {
    const html = await fetchText(href);
    const doc = parseDoc(html);
    const nodes = Array.from(doc.querySelectorAll(".c_h2, .c_h2b"));
    let title = "";
    for (let i = 0; i < nodes.length; i++) {
      const t = nodes[i].textContent || "";
      if (t.indexOf("Title(s):") !== -1) {
        title = t.replace("Title(s):", "").trim().split("\n")[0].trim();
        break;
      }
    }
    let synopsis = "";
    for (let i = 0; i < nodes.length; i++) {
      const t = nodes[i].textContent || "";
      if (t.indexOf("Summary:") !== -1) {
        synopsis = t.replace("Summary:", "").trim();
        break;
      }
    }
    const imgEl = doc.querySelector(".a_img");
    const image = imgEl ? (imgEl.getAttribute("src") || "") : "";
    return { title: title, description: synopsis, image: image, href: href };
  } catch (e) {
    return { title: "", description: "", image: "", href: href };
  }
};

globalThis.extractEpisodes = async function (href) {
  try {
    const html = await fetchText(href);
    const doc = parseDoc(html);
    const episodes = [];
    doc.querySelectorAll(".episode").forEach(function (el) {
      const a = el.querySelector("a");
      const link = a ? (a.getAttribute("href") || "") : "";
      let t = "";
      const em = a ? a.querySelector("em") : null;
      const st = a ? a.querySelector("strong") : null;
      if (em || st) {
        t = ((em ? em.textContent : "") + " " + (st ? st.textContent : "")).trim();
      }
      if (!t) {
        const dl = el.querySelector(".download-link");
        t = dl ? (dl.textContent || "").trim() : "";
      }
      const fullLink = link ? (link.indexOf("http") === 0 ? link : BASE + link) : "";
      if (fullLink && t) {
        episodes.push({ number: episodes.length + 1, title: t, href: fullLink });
      }
    });
    return episodes;
  } catch (e) {
    return [];
  }
};

globalThis.extractStreamUrl = async function (episodeHref, lang) {
  try {
    const html = await fetchText(episodeHref);
    const doc = parseDoc(html);
    const streams = [];
    const nodes = Array.from(doc.querySelectorAll(".c_h1, .c_h2"));
    nodes.forEach(function (el) {
      el.querySelectorAll("span").forEach(function (s) { s.remove(); });
      const a = el.querySelector("a");
      const title = a ? (a.textContent || "").trim() : "";
      const link = a ? (a.getAttribute("href") || "") : "";
      if (title && link.indexOf("media") !== -1) {
        const full = link.indexOf("http") === 0 ? link : BASE + link;
        streams.push({
          server: title,
          url: full,
          streamType: full.split(".").pop() || "mkv",
          quality: "auto",
        });
      }
    });
    return { servers: streams.map(function (s) {
      return { name: s.server, url: s.url, streamType: s.streamType, quality: s.quality };
    }) };
  } catch (e) {
    return { servers: [] };
  }
};
