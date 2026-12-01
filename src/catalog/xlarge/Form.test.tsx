import { token } from "nsh";
import { describe, expect, open, test } from "nsh/test";
import portalLink from "../../../tests/fixtures/xlarge-portal-link-synthetic.json";
import tillVariants from "../../../tests/fixtures/xlarge-till-variants-synthetic.json";
import {
  HARNESS,
  harnessOptions,
  refusedActions,
  reportedErrors,
  sentActions,
  surfaceMessages,
} from "./test_support";

const WORDS = {
  "act.add": "Add a deal",
  "act.save": "Save deal",
  "act.show": "Show",
  "f.title": "Title",
  "f.state": "State",
  "f.bilingual": "Bilingual",
  "f.members": "Members",
};

describe("xlarge catalog Form", () => {
  test("refuses empty required fields with a message on each, then sends submit with context", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form",
          [
            {
              id: "root",
              component: "Form",
              submit: "crm.open_deal",
              submitLabel: "act.save",
              context: { source: "desk" },
              children: ["title", "state"],
            },
            { id: "title", component: "Field", field: "title", input: "text", label: "f.title", checks: ["required"] },
            { id: "state", component: "Field", field: "state", input: "text", label: "f.state" },
          ],
        ),
        WORDS,
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.texts()).toContain("Title *");
    expect(app.shows("label:Save deal")).toBe(true);

    await app.press("id:s_form:root:submit");
    expect(sentActions(app)).toEqual([]);
    expect(app.shows("id:s_form:title:error")).toBe(true);
    expect(app.texts()).toContain("Required");
    expect(app.shows("id:s_form:state:error")).toBe(false);

    await app.type("id:s_form:title", "Fleet");
    expect(app.shows("id:s_form:title:error")).toBe(false);
    await app.press("id:s_form:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "crm.open_deal", sourceComponentId: "root", context: { source: "desk", title: "Fleet" } },
    ]);
    // After a send the draft is empty again.
    expect(app.value("id:s_form:title")).toBe("");
  });

  test("a dialog form opens from its titled button, cancels without sending, and closes after a send", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_dlg", [
          { id: "root", component: "Form", dialog: true, title: "act.add", submit: "add", children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    expect(app.texts()).toEqual(["Add a deal"]);
    await app.press("label:Add a deal");
    expect(app.shows("id:s_form_dlg:root:body")).toBe(true);
    await app.type("id:s_form_dlg:title", "draft");
    await app.press("id:s_form_dlg:root:cancel");
    expect(app.shows("id:s_form_dlg:root:body")).toBe(false);
    expect(sentActions(app)).toEqual([]);

    await app.press("id:s_form_dlg:root:open");
    // Cancel forgot what was typed.
    expect(app.value("id:s_form_dlg:title")).toBe("");
    await app.type("id:s_form_dlg:title", "kept");
    await app.press("id:s_form_dlg:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "add", sourceComponentId: "root", context: { title: "kept" } },
    ]);
    expect(app.shows("id:s_form_dlg:root:body")).toBe(false);
  });

  test("a filters form asks its table's searchAction with searchInput, defaults and typed values", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_filter", [
          { id: "root", component: "Card", children: ["filter", "table"] },
          { id: "filter", component: "Form", filters: "table", submitLabel: "act.show", children: ["state", "title"] },
          { id: "state", component: "Field", field: "state", input: "text", label: "f.state", default: "active" },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
          {
            id: "table",
            component: "Table",
            columns: [{ field: "title", label: "f.title" }],
            rows: { "@path": "/rows" },
            searchAction: "deals.list",
            searchInput: { limit: 50, state: "all" },
          },
        ]),
        WORDS,
      ),
    );
    await app.press("label:Show");
    await app.type("id:s_form_filter:title", "fork");
    await app.press("label:Show");
    expect(sentActions(app)).toEqual([
      { name: "deals.list", sourceComponentId: "filter", context: { limit: 50, state: "active" } },
      { name: "deals.list", sourceComponentId: "filter", context: { limit: 50, state: "active", title: "fork" } },
    ]);
    // A filter keeps what it holds.
    expect(app.value("id:s_form_filter:title")).toBe("fork");
  });

  test("a required flag left off refuses the submit; false refuses too, true sends", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_flag", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["bilingual"] },
          {
            id: "bilingual",
            component: "Field",
            field: "bilingual",
            input: "flag",
            label: "f.bilingual",
            checks: ["required"],
          },
        ]),
        WORDS,
      ),
    );

    await app.press("id:s_form_flag:root:submit");
    expect(sentActions(app)).toEqual([]);
    expect(app.shows("id:s_form_flag:bilingual:error")).toBe(true);

    await app.press("id:s_form_flag:bilingual");
    await app.press("id:s_form_flag:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { bilingual: true } },
    ]);

    // A flag set back to false is not held either.
    await app.press("id:s_form_flag:bilingual");
    await app.press("id:s_form_flag:bilingual");
    await app.press("id:s_form_flag:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { bilingual: true } },
    ]);
    expect(app.shows("id:s_form_flag:bilingual:error")).toBe(true);
  });

  test("a required records field refuses until a row is chosen", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_records",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["members"] },
            {
              id: "members",
              component: "Field",
              field: "members",
              input: "records",
              label: "f.members",
              from: "users.list",
              value: "id",
              show: "name",
              checks: ["required"],
            },
          ],
          { "users.list": [{ id: "u1", name: "Ada" }] },
        ),
        WORDS,
      ),
    );

    await app.press("id:s_form_records:root:submit");
    expect(sentActions(app)).toEqual([]);
    expect(app.shows("id:s_form_records:members:error")).toBe(true);

    await app.press("id:s_form_records:members:option:u1");
    await app.press("id:s_form_records:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { members: ["u1"] } },
    ]);
  });

  test("confirm asks first and yes sends the draft once", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_confirm_yes", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", confirm: true, children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_confirm_yes:title", "Fleet");
    await app.press("id:s_form_confirm_yes:root:submit");
    expect(app.shows("id:s_form_confirm_yes:root:ask")).toBe(true);
    expect(sentActions(app)).toEqual([]);

    await app.press("id:s_form_confirm_yes:root:ask:yes");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet" } },
    ]);
  });

  test("confirm no sends nothing and keeps typed values", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_confirm_no", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", confirm: true, children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_confirm_no:title", "Fleet");
    await app.press("id:s_form_confirm_no:root:submit");
    await app.press("id:s_form_confirm_no:root:ask:cancel");

    expect(sentActions(app)).toEqual([]);
    expect(app.value("id:s_form_confirm_no:title")).toBe("Fleet");
  });

  test("without confirm a form sends at once", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_no_confirm", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_no_confirm:title", "Fleet");
    await app.press("id:s_form_no_confirm:root:submit");

    expect(app.shows("id:s_form_no_confirm:root:ask")).toBe(false);
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet" } },
    ]);
  });

  test("after follows a send with the named screen and an empty context", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_after", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", after: "done" },
        ]),
        WORDS,
      ),
    );
    await app.press("id:s_form_after:root:submit");

    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: {} },
      { name: "screen:done", sourceComponentId: "root", context: {} },
    ]);
  });

  test("without after a send follows no screen", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_no_after", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save" },
        ]),
        WORDS,
      ),
    );
    await app.press("id:s_form_no_after:root:submit");

    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: {} },
    ]);
  });

  test("a bound version is read at submit time with the field values", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_version",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", version: { "@path": "/item/version" }, children: ["title"] },
            { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
          ],
          { item: { version: 3 } },
        ),
        WORDS,
      ),
    );
    await app.type("id:s_form_version:title", "Fleet");
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_form_version", path: "/item/version", value: 4 },
    });
    await app.press("id:s_form_version:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", version: 4 } },
    ]);
  });

  test("a literal version is sent as it is", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_version_literal", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", version: 7, children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
        { skipValidation: true },
      ),
    );
    expect(reportedErrors(app)).toEqual([]);
    await app.type("id:s_form_version_literal:title", "Fleet");
    await app.press("id:s_form_version_literal:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", version: 7 } },
    ]);
  });

  test("without a version the sent context has no version key", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_no_version", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_no_version:title", "Fleet");
    await app.press("id:s_form_no_version:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet" } },
    ]);
  });

  test("when false hides the form and a true value shows it", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_when",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", when: { "@path": "/item/open" } },
          ],
          { item: {} },
        ),
        WORDS,
      ),
    );
    expect(app.count("id:s_form_when:root")).toBe(0);
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_form_when", path: "/item/open", value: true },
    });
    expect(app.count("id:s_form_when:root")).toBe(1);
    expect(app.shows("id:s_form_when:root:submit")).toBe(true);
  });

  test("an unless that holds a value hides the form", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_unless",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", unless: { "@path": "/item/archived" } },
          ],
          { item: { archived: true } },
        ),
        WORDS,
      ),
    );
    expect(app.count("id:s_form_unless:root")).toBe(0);
  });

  test("a pair guarded by one path shows exactly one form and flips with the data", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_pair",
          [
            { id: "root", component: "Card", children: ["put", "bring"] },
            { id: "put", component: "Form", submit: "put_away", submitLabel: "Save", unless: { "@path": "/item/archived" } },
            { id: "bring", component: "Form", submit: "bring_back", submitLabel: "Save", when: { "@path": "/item/archived" } },
          ],
          { item: {} },
        ),
        WORDS,
      ),
    );
    expect(app.count("id:s_form_pair:put")).toBe(1);
    expect(app.count("id:s_form_pair:bring")).toBe(0);
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_form_pair", path: "/item/archived", value: true },
    });
    expect(app.count("id:s_form_pair:put")).toBe(0);
    expect(app.count("id:s_form_pair:bring")).toBe(1);
  });

  test("a dialog form opener follows the same guard", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_dlg_guard",
          [
            { id: "root", component: "Form", dialog: true, title: "act.add", submit: "add", when: { "@path": "/item/open" } },
          ],
          { item: {} },
        ),
        WORDS,
      ),
    );
    expect(app.count("id:s_form_dlg_guard:root")).toBe(0);
    expect(app.count("id:s_form_dlg_guard:root:open")).toBe(0);
    await app.host.send("a2ui.message", {
      version: "1.0",
      updateDataModel: { surfaceId: "s_form_dlg_guard", path: "/item/open", value: true },
    });
    expect(app.count("id:s_form_dlg_guard:root")).toBe(1);
    expect(app.shows("id:s_form_dlg_guard:root:open")).toBe(true);
  });

  test("confirm and after still work with a version", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_confirm_version",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", confirm: true, after: "done", version: { "@path": "/item/version" }, children: ["title"] },
            { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
          ],
          { item: { version: 5 } },
        ),
        WORDS,
      ),
    );
    await app.type("id:s_form_confirm_version:title", "Fleet");
    await app.press("id:s_form_confirm_version:root:submit");
    expect(app.shows("id:s_form_confirm_version:root:ask")).toBe(true);
    expect(sentActions(app)).toEqual([]);
    await app.press("id:s_form_confirm_version:root:ask:yes");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", version: 5 } },
      { name: "screen:done", sourceComponentId: "root", context: {} },
    ]);
  });
});

