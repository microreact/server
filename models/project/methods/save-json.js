const { ApiError } = require("next/dist/server/api-utils");
const { defaultView, isLegacyProject, schemaUrl, upgradeProject } = require("microreact-viewer/schema");

const validateProjectDocument = require("../../../utils/project-document");
const FileStorage = require("../../../services/file-storage");

const { projectSchemaVersion } = require("../schema");

function base64ToBlob(base64) {
  return fetch(base64).then((res) => res.text());
}

/**
 * Saves inline files in storage and converts them to URLs
 * @param {Array} files
 */
async function saveInlineFilesInStorage(projectJson) {
  for (const file of Object.values(projectJson.files || {})) {
    if (file.blob && typeof file.blob === "string") {
      if (/^data:.*\/.*;base64,/i.test(file.blob)) {
        file.blob = await base64ToBlob(file.blob);
      }
      const fileHash = await FileStorage.storeText(file.blob);
      file.blob = undefined;
      file.url = FileStorage.uri(fileHash);
      file.hash = fileHash;
    }
  }
}

module.exports = async function saveJson(projectJson) {
  if (!projectJson || typeof projectJson !== "object" || Array.isArray(projectJson)) {
    throw new ApiError(400, "Expected a Microreact project document.");
  }

  const project = upgradeProject(projectJson);
  if (project === projectJson && project.schema === schemaUrl && isLegacyProject(projectJson)) {
    throw new ApiError(400, "Saved views with different dataset definitions must use the same datasets and joins before saving.");
  }

  const errors = validateProjectDocument(project);
  if (errors.length) {
    throw new ApiError(400, `${errors[0].property} ${errors[0].message}`);
  }

  const { _, ...document } = project; // API response metadata is not stored.
  await saveInlineFilesInStorage(document);

  this.json = document;
  this.numEntries = defaultView(document).meta.size ?? projectJson.meta?.size ?? 0;
  this.version = projectSchemaVersion;

  return this.save();
};
