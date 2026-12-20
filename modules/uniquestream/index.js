// Vesper port of the Vega "uniquestream" provider.
// Source: https://github.com/Zenda-Cross/vega-providers (MIT-style, see LICENSE).
// Runtime: Android WebView, Contract V4. Network goes through fetchv2.

const BASE = "https://anime.uniquestream.net";

async function fetchJson(url) {
  const res = await fetchv2(url, { "Accept": "application/json" }, "GET", null);
  if (!res || !res.ok) throw new Error("HTTP " + (res ? res.status : 0));
  if (res.json) return res.json;
  try { return JSON.parse(res.body); } catch (e) { return null; }
}

function itemsFrom(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

globalThis.discoveryHome = async function () {
  try {
    const res = await fetchJson(BASE + "/api/v1/videos/new?page=1&limit=20&type=all");
    const data = itemsFrom(res);
    const items = data.map(function (item) {
      return {
        title: item.title || "",
        href: BASE + "/api/v1/series/" + item.content_id,
        image: item.image || "",
      };
    });
    return { sections: [{ title: "New", items: items }] };
  } catch (e) {
    return { sections: [] };
  }
};

globalThis.discoveryFeed = async function (feedId, page) {
  page = page || 1;
  const filter = feedId || "new";
  try {
    const res = await fetchJson(BASE + "/api/v1/videos/" + encodeURIComponent(filter) + "?page=" + page + "&limit=20&type=all");
    const data = itemsFrom(res);
    return data.map(function (item) {
      return {
        title: item.title || "",
        href: BASE + "/api/v1/series/" + item.content_id,
        image: item.image || "",
      };
    });
  } catch (e) {
    return [];
  }
};

globalThis.searchResults = async function (query, page) {
  page = (page || 0) + 1;
  if (page > 1) return [];
  try {
    const res = await fetchJson(BASE + "/api/v1/search?q=" + encodeURIComponent(query));
    const series = (res && res.series) || [];
    const movies = (res && res.movies) || [];
    const combined = series.concat(movies);
    return combined.map(function (item) {
      return {
        title: item.title || "",
        href: BASE + "/api/v1/series/" + item.content_id,
        image: item.image || "",
      };
    });
  } catch (e) {
    return [];
  }
};

globalThis.extractDetails = async function (href) {
  try {
    const res = await fetchJson(href);
    const series = (res && res.content_id) ? res : ((res && res.data) || res || {});
    let imageUrl = series.image || "";
    if (Array.isArray(series.images)) {
      const wide = series.images.find(function (img) { return img && img.type === "poster_wide"; });
      if (wide && wide.url) imageUrl = wide.url;
    }
    return {
      title: series.title || "",
      description: series.description || "",
      image: imageUrl,
      href: href,
    };
  } catch (e) {
    return { title: "", description: "", image: "", href: href };
  }
};

globalThis.extractEpisodes = async function (href) {
  try {
    const res = await fetchJson(href);
    const series = (res && res.content_id) ? res : ((res && res.data) || res || {});
    const seasons = Array.isArray(series.seasons) ? series.seasons : [];
    const seasonList = seasons.length > 0 ? seasons : [{ content_id: series.content_id, title: "Episodes", season_number: 1 }];
    const out = [];
    for (let s = 0; s < seasonList.length; s++) {
      const season = seasonList[s];
      const seasonId = season.content_id;
      let page = 1;
      let hasMore = true;
      while (hasMore) {
        const url = BASE + "/api/v1/season/" + seasonId + "/episodes?page=" + page + "&limit=20&order_by=asc";
        const data = await fetchJson(url);
        const list = Array.isArray(data) ? data : (data && data.data) || [];
        if (!list.length) { hasMore = false; break; }
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const epNum = item.episode_number || (out.length + 1);
          out.push({
            number: epNum,
            season: season.season_number || 1,
            title: item.title || ("Episode " + epNum),
            href: BASE + "/api/v1/episode/" + item.content_id + "/media/dash/ja-JP",
            image: item.image || "",
          });
        }
        if (list.length < 20) hasMore = false;
        page++;
      }
    }
    return out;
  } catch (e) {
    return [];
  }
};

globalThis.extractStreamUrl = async function (episodeHref, lang) {
  try {
    const res = await fetchJson(episodeHref);
    const data = res || {};
    const streams = [];
    const softSubs = (data.hls && Array.isArray(data.hls.subtitles))
      ? data.hls.subtitles.map(function (sub) {
          return { url: sub.url || sub.file || sub.link || "", language: sub.locale || "unknown" };
        }).filter(function (s) { return s.url; })
      : [];

    if (data.hls) {
      if (data.hls.playlist) {
        streams.push({
          server: "uniquestream (RAW - " + (data.hls.locale || "unknown") + ")",
          url: data.hls.playlist,
          type: "m3u8",
          subtitles: softSubs,
        });
      }
      if (Array.isArray(data.hls.hard_subs)) {
        data.hls.hard_subs.forEach(function (sub) {
          if (sub && sub.locale === "en-US" && sub.playlist) {
            streams.push({
              server: "uniquestream (Sub - " + sub.locale + ")",
              url: sub.playlist,
              type: "m3u8",
            });
          }
        });
      }
    }
    if (data.versions && data.versions.hls && Array.isArray(data.versions.hls)) {
      data.versions.hls.forEach(function (version) {
        if (version && version.playlist && version.locale === "en-US") {
          streams.push({
            server: "uniquestream (Dub - " + version.locale + ")",
            url: version.playlist,
            type: "m3u8",
          });
        }
      });
    }
    // fallback: add other hard_subs if only raw present
    if (streams.length === 1 && streams[0].server.indexOf("RAW") !== -1 && data.hls && Array.isArray(data.hls.hard_subs)) {
      data.hls.hard_subs.forEach(function (sub) {
        if (sub && sub.locale !== "en-US" && sub.playlist) {
          streams.push({
            server: "uniquestream (Sub - " + sub.locale + ")",
            url: sub.playlist,
            type: "m3u8",
          });
        }
      });
    }
    return { servers: streams.map(function (s) {
      return { name: s.server, url: s.url, streamType: s.type, subtitles: s.subtitles || [] };
    }) };
  } catch (e) {
    return { servers: [] };
  }
};