describe("xlarge catalog Form once", () => {
  test("once true adds one idempotency key to the submit context", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_once", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", once: true, children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
        { idempotencyKeys: ["key-1", "key-2"] },
      ),
    );
    await app.type("id:s_form_once:title", "Fleet");
    await app.press("id:s_form_once:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", idempotencyKey: "key-1" } },
    ]);
  });

  test("two submits after a refusal carry the same key", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_once_refused", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", once: true },
        ]),
        WORDS,
        { idempotencyKeys: ["key-1", "key-2"], refuseActions: true },
      ),
    );
    await app.press("id:s_form_once_refused:root:submit");
    await app.press("id:s_form_once_refused:root:submit");
    expect(sentActions(app)).toEqual([]);
    expect(refusedActions(app).map((action) => action.context["idempotencyKey"])).toEqual([
      "key-1",
      "key-1",
    ]);
  });

  test("a submit after an accepted send carries a new key", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_once_accepted", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", once: true },
        ]),
        WORDS,
        { idempotencyKeys: ["key-1", "key-2"] },
      ),
    );
    await app.press("id:s_form_once_accepted:root:submit");
    await app.press("id:s_form_once_accepted:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { idempotencyKey: "key-1" } },
      { name: "save", sourceComponentId: "root", context: { idempotencyKey: "key-2" } },
    ]);
  });

  test("once absent or false adds no key and sends the same payload as today", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_once_off", [
          { id: "root", component: "Card", children: ["bare", "off"] },
          { id: "bare", component: "Form", submit: "save_bare", submitLabel: "Save", children: ["b1"] },
          { id: "b1", component: "Field", field: "title", input: "text", label: "f.title" },
          { id: "off", component: "Form", submit: "save_off", submitLabel: "Save", once: false, children: ["o1"] },
          { id: "o1", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
      ),
    );
    await app.type("id:s_form_once_off:b1", "Fleet");
    await app.type("id:s_form_once_off:o1", "Fleet");
    await app.press("id:s_form_once_off:bare:submit");
    await app.press("id:s_form_once_off:off:submit");
    expect(sentActions(app)).toEqual([
      { name: "save_bare", sourceComponentId: "bare", context: { title: "Fleet" } },
      { name: "save_off", sourceComponentId: "off", context: { title: "Fleet" } },
    ]);
  });

  test("with confirm, no sends nothing and keeps the key unused", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_once_confirm", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", once: true, confirm: true, children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        WORDS,
        { idempotencyKeys: ["key-1", "key-2"] },
      ),
    );
    await app.type("id:s_form_once_confirm:title", "Fleet");
    await app.press("id:s_form_once_confirm:root:submit");
    await app.press("id:s_form_once_confirm:root:ask:cancel");
    expect(sentActions(app)).toEqual([]);
    expect(app.value("id:s_form_once_confirm:title")).toBe("Fleet");
    await app.press("id:s_form_once_confirm:root:submit");
    await app.press("id:s_form_once_confirm:root:ask:yes");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", idempotencyKey: "key-1" } },
    ]);
  });

  test("with version, both the version and the key are in the context", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages(
          "s_form_once_version",
          [
            { id: "root", component: "Form", submit: "save", submitLabel: "Save", once: true, version: { "@path": "/item/version" }, children: ["title"] },
            { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
          ],
          { item: { version: 9 } },
        ),
        WORDS,
        { idempotencyKeys: ["key-1", "key-2"] },
      ),
    );
    await app.type("id:s_form_once_version:title", "Fleet");
    await app.press("id:s_form_once_version:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { title: "Fleet", version: 9, idempotencyKey: "key-1" } },
    ]);
  });

  test("a form with answer draws nothing before an answer, without the key, or with an empty value", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(portalLink.messages, portalLink.translations),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows("id:synthetic.form_answer:root:answer")).toBe(false);
    expect(app.texts()).not.toContain("Shown once");

    await app.host.send("a2ui.answer", { other: "/invite/abc" });
    expect(app.shows("id:synthetic.form_answer:root:answer")).toBe(false);

    await app.host.send("a2ui.answer", { portal: "" });
    expect(app.shows("id:synthetic.form_answer:root:answer")).toBe(false);
  });

  test("a full URL answer is shown as it came under the shown-once words", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(portalLink.messages, portalLink.translations, {
        answer: portalLink.answer,
      }),
    );
    expect(reportedErrors(app)).toEqual([]);
    expect(app.shows("id:synthetic.form_answer:root:answer")).toBe(true);
    expect(app.texts()).toContain("Shown once");
    expect(app.value("id:synthetic.form_answer:root:answer:value")).toBe(
      "https://portal.example.test/invite/once-abc",
    );
    // The value is selectable read-only text named by the same words.
    expect(app.shows("label:Shown once")).toBe(true);
  });

  test("a path answer without serverOrigin is shown as the path", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(portalLink.messages, portalLink.translations, {
        answer: { portal: "/invite/once-abc" },
      }),
    );
    expect(app.value("id:synthetic.form_answer:root:answer:value")).toBe("/invite/once-abc");
  });

  test("a dialog form with answer stays open after an accepted send", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_answer_dialog", [
          { id: "root", component: "Form", dialog: true, title: "act.add", answer: "portal", submit: "create", children: ["title"] },
          { id: "title", component: "Field", field: "title", input: "text", label: "f.title" },
        ]),
        { ...WORDS, ...portalLink.translations },
      ),
    );
    await app.press("label:Add a deal");
    await app.type("id:s_form_answer_dialog:title", "kept");
    await app.press("id:s_form_answer_dialog:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "create", sourceComponentId: "root", context: { title: "kept" } },
    ]);
    // It stays open and keeps the draft so the answer can be read.
    expect(app.shows("id:s_form_answer_dialog:root:body")).toBe(true);
    expect(app.value("id:s_form_answer_dialog:title")).toBe("kept");

    await app.host.send("a2ui.answer", { portal: "/invite/kept" });
    expect(app.shows("id:s_form_answer_dialog:root:answer")).toBe(true);
    expect(app.value("id:s_form_answer_dialog:root:answer:value")).toBe("/invite/kept");
  });
});

