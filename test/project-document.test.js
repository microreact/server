const assert = require("node:assert/strict");
const test = require("node:test");
const {
  createDefaultView, defaultView, projectWithViews, schemaUrl, toProjectDocument, upgradeProject,
} = require("microreact-viewer/schema");

const validateProjectDocument = require("../utils/project-document");

function project() {
  return {
    schema: schemaUrl,
    meta: { name: "Project example" },
    files: { data: { id: "data", type: "data", blob: "id\nA\nB\n" } },
    datasets: { dataset: { file: "data", idFieldName: "id" } },
    views: [createDefaultView()],
  };
}

test("v1 requires one default and allows shared datasets only at the project level", () => {
  const doc = project();
  const second = { meta: { id: "other", name: "Other" }, panes: { model: {} } };
  assert.deepEqual(validateProjectDocument(doc), []);
  assert.deepEqual(validateProjectDocument({ ...doc, views: [second, ...doc.views] }), []);
  assert.equal(validateProjectDocument({ ...doc, views: [] })[0].name, "minItems");
  assert.equal(validateProjectDocument({ ...doc, views: [second] })[0].name, "default");
  assert.equal(validateProjectDocument({ ...doc, views: [...doc.views, { ...second, default: true }] })[0].name, "default");
  assert.equal(validateProjectDocument({ ...doc, views: [...doc.views, { meta: doc.views[0].meta }] })[0].name, "uniqueViewId");
  assert.equal(validateProjectDocument({ ...doc, panes: {} })[0].name, "additionalProperties");
  assert.equal(validateProjectDocument({
    ...doc,
    views: [...doc.views, { ...second, datasets: doc.datasets }],
  })[0].name, "additionalProperties");
  assert.equal(validateProjectDocument({ ...doc, files: {} })[0].name, "fileReference");
});

test("upgrades a flat project while preserving saved view IDs, ordering, and default", () => {
  const doc = project();
  const legacy = {
    ...doc,
    meta: { ...doc.meta, image: "data:image/png;base64,example", size: 2 },
    panes: { model: {} },
    views: [
      { meta: { id: "main", name: "First" }, datasets: doc.datasets, filters: { searchValue: "A" } },
      { meta: { id: "other", name: "Second" }, datasets: doc.datasets, isDefault: true },
    ],
  };
  const upgraded = upgradeProject(legacy);
  assert.deepEqual(validateProjectDocument(upgraded), []);
  assert.equal(upgraded.schema, schemaUrl);
  assert.deepEqual(upgraded.views.map((view) => view.meta.id), ["main-1", "main", "other"]);
  assert.equal(defaultView(upgraded).meta.id, "other");
  assert.deepEqual(upgraded.views[0].panes, legacy.panes);
  assert.equal(upgraded.views[0].meta.image, legacy.meta.image);
  assert.equal(upgraded.views[1].filters.searchValue, "A");
  assert.deepEqual(upgraded.datasets, doc.datasets);
  assert.equal(upgradeProject(upgraded), upgraded);
});

test("promotes a single flat view and moves view-local files without changing references", () => {
  const doc = project();
  const legacy = {
    ...doc,
    trees: {},
    files: { ...doc.files, tree: { id: "tree", blob: "(A,B);" } },
    views: [{
      meta: { id: "tree", name: "Other tree" },
      datasets: doc.datasets,
      files: { tree: { id: "tree", blob: "(B,A);" } },
      trees: { treePane: { file: "tree" } },
    }],
  };
  const upgraded = upgradeProject(legacy);
  assert.deepEqual(validateProjectDocument(upgraded), []);
  assert.equal(defaultView(upgraded).meta.id, "main");
  assert.equal(upgraded.views[1].trees.treePane.file, "tree-1");
  assert.equal(upgraded.files["tree-1"].blob, "(B,A);");
  assert.equal(upgraded.files.tree.blob, "(A,B);");
  const withoutSavedViews = upgradeProject({ ...legacy, views: [] });
  assert.equal(withoutSavedViews.views.length, 1);
  assert.equal(defaultView(withoutSavedViews).meta.id, "main");
});

test("keeps divergent legacy views readable and requires dataset reconciliation before export", () => {
  const doc = project();
  const legacy = {
    ...doc,
    filters: {},
    views: [{
      meta: { id: "other", name: "Alternate join" },
      datasets: { dataset: { ...doc.datasets.dataset, idFieldName: "alternate" } },
      isDefault: true,
    }],
  };
  assert.equal(upgradeProject(legacy), legacy);
  const readable = projectWithViews(legacy);
  assert.equal(defaultView(readable).datasets.dataset.idFieldName, "alternate");
  assert.throws(() => toProjectDocument(readable), /different dataset definitions/);
  const reconciled = toProjectDocument({
    ...readable,
    views: readable.views.map((view) => ({ ...view, datasets: readable.datasets })),
  });
  assert.deepEqual(validateProjectDocument(reconciled), []);
  assert.equal(defaultView(reconciled).meta.id, "other");
});
