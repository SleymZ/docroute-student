import assert from "node:assert/strict";
import { test } from "node:test";

import { verifiedPrograms } from "@/data/verified-programs";
import { documentDue, documentsByDay } from "@/lib/document-due";

const program = (id: string) => {
  const found = verifiedPrograms.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
};

test("a document with its own last day keeps it", () => {
  const all = verifiedPrograms.flatMap((item) => item.documents.map((document) => ({ item, document })));
  const own = all.filter(({ document }) => document.dueLabel);
  assert.ok(own.length > 0);
  for (const { item, document } of own) assert.equal(documentDue(item, document), document.dueLabel);
});

test("every document stands under exactly one day, in the order of the admission", () => {
  const order = ["application", "admission-day", "enrolment"];
  for (const item of verifiedPrograms) {
    const groups = documentsByDay(item, item.documents, { entrance: false });
    const shown = groups.flatMap((group) => group.items);
    assert.equal(shown.length, item.documents.length, item.id);
    assert.deepEqual(new Set(shown.map((entry) => entry.id)), new Set(item.documents.map((entry) => entry.id)), item.id);
    assert.ok(groups.every((group) => group.when.trim()), item.id);
    const stages = shown.map((entry) => order.indexOf(item.documents.find((document) => document.id === entry.id)!.due));
    assert.deepEqual(stages, [...stages].sort((a, b) => a - b), item.id);
  }
});

test("an exam without a paper of its own is shown once, and only where it is asked for", () => {
  const delft = program("tudelft-cse-bsc-2027");
  const plain = documentsByDay(delft, delft.documents, { entrance: false }).flatMap((group) => group.items);
  const full = documentsByDay(delft, delft.documents, { entrance: true }).flatMap((group) => group.items);
  const label = delft.genericRules!.entrance.label;
  const asked = delft.documents.some((document) => document.due === "admission-day");
  assert.equal(full.length - plain.length, asked ? 0 : 1);
  assert.ok(asked || full.some((entry) => entry.title === label));
});