describe("xlarge catalog Form variants", () => {
  const MANUAL = { manualTimers: true };
  const SURFACE = "synthetic.till_variants";
  const PRODUCT = `id:${SURFACE}:product`;
  const QTY = `id:${SURFACE}:qty`;
  const SUBMIT = `id:${SURFACE}:root:submit`;
  const PICKER = `id:${SURFACE}:root:variants`;
  const option = (code: string): string => `${PICKER}:option:${code}`;
  const RED = { code: "P-1-R", label: "Red" };
  const BLUE = { code: "P-1-B", label: "Blue" };

  function tillApp(extra: Record<string, unknown> = {}) {
    return open(
      HARNESS,
      harnessOptions(tillVariants.messages, tillVariants.translations, {
        ...MANUAL,
        ...extra,
      }),
    );
  }

  test("without variantChoices no picker appears and submit sends as before", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_variant_off", [
          { id: "root", component: "Form", submit: "save", submitLabel: "Save", children: ["product"] },
          { id: "product", component: "Field", field: "product", input: "text", label: "till.field.product" },
        ]),
        tillVariants.translations,
        MANUAL,
      ),
    );
    await app.type("id:s_variant_off:product", "P-1");
    await app.host.send("a2ui.advance", 250);
    expect(app.shows("id:s_variant_off:root:variants")).toBe(false);
    expect(sentActions(app)).toEqual([]);
    await app.press("id:s_variant_off:root:submit");
    expect(sentActions(app)).toEqual([
      { name: "save", sourceComponentId: "root", context: { product: "P-1" } },
    ]);
  });

  test("a typed code asks the action once with { code } after the 250 ms pause", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 249);
    expect(sentActions(app)).toEqual([]);
    await app.host.send("a2ui.advance", 1);
    expect(sentActions(app)).toEqual([
      { name: "till.variants", sourceComponentId: "root", context: { code: "P-1" } },
    ]);
    await app.host.send("a2ui.advance", 5000);
    expect(sentActions(app).length).toBe(1);
  });

  test("a newer code cancels the earlier ask and only the new code is sent", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 200);
    await app.clear(PRODUCT);
    await app.type(PRODUCT, "P-2");
    await app.host.send("a2ui.advance", 249);
    expect(sentActions(app)).toEqual([]);
    await app.host.send("a2ui.advance", 1);
    expect(sentActions(app)).toEqual([
      { name: "till.variants", sourceComponentId: "root", context: { code: "P-2" } },
    ]);
  });

  test("direct true draws no picker and submit keeps the typed code", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    await app.host.send("a2ui.answer", { direct: true });
    expect(app.shows(PICKER)).toBe(false);
    await app.press(SUBMIT);
    expect(sentActions(app)).toEqual([
      { name: "till.variants", sourceComponentId: "root", context: { code: "P-1" } },
      { name: "till.add_line", sourceComponentId: "root", context: { product: "P-1" } },
    ]);
  });

  test("offered rows are named under the translated label and can be picked", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    await app.host.send("a2ui.answer", { variants: [RED, BLUE] });
    expect(app.shows(PICKER)).toBe(true);
    expect(app.accessibility(PICKER)?.name).toBe("Variant");
    expect(app.texts()).toContain("Pick the variant to sell");
    expect(app.accessibility(option(RED.code))?.name).toBe("Red");
    expect(app.accessibility(option(BLUE.code))?.name).toBe("Blue");
    await app.press(option(BLUE.code));
    expect(app.shows(PICKER)).toBe(false);
  });

  test("a picked variant code is sent under variantField and other values stay", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    await app.host.send("a2ui.answer", { variants: [RED, BLUE] });
    await app.press(option(RED.code));
    await app.type(QTY, "2");
    await app.press(SUBMIT);
    expect(sentActions(app)).toEqual([
      { name: "till.variants", sourceComponentId: "root", context: { code: "P-1" } },
      { name: "till.add_line", sourceComponentId: "root", context: { product: "P-1-R", qty: "2" } },
    ]);
  });

  test("a refusal with the variantError code and a choices list opens the picker", async () => {
    const app = await tillApp({
      refuseActions: ["till.variants"],
      answer: { code: "till.variant_needed", params: { choices: [RED, BLUE] } },
    });
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    expect(app.shows(PICKER)).toBe(true);
    expect(app.accessibility(option(RED.code))?.name).toBe("Red");
  });

  test("a refusal whose choices are JSON text opens the picker too", async () => {
    const app = await tillApp({
      refuseActions: ["till.variants"],
      answer: {
        code: "till.variant_needed",
        params: { choices: JSON.stringify([BLUE]) },
      },
    });
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    expect(app.shows(PICKER)).toBe(true);
    expect(app.accessibility(option(BLUE.code))?.name).toBe("Blue");
  });

  test("malformed rows are dropped from an answer", async () => {
    const app = await tillApp();
    await app.type(PRODUCT, "P-1");
    await app.host.send("a2ui.advance", 250);
    await app.host.send("a2ui.answer", {
      variants: [
        RED,
        { code: "", label: "No code" },
        { code: "P-1-X" },
        "not a row",
      ],
    });
    expect(app.shows(PICKER)).toBe(true);
    expect(app.count(option(RED.code))).toBe(1);
    expect(app.shows(option("P-1-X"))).toBe(false);
    expect(app.texts()).not.toContain("No code");
  });

  test("a dialog opener draws its icon and the primary label colour", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_opener", [
          {
            id: "root",
            component: "Form",
            dialog: true,
            title: "act.add",
            icon: "add",
            variant: "primary",
            submit: "add",
          },
        ]),
        WORDS,
      ),
    );
    const openId = "id:s_form_opener:root:open";
    expect(app.shows(`${openId}:icon`)).toBe(true);
    expect(app.spanStyle(`${openId} >> text:Add a deal`).color).toBe(
      token("primary-foreground"),
    );
  });

  test("an unknown dialog opener icon draws no icon", async () => {
    const app = await open(
      HARNESS,
      harnessOptions(
        surfaceMessages("s_form_opener_unknown", [
          {
            id: "root",
            component: "Form",
            dialog: true,
            title: "act.add",
            icon: "not-a-basic-icon",
            submit: "add",
          },
        ]),
        WORDS,
      ),
    );
    expect(app.shows("id:s_form_opener_unknown:root:open:icon")).toBe(false);
    expect(app.shows("id:s_form_opener_unknown:root:open")).toBe(true);
  });
});
