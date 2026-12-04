const { Validator } = require("jsonschema");
const { fileReferences } = require("microreact-viewer/schema");

const schema = require("../public/schema/v1.json");

const validator = new Validator();

function validationError(path, message, name, argument) {
  return { path, property: ["instance", ...path].join("."), message, name, argument };
}

function validateProjectDocument(project) {
  const result = validator.validate(project, schema, { required: true });
  const errors = result.errors.map(({ path, property, message, name, argument }) => (
    { path, property, message, name, argument }
  ));
  if (errors.length) {
    return errors;
  }

  if (project.views.filter((view) => view.default === true).length !== 1) {
    errors.push(validationError(["views"], "must have exactly one view with default set to true", "default"));
  }

  const ids = new Set();
  for (const [ index, view ] of project.views.entries()) {
    if (ids.has(view.meta.id)) {
      errors.push(validationError(["views", index, "meta", "id"], "must be unique", "uniqueViewId", view.meta.id));
    }
    ids.add(view.meta.id);
  }

  const references = [
    ...fileReferences(project),
    ...project.views.flatMap((view, index) => fileReferences(view).map(({ id, path }) => (
      { id, path: ["views", index, ...path] }
    ))),
  ];
  for (const { id, path } of references) {
    if (!Object.hasOwn(project.files, id)) {
      errors.push(validationError(path, `references unknown file "${id}"`, "fileReference", id));
    }
  }

  return errors;
}

module.exports = validateProjectDocument;
