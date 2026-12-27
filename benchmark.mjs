import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  await p.goto("http://localhost:4192");
  const examples = [
    [
      "Explain how gardens reduce grocery costs.",
      "Households spent less at the supermarket after growing vegetables in backyard plots.",
    ],
    [
      "Discuss water conservation.",
      "The drip irrigation system reduced water consumption by half.",
    ],
    [
      "Describe obstacles to participation.",
      "Volunteers struggled to attend because the bus stopped running before meetings ended.",
    ],
    [
      "Explain a climate benefit of public transit.",
      "Taking the bus instead of driving cuts carbon emissions per commuter.",
    ],
    [
      "Describe the impact of sleep on learning.",
      "After a full night of rest, students remembered more vocabulary.",
    ],
    [
      "Describe the sampling procedure.",
      "We selected every tenth name from the school register for interviews.",
    ],
    [
      "Discuss limitations of the study.",
      "Our results might not generalize beyond one neighborhood.",
    ],
    [
      "Explain how the team funded construction.",
      "A local grant paid for materials and labor.",
    ],
  ];
  await p.locator(".sub").first().click();
  await p
    .locator("textarea")
    .first()
    .fill(examples.map(([q]) => q).join("\n"));
  await p.locator(".sub").last().click();
  await p
    .locator("textarea")
    .last()
    .fill(
      examples
        .map(([, a]) => a)
        .reverse()
        .join("\n"),
    );
  await p.locator(".run").click();
  await p.waitForSelector(".summary");
  console.log(await p.locator(".summary").innerText());
  for (const [i, [q, a]] of examples.entries()) {
    await p.locator(".criterion").nth(i).click();
    console.log(
      i,
      (await p.locator("mark").allTextContents())[0] === a,
      (await p.locator("mark").allTextContents())[0] || "abstain",
    );
  }
} finally {
  await b.close();
}
