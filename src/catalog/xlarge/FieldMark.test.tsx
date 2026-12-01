import { describe, expect, open, test } from "nsh/test";
import { articleFromAnswer } from "./FieldMark";
import {
  HARNESS,
  harnessOptions,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS = {
  "f.name": "Name",
  "shell.info": "Info",
  "shell.info.more": "Read more",
  "action.cancel": "Close",
};

function articleForm(
  surfaceId: string,
  extra: Record<string, unknown> = {},
  data: Record<string, unknown> = {},
) {
  return surfaceMessages(
    surfaceId,
    [
      {
        id: "root",
        component: "Form",
        submit: "save",
        submitLabel: "Save",
        children: ["name"],
      },
      {
        id: "name",
        component: "Field",
        field: "name",
        input: "text",
        label: "f.name",
        ...extra,
      },
    ],
    data,
  );
}

const ANSWER = {
  title: "Late fees",
  blocks: [
    { kind: "heading", spans: [{ text: "Ignored" }] },
    {
      kind: "paragraph",
      spans: [{ text: "Pay " }, { text: "before Friday." }],
    },
    { kind: "paragraph", spans: [{ text: "Later." }] },
  ],
};

describe("xlarge Field article answer", () => {
  test("reads the first paragraph block spans joined and keeps the title", () => {
    expect(articleFromAnswer(ANSWER)).toEqual({
      title: "Late fees",
      paragraph: "Pay before Friday.",
    });
  });

  test("an answer with no paragraph answers null", () => {
    expect(
      articleFromAnswer({ title: "T", blocks: [{ kind: "list", spans: [{ text: "x" }] }] }),
    ).toBeNull();
  });

  test("an empty paragraph answers null", () => {
    expect(
      articleFromAnswer({
        title: "T",
        blocks: [{ kind: "paragraph", spans: [{ text: "" }, { text: " " }] }],
      }),
    ).toBeNull();
  });

  test("a malformed answer answers null", () => {
    expect(articleFromAnswer("nope")).toBeNull();
    expect(articleFromAnswer({ blocks: [] })).toBeNull();
    expect(articleFromAnswer({ title: "T" })).toBeNull();
  });

  test("a refusal answers null", () => {
    expect(articleFromAnswer({ code: "help.refused" })).toBeNull();
    expect(
      articleFromAnswer({
        refused: true,
        title: "T",
        blocks: [{ kind: "paragraph", spans: [{ text: "x" }] }],
      }),
    ).toBeNull();
  });
});

describe("xlarge catalog Field article mark", () => {
  test("a field without article or with an empty one draws no mark", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_article_none", [
          { id: "root", component: "Card", children: ["plain", "empty"] },
          { id: "plain", component: "Field", field: "plain", input: "text", label: "f.name" },
          {
            id: "empty",
            component: "Field",
            field: "empty",
            input: "text",
            label: "f.name",
            article: "",
          },
        ]),
        WORDS,
      ),
    );
    expect(app.count("id:s_article_none:plain:info")).toBe(0);
    expect(app.count("id:s_article_none:empty:info")).toBe(0);
  });

  test("an article draws a mark named by shell.info beside the label and the box keeps its name", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_mark", { article: "help.late" }), WORDS),
    );
    const texts = app.texts();
    expect(app.shows("id:s_article_mark:name:info")).toBe(true);
    expect(app.accessibility("id:s_article_mark:name:info")?.name).toBe("Info");
    expect(app.accessibility("id:s_article_mark:name")?.name).toBe("Name");
    expect(texts.indexOf("i")).toBeGreaterThan(texts.indexOf("Name"));
  });

  test("pressing the mark sends help.article with the article id", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_send", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_send:name:info");
    expect(sentActions(app)).toEqual([
      {
        name: "help.article",
        sourceComponentId: "name",
        context: { id: "help.late" },
      },
    ]);
  });

  test("an answered paragraph draws its joined spans under the title", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_answer", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_answer:name:info");
    await app.host.send("a2ui.answer", ANSWER);
    expect(app.shows("id:s_article_answer:name:info:panel")).toBe(true);
    expect(app.accessibility("id:s_article_answer:name:info:panel")?.name).toBe("Info");
    expect(app.accessibility("id:s_article_answer:name:info:title")?.name).toBe("Late fees");
    expect(app.texts()).toContain("Late fees");
    expect(app.texts()).toContain("Pay before Friday.");
  });

  test("an answer with no paragraph shows nothing", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_no_para", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_no_para:name:info");
    await app.host.send("a2ui.answer", {
      title: "T",
      blocks: [{ kind: "list", spans: [{ text: "x" }] }],
    });
    expect(app.count("id:s_article_no_para:name:info:panel")).toBe(0);
  });

  test("an empty paragraph shows nothing", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_empty_para", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_empty_para:name:info");
    await app.host.send("a2ui.answer", {
      title: "T",
      blocks: [{ kind: "paragraph", spans: [{ text: "" }] }],
    });
    expect(app.count("id:s_article_empty_para:name:info:panel")).toBe(0);
  });

  test("a malformed answer shows nothing", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_malformed", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_malformed:name:info");
    await app.host.send("a2ui.answer", "nope");
    expect(app.count("id:s_article_malformed:name:info:panel")).toBe(0);
  });

  test("a refusal shows nothing", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_refused", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_refused:name:info");
    await app.host.send("a2ui.answer", { code: "help.refused" });
    expect(app.count("id:s_article_refused:name:info:panel")).toBe(0);
  });

  test("pressing the mark again closes the panel", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_toggle", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_toggle:name:info");
    await app.host.send("a2ui.answer", ANSWER);
    expect(app.shows("id:s_article_toggle:name:info:panel")).toBe(true);
    await app.press("id:s_article_toggle:name:info");
    expect(app.count("id:s_article_toggle:name:info:panel")).toBe(0);
  });

  test("the panel close control closes it", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_close", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_close:name:info");
    await app.host.send("a2ui.answer", ANSWER);
    await app.press("id:s_article_close:name:info:close");
    expect(app.count("id:s_article_close:name:info:panel")).toBe(0);
  });

  test("with openArticle the more button calls it with the id once", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        articleForm("s_article_more", { article: "help.late" }),
        WORDS,
        { openArticle: true },
      ),
    );
    await app.press("id:s_article_more:name:info");
    await app.host.send("a2ui.answer", ANSWER);
    expect(app.accessibility("id:s_article_more:name:info:more")?.name).toBe("Read more");
    await app.press("id:s_article_more:name:info:more");
    const opened = app.host
      .posts()
      .filter((post) => post.name === "a2ui.openArticle")
      .map((post) => (post.data as { id: string }).id);
    expect(opened).toEqual(["help.late"]);
  });

  test("without openArticle no more button is drawn", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(articleForm("s_article_no_more", { article: "help.late" }), WORDS),
    );
    await app.press("id:s_article_no_more:name:info");
    await app.host.send("a2ui.answer", ANSWER);
    expect(app.count("id:s_article_no_more:name:info:more")).toBe(0);
    expect(app.texts()).not.toContain("Read more");
  });

  test("a bare field draws no mark", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        articleForm("s_article_bare", { bare: true, article: "help.late" }),
        WORDS,
        { skipValidation: true },
      ),
    );
    expect(app.count("id:s_article_bare:name:info")).toBe(0);
  });
});
