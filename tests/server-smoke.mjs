import assert from "node:assert/strict";
import { spawn } from "node:child_process";

// Run after npm run build. No Supabase credentials or external writes are used.
// This checks production server output; it does not replace a browser UI test.
const port = process.env.SMOKE_TEST_PORT ?? "3031";
const base = `http://127.0.0.1:${port}`;
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    port,
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);

try {
  await new Promise((resolve, reject) => {
    let log = "";
    const timer = setTimeout(
      () => reject(new Error(`Server startup timed out: ${log}`)),
      15000,
    );
    const read = (chunk) => {
      log += chunk.toString();
      if (log.includes("Ready in")) {
        clearTimeout(timer);
        resolve();
      }
    };
    server.stdout.on("data", read);
    server.stderr.on("data", read);
    server.once("error", reject);
    server.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited (${code}): ${log}`));
    });
  });

  async function html(path) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    return response.text();
  }
  async function redirect(path) {
    const response = await fetch(base + path, { redirect: "manual" });
    return [response.status, response.headers.get("location")];
  }
  const includes = (page, texts, name) => {
    for (const text of texts) assert.ok(page.includes(text), `${name}: ${text}`);
  };

  // Home is the timetable: answers in the address are counted on the server.
  const answers = "from=KZ&to=SK&for=study&on=2027-09-01";
  const home = await html(`/?${answers}`);
  includes(home, ["Move to Europe on time", "Order your criminal record", "3 Jun", "You move to Slovakia"], "home");
  assert.ok(home.includes(`/timetable.ics?${answers.replaceAll("&", "&amp;")}`), "calendar link");
  assert.deepEqual(await redirect("/home?for=work"), [308, "/?for=work"]);

  // Every page has an address per language.
  const russian = await html(`/ru?${answers}`);
  includes(russian, ['<html lang="ru"', "Закажите справку о несудимости", 'hrefLang="es"'], "/ru");
  includes(await html("/es/deadlines"), ['<html lang="es"', "/es/deadlines"], "/es/deadlines");

  // Pages for search: listed passports can be found, the others only work.
  const plan = await html("/move/slovakia/study/kazakhstan");
  includes(plan, ["Studying in Slovakia: every paper and its date", 'content="index, follow"'], "plan");
  assert.ok((await html("/move/slovakia/study/andorra")).includes('content="noindex, follow"'));
  assert.deepEqual(await redirect("/move/estonia/work"), [308, "/countries/ee"]);
  const map = await html("/sitemap.xml");
  includes(map, ["/ru/move/slovakia/study/kazakhstan</loc>", "/deadlines</loc>"], "sitemap");

  // Files made from the answers.
  const calendar = await fetch(`${base}/timetable.ics?${answers}`);
  assert.match(calendar.headers.get("content-type"), /^text\/calendar/);
  assert.match(await calendar.text(), /^BEGIN:VCALENDAR[\s\S]*DTSTART;VALUE=DATE:20270603[\s\S]*END:VCALENDAR\s*$/);
  for (const size of ["", "&size=story"]) {
    const picture = await fetch(`${base}/api/timetable-image?${answers}${size}`);
    assert.equal(picture.headers.get("content-type"), "image/png");
    assert.ok((await picture.arrayBuffer()).byteLength > 20_000, `picture${size}`);
  }

  // Only what is stored needs an account.
  assert.deepEqual(await redirect("/my-route"), [307, "/auth?mode=signup&next=%2Fmy-route"]);

  // Universities for a profile → requirements → route.
  const params = new URLSearchParams({
    country: "SK",
    program: "Computer Science",
    degree: "bachelor",
    intake: "2027/28",
    citizenship: "IL",
    educationCountry: "SK",
    residenceStatus: "destination-residence",
    educationStatus: "final-year",
    gradeScale: "slovak-1-5",
  });
  params.append("lang", "en|C1|1|certificate|IELTS");
  params.append("lang", "sk|B1|1|none|");
  params.append("lang", "ru|native|0|none|");

  const results = await html(`/route/universities?${params}`);
  const links = [...results.matchAll(/<a[^>]+href="([^"]+)"[^>]*>See my requirements/g)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
  assert.ok(links.length >= 4, `${links.length} programmes`);
  const linked = new URL(links[0], base);
  assert.equal(linked.searchParams.get("flow"), "route");
  assert.equal(linked.searchParams.getAll("lang").length, 3);

  includes(await html(links[0]), ["Documents that apply to you", "Published entry conditions"], "requirements");
  const preview = await html(`/route/preview?${linked.searchParams}`);
  includes(preview, ["Complete language and entrance requirements", "Plan backwards from your move date"], "preview");
  assert.match(preview, /<a[^>]+href="\/route\/profile\?[^"]*lang=[^"]*"[^>]*>Edit my profile/);

  // A move date in the URL is rendered as dated residence steps on the server.
  assert.ok((await html(`/route/preview?${linked.searchParams}&move=2027-09-15`)).includes("By 17 Jun 2027"));

  const master = new URLSearchParams(params);
  master.set("degree", "master");
  includes(await html(`/route/universities?${master}`), ["No verified route matches this profile yet"], "master");
  includes(
    await html(`/route/preview?${master}&programId=uniza-fri-informatics-bsc-2027`),
    ["Choose a programme that is still open"],
    "master preview",
  );
  // A non-null match with canBuildRoute: false must not expose any Preview link
  // (hero or sidebar); it sends people to edit a profile that keeps their data.
  const blockedDetailParams = new URLSearchParams(master);
  blockedDetailParams.set("flow", "route");
  blockedDetailParams.set("programId", "uniza-fri-informatics-bsc-2027");
  const blockedDetail = await html(`/universities/b8b5a2e3a15148e5b4a1?${blockedDetailParams}`);
  assert.ok(blockedDetail.includes('content="noindex, nofollow"'));
  assert.ok(!blockedDetail.includes('href="/route/preview'));
  const editLinks = [...blockedDetail.matchAll(/<a[^>]+href="(\/route\/profile[^"]*)"[^>]*>Edit my profile/g)].map(
    (match) => new URL(match[1].replaceAll("&amp;", "&"), base),
  );
  assert.ok(editLinks.length > 0);
  for (const editLink of editLinks) {
    assert.equal(editLink.searchParams.get("degree"), "master");
    assert.equal(editLink.searchParams.get("citizenship"), "IL");
    assert.equal(editLink.searchParams.getAll("lang").length, 3);
  }

  // Opening UNIZA from an unverified field must point to its verified route.
  const medicineDetail = await html("/universities/b8b5a2e3a15148e5b4a1?country=SK&program=Medicine&flow=explore");
  // React separates the parts of a sentence with empty comments.
  includes(
    medicineDetail.replaceAll("<!-- -->", ""),
    ["Requirements for Medicine here are not verified yet.", "Build my Computer Science route", "Žilina"],
    "medicine",
  );
  assert.ok(!medicineDetail.includes("Location not specified"));

  // Work route: questionnaire without answers, full route with answers.
  const workForm = await html("/route/work?country=SK&citizenship=UA");
  assert.ok(workForm.includes("Build my work route"));
  assert.ok(workForm.includes('content="noindex, nofollow"'));
  const workParams = new URLSearchParams({
    country: "SK",
    citizenship: "UA",
    residenceStatus: "non-eu-passport-no-residence",
    offer: "yes",
    skGraduate: "no",
    blueCard: "unsure",
    shortage: "no",
  });
  const work = await html(`/route/work?${workParams}&move=2027-05-03`);
  for (const text of [
    "Single permit: Labour Office confirmation",
    "Employer reports the vacancy",
    "No later than 4 Feb 2027",
    "You may qualify for an EU Blue Card instead",
    "Apply in person at a Slovak embassy",
  ]) {
    assert.ok(work.includes(text), text);
  }
  const graduateParams = new URLSearchParams(workParams);
  graduateParams.set("skGraduate", "yes");
  const graduate = await html(`/route/work?${graduateParams}`);
  assert.ok(graduate.includes("No work permit or vacancy confirmation"));
  assert.ok(!graduate.includes("Employer reports the vacancy"));
  const euParams = new URLSearchParams(workParams);
  euParams.set("citizenship", "DE");
  euParams.set("residenceStatus", "eu-eea-swiss-passport");
  const eu = await html(`/route/work?${euParams}`);
  assert.ok(eu.includes("Register your residence as an EU, EEA or Swiss citizen"));
  assert.ok(!eu.includes("Criminal-record documents"));

  console.log(
    "PASS: timetable, languages, search pages, calendar and picture; profile → requirements → preview with its guards; work route.",
  );
} finally {
  server.kill("SIGTERM");
}
