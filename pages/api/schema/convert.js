import { ApiError } from "next/dist/server/api-utils";
import createMicroreactDocument from "microreact.js";
import { upgradeProject } from "microreact-viewer/schema";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "128mb",
    },
  },
};

export default async function (req, res) {
  if (!req.body) {
    throw new ApiError(400, "Invalid request");
  }

  const project = req.body.schema ? req.body : await createMicroreactDocument(req.body);
  return res.json(upgradeProject(project));
}
