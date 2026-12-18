// Run from the project root after npm run build.
import { readFileSync as read, writeFileSync as write } from "node:fs";
const text = (file) => read(file, "utf8");
const files = ["three", "@fontsource/inter"]
  .map((name) => text("node_modules/" + name + "/LICENSE"))
  .join("\n");
const html = text("dist/index.html")
  .replace(
    /<script type="module" crossorigin src="(.+?)"><\/script>/,
    (_, url) =>
      '<script type="module">' +
      text("dist/" + url).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="(.+?)">/,
    (_, url) =>
      "<style>" +
      text("dist/" + url).replace(
        /url\(\.\/(.+?)\)/g,
        (_, name) =>
          "url(data:font/" +
          name.split(".").pop() +
          ";base64," +
          read("dist/assets/" + name).toString("base64") +
          ")",
      ) +
      "</style>",
  );
write("AirPods-Max-Astra-6.3-Medium.html", html + "\n<!--\n" + files + "\n-->");
