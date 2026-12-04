import { ApiError } from "next/dist/server/api-utils";
import validateProjectDocument from "../../../utils/project-document";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "128mb",
    },
  },
};

export default async function (req, res) {
  if (!req.body || !req.body.schema) {
    throw new ApiError(400, "Invalid request");
  }

  const errors = validateProjectDocument(req.body);
  res.json({ valid: errors.length === 0, errors });
}
