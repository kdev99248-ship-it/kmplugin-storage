import { fetch, Http, Html, Response, localStorage, console, sleep, Browser, Graphics, createBrowser } from "kmedia.compat.vbook";
import { storage, image, html as nativeHtml } from "kmedia";

function check(condition, message) { if (!condition) throw new Error(message); }
async function rejects(operation, code) {
  try { await operation(); } catch (error) { check(error.code === code, `Expected ${code}, got ${error.code}`); return; }
  throw new Error(`Expected ${code} rejection`);
}

export async function contract() {
  const doc = Html.parse('<main><a class="chapter" href="/c/1">  Chapter <b>One</b> </a><a href="/c/2">Two</a><i class="ad"><span class="ad-child">Advertisement</span></i></main>', "https://reader.example/book");
  const links = doc.select("main a");
  check(links.size() === 2 && links.get(10) === null, "Elements indexing");
  const link = links.first();
  check(link.text() === "Chapter One" && link.attr("abs:href") === "https://reader.example/c/1", "CSS or absolute URL");
  check(link.html().includes("<b>One</b>") && link.outerHtml().startsWith("<a "), "Inner/outer HTML");
  check(Html.selectXpath(doc, "//main/a[@class='chapter']").first().text() === "Chapter One", "XPath attribute predicate");
  check(doc.selectXpath("//a[position()=2]").first().text() === "Two", "XPath position");
  check(doc.select("main").first().selectXpath("./a").size() === 2, "Relative XPath");
  const ad = doc.select(".ad").first();
  ad.remove();
  check(doc.select(".ad").size() === 0 && !doc.text().includes("Advertisement"), "Removal must update the original tree");
  check(doc.select(".ad-child").size() === 0 && doc.selectXpath("//*[@class='ad-child']").size() === 0, "Removed descendants must not appear in CSS or XPath");
  const nativeDoc = nativeHtml.parse('<div class="ad"><a class="removed">Ads</a></div><a class="kept">Content</a>');
  nativeDoc.selectOne(".ad").remove();
  check(nativeDoc.selectOne(".removed") === null && nativeDoc.selectOne("a").text === "Content", "selectOne must skip detached descendants");
  check(nativeDoc.select("html").length === 1, "Document selection must retain the root element");
  await rejects(() => doc.selectXpath("count(//a)"), "invalid");
  await rejects(() => doc.selectXpath("//a/@href"), "invalid");
  await rejects(() => doc.selectXpath("//*[count(//*)>0]"), "invalid");
  await rejects(() => ad.selectXpath("."), "invalid");
  await rejects(() => doc.selectXpath("x".repeat(513)), "quota");
  const response = JSON.parse(Response.success([{ name: link.text() }], { page: 2 }));
  check(JSON.parse(Response.error("offline")).code === 1, "Error response envelope");
  return { html: link.text(), response };
}

export async function httpContract() {
  const response = await fetch("https://reader.example/books?old=yes", { queries: { q: "a b", tag: [1, 2], omit: null }, timeout: 750 });
  check(response.ok && response.text() === '{"answer":42}', "Fetch text/status");
  check(response.json().answer === 42 && atob(response.blob()) === response.text(), "Fetch JSON/blob");
  const html = await Http.get("https://reader.example/html").headers({ Referer: "https://reader.example/" }).timeout(1000).html();
  check(html.select("a").attr("abs:href") === "https://reader.example/final/chapter", "HTTP final URL must be the HTML base");
  await Http.post("https://reader.example/form").queries({ page: 2 }).body({ q: "a b", n: 3 }).string();
  await Http.post("https://reader.example/json").headers({ "Content-Type": "application/json" }).body({ value: 7 }).json();
  const bytes = await fetch("https://reader.example/binary", { responseType: "bytes" });
  check(bytes.body instanceof Uint8Array && bytes.blob() === "AP+A", "Binary bytes must survive without UTF-8 conversion");
  await rejects(() => fetch("https://forbidden.example/"), "host_not_allowed");
  return true;
}

export async function storageContract() {
  await storage.set("adapter-state", 17);
  await localStorage.setItem("token", 123);
  check(await localStorage.getItem("token") === "123", "Storage string conversion");
  await localStorage.setItem("other", "yes");
  await localStorage.removeItem("token");
  check(await localStorage.getItem("token") === null, "Remove storage key");
  await localStorage.clear();
  check(await localStorage.getItem("other") === null && await storage.get("adapter-state") === 17, "Clear must preserve adapter state");
  console.log("contract", { okay: true });
  await sleep(1);
  return true;
}

export async function browserContract() {
  await Browser.launch("https://reader.example/");
  await Browser.waitUrl("https://reader.example/*", 500);
  await Browser.waitElement("main", 500);
  check(await Browser.getVariable("state.token") === "ready", "Browser variable");
  await Browser.block(["*ads*"]);
  await Browser.setUserAgent("Contract/1");
  await Browser.overrideCookie("https://reader.example/", "sid=okay; Path=/");
  check((await Browser.cookies("https://reader.example/")).includes("sid=okay"), "Browser cookie");
  check((await Browser.document()).select("main").text() === "Ready", "Browser HTML adapter");
  await rejects(() => Browser.getVariable("state;evil()"), "invalid");
  await Browser.close();
  await Browser.close();
  await rejects(() => Browser.html(), "invalid");
  try {
    await Browser.withSession("https://reader.example/", async () => { throw new Error("callback failed"); });
  } catch (error) { check(error.message === "callback failed", "withSession must preserve the callback error"); }
  await rejects(() => Browser.html(), "invalid");
  await Browser.loadHtml("<main>Local</main>", "https://reader.example/");
  await Browser.close();
  await rejects(() => createBrowser(null).launch("https://reader.example/"), "unavailable");
  // Concurrent replacements/close must never leak an opened host session.
  let live = 0;
  const fake = createBrowser({ async open() {
    check(++live === 1, "Overlapping browser sessions");
    return { async close() { live--; } };
  } });
  await Promise.all([fake.launch("https://reader.example/1"), fake.launch("https://reader.example/2"), fake.close()]);
  check(live === 0, "Browser session leaked");
  return true;
}

export async function graphicsContract({ base64 }) {
  const source = await Graphics.createImage(base64);
  check(source.width === 2 && source.height === 1, "Image info");
  const canvas = Graphics.createCanvas(32, 16);
  canvas.drawImage(source, 1, 0, 1, 1, 0, 0, 16, 16);
  canvas.drawImage(source, 0, 0, 1, 1, 16, 0, 16, 16);
  const jpeg = await canvas.capture();
  const info = await image.info(`data:image/jpeg;base64,${jpeg}`);
  check(info.width === 32 && info.height === 16, "Canvas dimensions");
  await rejects(() => canvas.drawImage(source, 0, 0, -1, 1), "invalid");
  await rejects(() => Graphics.createCanvas(8192, 8192), "quota");
  await rejects(() => Graphics.createImage("not base64"), "invalid");
  // Repeated parts must reference one encoded source, not duplicate base64.
  const repeat = Graphics.createCanvas(2, 1);
  for (let i = 0; i < 128; i++) repeat.drawImage(source, 0, 0);
  await repeat.capture();
  return { jpeg };
}

export async function onToolbar() { return await contract(); }
