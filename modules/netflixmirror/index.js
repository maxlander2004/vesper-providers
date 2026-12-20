(function () {
  try {
    var url = "https://raw.githubusercontent.com/maxlander2004/vesper-player/feature/vesper-providers/provider-bundles/netflixmirror.js";
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, false);
    xhr.send(null);
    if (xhr.status < 200 || xhr.status >= 300) {
      throw new Error("HTTP " + xhr.status);
    }
    (0, eval)(xhr.responseText);
  } catch (e) {
    console.log("bundle load error: " + String((e && e.message) || e));
  }
})();